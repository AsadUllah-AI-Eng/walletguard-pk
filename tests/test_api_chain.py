"""Chain endpoints: flag, hold alert, delist, audit trail, tamper demo (copy only), reset, persistence."""

from __future__ import annotations

import json

from fastapi.testclient import TestClient

from walletguard.config import Settings
from walletguard.core.registry import FraudRegistryChain, hash_account

SNAPSHOT_BLOCKS, SNAPSHOT_FLAGGED = 429, 8_154
NEW_RECEIVER = "C-test-receiver-001"  # not a PaySim ID, so never in the snapshot


def chain_on_disk(settings: Settings) -> FraudRegistryChain:
    return FraudRegistryChain.from_dict(json.loads(settings.chain_path.read_text(encoding="utf-8")))


def test_first_run_creates_chain_from_snapshot(client: TestClient, settings: Settings) -> None:
    assert settings.chain_path.exists()
    summary = client.get("/api/chain/summary").json()
    assert (summary["blocks"], summary["flagged_accounts"], summary["valid"]) == (
        SNAPSHOT_BLOCKS, SNAPSHOT_FLAGGED, True)
    assert summary["last_hash"] == chain_on_disk(settings).chain[-1].hash


def test_flag_then_delist_keeps_full_history(client: TestClient, settings: Settings) -> None:
    receiver_hash = hash_account(NEW_RECEIVER)
    assert client.get(f"/api/chain/account/{NEW_RECEIVER}").json()["in_registry"] is False

    flagged = client.post("/api/chain/flag", json={"receiver_id": NEW_RECEIVER, "source": "analyst_review"})
    assert flagged.status_code == 201
    body = flagged.json()
    assert body["account_hash"] == receiver_hash and body["in_registry"] is True
    assert body["block"]["index"] == SNAPSHOT_BLOCKS
    assert body["block"]["validator"] == "Wallet_B"  # VALIDATORS[429 % 4]
    assert body["block"]["records"] == [
        {"type": "FLAGGED_ACCOUNT", "account_hash": receiver_hash, "source": "analyst_review"}]
    assert NEW_RECEIVER not in settings.chain_path.read_text(encoding="utf-8")  # only the hash is stored

    assert client.post("/api/chain/flag", json={"receiver_id": NEW_RECEIVER}).status_code == 409

    delisted = client.post("/api/chain/delist", json={
        "receiver_id": NEW_RECEIVER, "reason": "review_cleared_customer", "approved_by": "Bank_A_fraud_team"})
    assert delisted.status_code == 201
    assert delisted.json()["in_registry"] is False

    trail = client.get(f"/api/chain/account/{receiver_hash}").json()
    assert trail["in_registry"] is False
    assert [e["record"]["type"] for e in trail["history"]] == ["FLAGGED_ACCOUNT", "DELISTED"]
    assert [e["block_index"] for e in trail["history"]] == [SNAPSHOT_BLOCKS, SNAPSHOT_BLOCKS + 1]

    # Nothing is erased: two more blocks, and the chain on disk replays to the same flagged set.
    summary = client.get("/api/chain/summary").json()
    assert (summary["blocks"], summary["flagged_accounts"], summary["valid"]) == (
        SNAPSHOT_BLOCKS + 2, SNAPSHOT_FLAGGED, True)
    disk = chain_on_disk(settings)
    assert len(disk.chain) == SNAPSHOT_BLOCKS + 2 and disk.is_chain_valid()[0]
    assert disk.replay_flags() == disk.flagged and receiver_hash not in disk.flagged


def test_delist_unknown_account_is_404(client: TestClient) -> None:
    response = client.post("/api/chain/delist", json={
        "receiver_hash": "0" * 64, "reason": "x", "approved_by": "Bank_A"})
    assert response.status_code == 404
    assert client.get("/api/chain/summary").json()["blocks"] == SNAPSHOT_BLOCKS


def test_delist_by_hash_of_snapshot_account(client: TestClient) -> None:
    some_hash = client.get("/api/chain/blocks/1").json()["records"][0]["account_hash"]
    response = client.post("/api/chain/delist", json={
        "receiver_hash": some_hash, "reason": "review_cleared_customer", "approved_by": "Bank_A"})
    assert response.status_code == 201
    assert client.get("/api/chain/summary").json()["flagged_accounts"] == SNAPSHOT_FLAGGED - 1


def test_hold_alert_uses_notebook_fields_and_rounding(client: TestClient) -> None:
    response = client.post("/api/chain/hold-alert", json={
        "step": 400, "risk": 0.912345678, "reason": "high_model_risk", "amount": 1234.5678})
    assert response.status_code == 201
    assert response.json()["block"]["records"] == [
        {"type": "HOLD_ALERT", "step": 400, "risk": 0.9123, "reason": "high_model_risk", "amount": 1234.57}]
    by_hour = client.post("/api/chain/hold-alert", json={
        "hour": 7, "risk": 0.6, "reason": "receiver_in_registry", "amount": 10})
    record = by_hour.json()["block"]["records"][0]
    assert record["step"] == 7 and "account_hash" not in record
    assert client.get("/api/chain/validate").json()["valid"] is True


def test_blocks_are_newest_first_and_paged(client: TestClient) -> None:
    page = client.get("/api/chain/blocks", params={"offset": 0, "limit": 3}).json()
    assert page["total"] == SNAPSHOT_BLOCKS
    assert [b["index"] for b in page["blocks"]] == [428, 427, 426]
    tail = client.get("/api/chain/blocks", params={"offset": 427, "limit": 100}).json()
    assert [b["index"] for b in tail["blocks"]] == [1, 0]
    assert client.get("/api/chain/blocks", params={"offset": 999}).json()["blocks"] == []
    genesis = client.get("/api/chain/blocks/0").json()
    assert genesis["records"] == [{"type": "GENESIS", "note": "Shared fraud registry created"}]
    assert client.get("/api/chain/blocks/429").status_code == 404


def test_tamper_demo_never_touches_the_live_chain(client: TestClient, settings: Settings) -> None:
    disk_before = settings.chain_path.read_bytes()
    for request in ({}, {"block_index": 200, "action": "change"}, {"block_index": 428, "action": "delete"}):
        demo = client.post("/api/chain/tamper-demo", json=request).json()
        assert demo["before"]["valid"] is True
        assert demo["after"]["valid"] is False
        assert demo["broken_block_index"] == demo["block_index"]
        assert demo["live_chain"] == {"valid": True, "message": "Chain is valid", "broken_block_index": None,
                                      "blocks": SNAPSHOT_BLOCKS}
    default = client.post("/api/chain/tamper-demo").json()
    assert default["block_index"] == 1 and default["record_before"]["type"] == "FLAGGED_ACCOUNT"
    assert settings.chain_path.read_bytes() == disk_before
    assert client.get("/api/chain/validate").json() == {
        "valid": True, "message": "Chain is valid", "broken_block_index": None,
        "blocks": SNAPSHOT_BLOCKS, "flagged_accounts": SNAPSHOT_FLAGGED, "replay_matches": True}


def test_tamper_demo_reports_stored_and_recomputed_hash(client: TestClient) -> None:
    live_block = client.get("/api/chain/blocks/5").json()
    demo = client.post("/api/chain/tamper-demo", json={"block_index": 5, "action": "change"}).json()
    evidence = demo["evidence"]
    assert evidence["stored_hash"] == live_block["hash"]
    assert evidence["recomputed_hash"] != evidence["stored_hash"]
    assert (evidence["next_block_index"], evidence["next_block_previous_hash"]) == (6, live_block["hash"])
    last = client.post("/api/chain/tamper-demo", json={"block_index": SNAPSHOT_BLOCKS - 1}).json()
    assert last["evidence"]["next_block_index"] is None and last["evidence"]["next_block_previous_hash"] is None


def test_tamper_demo_rejects_genesis_and_unknown_blocks(client: TestClient) -> None:
    assert client.post("/api/chain/tamper-demo", json={"block_index": 0}).status_code == 422
    assert client.post("/api/chain/tamper-demo", json={"block_index": 5000}).status_code == 404


def test_reset_restores_snapshot(client: TestClient, settings: Settings) -> None:
    client.post("/api/chain/flag", json={"receiver_id": NEW_RECEIVER})
    assert client.post("/api/chain/reset", json={"confirm": False}).status_code == 422
    assert client.get("/api/chain/summary").json()["blocks"] == SNAPSHOT_BLOCKS + 1
    reset = client.post("/api/chain/reset", json={"confirm": True})
    assert reset.status_code == 200
    assert (reset.json()["blocks"], reset.json()["flagged_accounts"]) == (SNAPSHOT_BLOCKS, SNAPSHOT_FLAGGED)
    assert len(chain_on_disk(settings).chain) == SNAPSHOT_BLOCKS
    assert client.get(f"/api/chain/account/{NEW_RECEIVER}").json()["in_registry"] is False


def test_live_chain_survives_restart(settings: Settings, artifacts) -> None:  # type: ignore[no-untyped-def]
    from walletguard.app import create_app

    with TestClient(create_app(settings, artifacts)) as first:
        first.post("/api/chain/flag", json={"receiver_id": NEW_RECEIVER})
    with TestClient(create_app(settings, artifacts)) as second:
        assert second.get(f"/api/chain/account/{NEW_RECEIVER}").json()["in_registry"] is True
        assert second.get("/api/chain/summary").json()["blocks"] == SNAPSHOT_BLOCKS + 1
    assert not list(settings.data_dir.glob("*.tmp"))  # atomic writes leave no temp files


def test_edited_chain_file_is_reported_and_blocks_writes(settings: Settings, artifacts) -> None:  # type: ignore[no-untyped-def]
    from walletguard.app import create_app

    with TestClient(create_app(settings, artifacts)):
        pass  # first run writes chain.json
    data = json.loads(settings.chain_path.read_text(encoding="utf-8"))
    data["blocks"][5]["records"].pop(0)  # someone secretly deletes a flagged account
    settings.chain_path.write_text(json.dumps(data), encoding="utf-8")

    with TestClient(create_app(settings, artifacts)) as client:
        health = client.get("/api/health").json()
        assert health["chain_valid"] is False and health["status"] == "degraded"
        assert client.get("/api/chain/validate").json()["broken_block_index"] == 5
        assert client.post("/api/chain/flag", json={"receiver_id": NEW_RECEIVER}).status_code == 409
        assert client.post("/api/chain/reset", json={"confirm": True}).json()["valid"] is True


def test_unreadable_chain_file_is_moved_aside(settings: Settings, artifacts) -> None:  # type: ignore[no-untyped-def]
    from walletguard.app import create_app

    settings.data_dir.mkdir(parents=True)
    settings.chain_path.write_text("{not json", encoding="utf-8")
    with TestClient(create_app(settings, artifacts)) as client:
        assert client.get("/api/chain/summary").json()["blocks"] == SNAPSHOT_BLOCKS
    assert len(list(settings.data_dir.glob("chain.unreadable-*.json"))) == 1


def test_tamper_demo_edits_only_a_copy_of_the_block(client: TestClient) -> None:
    for action in ("delete", "change"):
        before = client.get("/api/chain/blocks/1").json()
        demo = client.post("/api/chain/tamper-demo", json={"block_index": 1, "action": action}).json()
        assert demo["after"]["valid"] is False
        # The live block keeps every record and its exact contents.
        assert client.get("/api/chain/blocks/1").json() == before
