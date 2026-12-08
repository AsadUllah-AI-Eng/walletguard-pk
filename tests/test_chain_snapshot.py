"""artifacts/chain_snapshot.json.gz: the notebook's chain at the end of the hour-by-hour simulation."""

from __future__ import annotations

import gzip
import json
import re
from pathlib import Path

import pytest

from walletguard.core.registry import FraudRegistryChain

SNAPSHOT = Path(__file__).resolve().parent.parent / "artifacts" / "chain_snapshot.json.gz"
MAX_BYTES = 20 * 1024 * 1024

if not SNAPSHOT.exists():
    pytest.skip(f"{SNAPSHOT} is missing. Run `python ml/simulate.py` first.", allow_module_level=True)


@pytest.fixture(scope="module")
def raw_json() -> str:
    return gzip.decompress(SNAPSHOT.read_bytes()).decode("utf-8")


@pytest.fixture(scope="module")
def registry(raw_json: str) -> FraudRegistryChain:
    return FraudRegistryChain.from_dict(json.loads(raw_json))


def test_snapshot_matches_section_4(registry: FraudRegistryChain) -> None:
    assert len(registry.chain) == 429
    assert len(registry.flagged) == 8_154
    assert registry.is_chain_valid() == (True, "Chain is valid")
    assert registry.replay_flags() == registry.flagged


def test_snapshot_keeps_every_block_field(raw_json: str) -> None:
    blocks = json.loads(raw_json)["blocks"]
    assert set(blocks[0]) == {"index", "timestamp", "records", "validator", "previous_hash", "hash"}
    assert blocks[0]["validator"] == "SBP_Observer"
    assert blocks[0]["previous_hash"] == "0" * 64
    assert blocks[1]["validator"] == "Wallet_B"
    assert [b["index"] for b in blocks] == list(range(429))


def test_snapshot_holds_no_raw_account_ids(raw_json: str) -> None:
    # PaySim IDs look like C1234567 / M1234567; only 64-hex salted hashes may appear.
    assert re.search(r'"[CM]\d{5,}"', raw_json) is None
    for block in json.loads(raw_json)["blocks"]:
        for record in block["records"]:
            if "account_hash" in record:
                assert re.fullmatch(r"[0-9a-f]{64}", record["account_hash"])


def test_snapshot_is_well_under_20_mb() -> None:
    assert SNAPSHOT.stat().st_size < MAX_BYTES
