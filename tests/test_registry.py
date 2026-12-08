"""Shared registry module: serialisation keeps hashes honest; tampering is caught after a reload."""

from __future__ import annotations

import json

from walletguard.core.registry import FraudRegistryChain, hash_account


def small_chain() -> FraudRegistryChain:
    registry = FraudRegistryChain()
    registry.add_block([{"type": "FLAGGED_ACCOUNT", "account_hash": hash_account("C1"), "source": "t"}])
    registry.add_block([{"type": "HOLD_ALERT", "step": 400, "risk": 0.91, "reason": "high_model_risk",
                         "amount": 10.5}])
    registry.add_block([{"type": "DELISTED", "account_hash": hash_account("C1"), "reason": "r",
                         "approved_by": "Bank_A"}])
    return registry


def test_hash_account_uses_salt_prefix() -> None:
    import hashlib

    assert hash_account("C1") == hashlib.sha256(b"MGT16503-shared-secretC1").hexdigest()


def test_round_trip_keeps_hashes_and_flags() -> None:
    registry = small_chain()
    loaded = FraudRegistryChain.from_dict(json.loads(json.dumps(registry.to_dict())))
    assert [b.hash for b in loaded.chain] == [b.hash for b in registry.chain]
    assert loaded.is_chain_valid() == (True, "Chain is valid")
    assert loaded.flagged == registry.flagged == set()


def test_edited_file_is_detected_after_reload() -> None:
    data = small_chain().to_dict()
    data["blocks"][2]["records"][0]["amount"] = 1.0
    loaded = FraudRegistryChain.from_dict(data)
    assert loaded.is_chain_valid() == (False, "Block 2: contents were changed (hash mismatch)")
    assert loaded.first_broken_block() == (2, "Block 2: contents were changed (hash mismatch)")


def test_validators_rotate_by_block_index() -> None:
    assert [b.validator for b in small_chain().chain] == ["SBP_Observer", "Wallet_B", "Wallet_C", "Bank_D"]
