"""Shared fraud registry and smart contract, ported from notebook v5 (cells 30 and 34).

This is the single implementation used by both the ML scripts (ml/simulate.py, ml/train_export.py)
and the backend API. The logic must stay identical to the notebook: account hashing, block hashing,
round-robin validators, the flagged set and the hold rule all feed the expected results in
CLAUDE.md section 4.
"""

from __future__ import annotations

import datetime
import hashlib
import json
from typing import Any

# Agreed by consortium members; stops simple reverse lookup of IDs.
CONSORTIUM_SALT = "MGT16503-shared-secret"

RISK_THRESHOLD = 0.8  # high-risk threshold (approved)
REGISTRY_MIN_RISK = 0.5  # refined rule: a registry hit also needs at least the default 0.5 risk

# Identifies the JSON layout written by FraudRegistryChain.to_dict(), so a future layout change
# can be detected instead of silently misread.
CHAIN_FORMAT = "walletguard-chain"
CHAIN_FORMAT_VERSION = 1

Record = dict[str, Any]


def hash_account(account_id: str) -> str:
    """One-way salted SHA-256 of an account ID; raw IDs never go on the chain. Salt is a prefix."""
    return hashlib.sha256((CONSORTIUM_SALT + str(account_id)).encode()).hexdigest()


def smart_contract_decision(
    risk_score: float,
    receiver_flagged: bool,
    refined: bool = False,
    risk_threshold: float = RISK_THRESHOLD,
    registry_min_risk: float = REGISTRY_MIN_RISK,
) -> tuple[str, str]:
    """Approved: HOLD if risk > 0.8 OR registry. Refined: HOLD if risk > 0.8 OR (registry AND risk > 0.5).

    Comparisons are strict and model risk is checked first, exactly as in the notebook, so a
    high-risk transfer to a flagged receiver reports `high_model_risk`. The threshold arguments
    default to the notebook constants; only the app's what-if tools pass other values.
    """
    if risk_score > risk_threshold:
        return "HOLD", "high_model_risk"
    if receiver_flagged and (not refined or risk_score > registry_min_risk):
        return "HOLD", "receiver_in_registry"
    return "RELEASE", "passed_checks"


class Block:
    def __init__(
        self,
        index: int,
        records: list[Record],
        previous_hash: str,
        validator: str,
        timestamp: str | None = None,
    ) -> None:
        self.index = index
        # Wall-clock timestamp (as in the notebook), so block hashes differ between runs.
        self.timestamp = timestamp or datetime.datetime.now(datetime.timezone.utc).isoformat()
        self.records = records
        self.validator = validator  # institution that wrote the block
        self.previous_hash = previous_hash
        self.hash = self.compute_hash()

    def compute_hash(self) -> str:
        content = json.dumps(
            {
                "index": self.index,
                "timestamp": self.timestamp,
                "records": self.records,
                "validator": self.validator,
                "previous_hash": self.previous_hash,
            },
            sort_keys=True,
        )
        return hashlib.sha256(content.encode()).hexdigest()

    def to_dict(self) -> dict[str, Any]:
        return {
            "index": self.index,
            "timestamp": self.timestamp,
            "records": self.records,
            "validator": self.validator,
            "previous_hash": self.previous_hash,
            "hash": self.hash,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> Block:
        block = cls(
            int(data["index"]), list(data["records"]), str(data["previous_hash"]),
            str(data["validator"]), str(data["timestamp"]),
        )
        # Keep the STORED hash rather than the recomputed one: if the file was edited, the
        # mismatch must stay visible to is_chain_valid().
        block.hash = str(data["hash"])
        return block


class FraudRegistryChain:
    VALIDATORS = ["Bank_A", "Wallet_B", "Wallet_C", "Bank_D"]  # permissioned members (simulated)

    def __init__(self) -> None:
        self.chain: list[Block] = [
            Block(0, [{"type": "GENESIS", "note": "Shared fraud registry created"}], "0" * 64, "SBP_Observer")
        ]
        self.flagged: set[str] = set()  # fast lookup of flagged hashes

    def add_block(self, records: list[Record]) -> Block:
        # Round-robin by new block index, so block 1 is written by Wallet_B.
        validator = self.VALIDATORS[len(self.chain) % len(self.VALIDATORS)]
        block = Block(len(self.chain), records, self.chain[-1].hash, validator)
        self.chain.append(block)
        for r in records:
            if r["type"] == "FLAGGED_ACCOUNT":
                self.flagged.add(r["account_hash"])
            elif r["type"] == "DELISTED":  # correction: account cleared after review
                self.flagged.discard(r["account_hash"])
        return block

    def is_flagged(self, account_hash: str) -> bool:
        return account_hash in self.flagged

    def account_history(self, account_hash: str) -> list[tuple[int, str, Record]]:
        """Full audit trail of one account: every record about it, in block order."""
        return [
            (b.index, b.validator, r)
            for b in self.chain
            for r in b.records
            if r.get("account_hash") == account_hash
        ]

    def replay_flags(self) -> set[str]:
        """Rebuild the flagged set from the chain alone (latest record for each account wins)."""
        flags: set[str] = set()
        for b in self.chain:
            for r in b.records:
                if r["type"] == "FLAGGED_ACCOUNT":
                    flags.add(r["account_hash"])
                elif r["type"] == "DELISTED":
                    flags.discard(r["account_hash"])
        return flags

    def first_broken_block(self) -> tuple[int, str] | None:
        """Index and reason of the first block that fails the notebook's check, or None if valid."""
        for i in range(1, len(self.chain)):
            cur, prev = self.chain[i], self.chain[i - 1]
            if cur.hash != cur.compute_hash():
                return i, f"Block {i}: contents were changed (hash mismatch)"
            if cur.previous_hash != prev.hash:
                return i, f"Block {i}: link to block {i-1} is broken"
        return None

    def is_chain_valid(self) -> tuple[bool, str]:
        broken = self.first_broken_block()
        if broken is not None:
            return False, broken[1]
        return True, "Chain is valid"

    def to_dict(self) -> dict[str, Any]:
        """Every block with all fields, including timestamps and hashes. Only salted hashes."""
        return {
            "format": CHAIN_FORMAT,
            "version": CHAIN_FORMAT_VERSION,
            "blocks": [b.to_dict() for b in self.chain],
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> FraudRegistryChain:
        if data.get("format") != CHAIN_FORMAT or data.get("version") != CHAIN_FORMAT_VERSION:
            raise ValueError(
                f"Not a {CHAIN_FORMAT} v{CHAIN_FORMAT_VERSION} file "
                f"(found {data.get('format')!r} v{data.get('version')!r})"
            )
        registry = cls.__new__(cls)
        registry.chain = [Block.from_dict(b) for b in data["blocks"]]
        if not registry.chain:
            raise ValueError("Chain file has no blocks")
        # The flagged set is derived state: rebuild it from the records, never trust a stored copy.
        registry.flagged = registry.replay_flags()
        return registry
