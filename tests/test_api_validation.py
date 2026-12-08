"""Invalid input is rejected with 422 before anything is scored or written."""

from __future__ import annotations

from typing import Any

import pytest
from fastapi.testclient import TestClient

VALID = {"type": "TRANSFER", "amount": 100.0, "hour": 5, "receiver_id": "C1", "receiver_history": 0}


@pytest.mark.parametrize(
    "change",
    [
        {"amount": 0}, {"amount": -5}, {"amount": "lots"},
        {"hour": 24}, {"hour": -1}, {"hour": 2.5},
        {"type": "PAYMENT"}, {"type": "transfer"},
        {"receiver_history": -1}, {"receiver_id": ""}, {"receiver_id": "   "},
        {"unexpected": 1},
    ],
)
def test_score_rejects_bad_input(client: TestClient, change: dict[str, Any]) -> None:
    assert client.post("/api/score", json={**VALID, **change}).status_code == 422


@pytest.mark.parametrize("missing", list(VALID))
def test_score_requires_every_field(client: TestClient, missing: str) -> None:
    body = {k: v for k, v in VALID.items() if k != missing}
    assert client.post("/api/score", json=body).status_code == 422


@pytest.mark.parametrize(
    ("path", "body"),
    [
        ("/api/chain/hold-alert", {"risk": 0.9, "reason": "high_model_risk", "amount": 5}),  # no step/hour
        ("/api/chain/hold-alert", {"step": 1, "hour": 1, "risk": 0.9, "reason": "high_model_risk", "amount": 5}),
        ("/api/chain/hold-alert", {"step": 1, "risk": 1.5, "reason": "high_model_risk", "amount": 5}),
        ("/api/chain/hold-alert", {"step": 1, "risk": 0.9, "reason": "passed_checks", "amount": 5}),
        ("/api/chain/hold-alert", {"step": 1, "risk": 0.9, "reason": "high_model_risk", "amount": 0}),
        ("/api/chain/delist", {"reason": "x", "approved_by": "y"}),
        ("/api/chain/delist", {"receiver_id": "C1", "receiver_hash": "0" * 64, "reason": "x", "approved_by": "y"}),
        ("/api/chain/delist", {"receiver_hash": "not-a-hash", "reason": "x", "approved_by": "y"}),
        ("/api/chain/flag", {"source": "x"}),
        ("/api/chain/reset", {}),
        ("/api/chain/tamper-demo", {"action": "erase"}),
    ],
)
def test_chain_writes_reject_bad_input(client: TestClient, path: str, body: dict[str, Any]) -> None:
    before = client.get("/api/chain/summary").json()["blocks"]
    assert client.post(path, json=body).status_code == 422
    assert client.get("/api/chain/summary").json()["blocks"] == before


@pytest.mark.parametrize(
    "query",
    [{"risk_threshold": 1.5}, {"risk_threshold": -0.1}, {"registry_min_risk": 2}, {"risk_threshold": "high"}],
)
def test_rules_lab_rejects_bad_thresholds(client: TestClient, query: dict[str, Any]) -> None:
    assert client.get("/api/rules/lab", params=query).status_code == 422


@pytest.mark.parametrize("query", [{"limit": 0}, {"limit": 101}, {"offset": -1}])
def test_block_paging_limits(client: TestClient, query: dict[str, Any]) -> None:
    assert client.get("/api/chain/blocks", params=query).status_code == 422
