"""POST /api/score: risks in [0, 1], decisions consistent with the contract, registry lookups live."""

from __future__ import annotations

from typing import Any

import pytest
from fastapi.testclient import TestClient

from walletguard.core.contract import decide
from walletguard.core.features import build_main_features
from walletguard.core.registry import hash_account
from walletguard.services.artifacts import Artifacts

TRANSFERS: list[dict[str, Any]] = [
    {"type": "TRANSFER", "amount": 181.0, "hour": 1, "receiver_id": "C-new-1", "receiver_history": 0},
    {"type": "CASH_OUT", "amount": 2500.0, "hour": 14, "receiver_id": "C-new-2", "receiver_history": 12},
    {"type": "TRANSFER", "amount": 1_500_000.0, "hour": 3, "receiver_id": "C-new-3", "receiver_history": 1},
    {"type": "CASH_OUT", "amount": 50.25, "hour": 23, "receiver_id": "C-new-4", "receiver_history": 300},
]


def assert_consistent(body: dict[str, Any]) -> None:
    assert 0.0 <= body["risk_rf"] <= 1.0 and 0.0 <= body["risk_lr"] <= 1.0
    for rule in ("approved", "refined"):
        expected = decide(body["risk_rf"], body["in_registry"], rule)  # type: ignore[arg-type]
        assert (body[rule]["decision"], body[rule]["reason"]) == (expected.action, expected.reason)
    assert f"{body['risk_rf']:.4f}" in body["explanation"]
    assert f"{body['risk_lr']:.4f}" in body["explanation"]


@pytest.mark.parametrize("transfer", TRANSFERS)
def test_score_matches_models_and_contract(
    client: TestClient, artifacts: Artifacts, transfer: dict[str, Any]
) -> None:
    response = client.post("/api/score", json=transfer)
    assert response.status_code == 200
    body = response.json()
    assert_consistent(body)
    features = build_main_features(transfer["type"], transfer["amount"], transfer["hour"],
                                   transfer["receiver_history"])
    assert body["risk_rf"] == float(artifacts.rf_model.predict_proba(features.to_frame())[0, 1])
    assert body["risk_lr"] == float(artifacts.lr_model.predict_proba(features.to_frame())[0, 1])
    assert body["receiver_hash"] == hash_account(transfer["receiver_id"])
    assert body["in_registry"] is False


def test_forest_predicts_single_threaded(artifacts: Artifacts) -> None:
    # Multi-threaded prediction sums trees in thread order and can change the last bit.
    assert artifacts.rf_model.n_jobs == 1


@pytest.mark.parametrize("transfer", TRANSFERS)
def test_same_transfer_always_scores_identically(client: TestClient, transfer: dict[str, Any]) -> None:
    responses = [client.post("/api/score", json=transfer).json() for _ in range(20)]
    assert len({(r["risk_rf"], r["risk_lr"]) for r in responses}) == 1
    assert all(r == responses[0] for r in responses)


def test_flagged_receiver_is_seen_by_score(client: TestClient) -> None:
    transfer = TRANSFERS[1]
    before = client.post("/api/score", json=transfer).json()
    client.post("/api/chain/flag", json={"receiver_id": transfer["receiver_id"]})
    after = client.post("/api/score", json=transfer).json()
    assert after["in_registry"] is True and after["risk_rf"] == before["risk_rf"]
    assert_consistent(after)
    assert after["approved"]["decision"] == "HOLD"
    assert "is in the shared fraud registry" in after["explanation"]


def test_scoring_does_not_write_to_the_chain(client: TestClient) -> None:
    before = client.get("/api/chain/summary").json()
    for transfer in TRANSFERS:
        client.post("/api/score", json=transfer)
    assert client.get("/api/chain/summary").json() == before
