"""The live fraud registry: one FraudRegistryChain in memory, persisted as JSON after every block.

The chain starts as the notebook's end-of-simulation chain (artifacts/chain_snapshot.json.gz) and
grows only by appending blocks. Nothing is ever removed; corrections are DELISTED blocks.
"""

from __future__ import annotations

import copy
import datetime
import gzip
import json
import logging
import threading
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

from walletguard.core.registry import Block, FraudRegistryChain, Record
from walletguard.fileio import write_atomic

log = logging.getLogger(__name__)

TamperAction = Literal["delete", "change"]

# What "change" does to each record type in the tamper demo: a plausible cover-up edit.
_TAMPER_EDITS: dict[str, tuple[str, Any]] = {
    "FLAGGED_ACCOUNT": ("source", "tampered"),
    "HOLD_ALERT": ("risk", 0.0),
    "DELISTED": ("approved_by", "tampered"),
}


class ChainError(Exception):
    """Base for chain operations the caller asked for but that cannot be done."""


class AccountNotFlaggedError(ChainError):
    pass


class AccountAlreadyFlaggedError(ChainError):
    pass


class ChainInvalidError(ChainError):
    pass


class BlockNotFoundError(ChainError):
    pass


class TamperTargetError(ChainError):
    pass


@dataclass(frozen=True)
class Validity:
    valid: bool
    message: str
    broken_block_index: int | None

    @classmethod
    def of(cls, registry: FraudRegistryChain) -> Validity:
        broken = registry.first_broken_block()
        if broken is None:
            return cls(True, "Chain is valid", None)
        return cls(False, broken[1], broken[0])

    def to_dict(self) -> dict[str, Any]:
        return {"valid": self.valid, "message": self.message, "broken_block_index": self.broken_block_index}


def load_snapshot(path: Path) -> FraudRegistryChain:
    return FraudRegistryChain.from_dict(json.loads(gzip.decompress(path.read_bytes())))


def block_to_dict(block: Block) -> dict[str, Any]:
    return {**block.to_dict(), "record_count": len(block.records)}


class ChainStore:
    def __init__(self, chain_path: Path, snapshot_path: Path) -> None:
        self._chain_path = chain_path
        self._snapshot_path = snapshot_path
        # Uvicorn runs sync endpoints in a thread pool; appends and reads must not interleave.
        self._lock = threading.RLock()
        self._registry = self._load_or_create()
        self._validity = Validity.of(self._registry)
        if not self._validity.valid:
            log.warning("Live chain at %s is not valid: %s", chain_path, self._validity.message)

    # ------------------------------------------------------------------ persistence

    def _load_or_create(self) -> FraudRegistryChain:
        if self._chain_path.exists():
            try:
                return FraudRegistryChain.from_dict(json.loads(self._chain_path.read_text(encoding="utf-8")))
            except (ValueError, KeyError, TypeError) as exc:
                # Keep the unreadable file for inspection rather than overwriting it.
                stamp = datetime.datetime.now().strftime("%Y%m%d-%H%M%S")
                aside = self._chain_path.with_name(f"chain.unreadable-{stamp}.json")
                self._chain_path.replace(aside)
                log.warning("Could not read %s (%s); moved it to %s and restored the snapshot",
                            self._chain_path, exc, aside)
        registry = load_snapshot(self._snapshot_path)
        self._save(registry)
        return registry

    def _save(self, registry: FraudRegistryChain) -> None:
        payload = json.dumps(registry.to_dict(), separators=(",", ":"))
        write_atomic(self._chain_path, payload.encode("utf-8"))

    def _append(self, records: list[Record]) -> Block:
        if not self._validity.valid:
            raise ChainInvalidError(
                f"The live chain is not valid ({self._validity.message}); reset it before adding blocks."
            )
        block = self._registry.add_block(records)
        try:
            self._save(self._registry)
        except OSError:
            # Keep memory and disk in step: if the block could not be saved, it does not exist.
            self._registry.chain.pop()
            self._registry.flagged = self._registry.replay_flags()
            raise
        return block

    # ------------------------------------------------------------------ reads

    def is_flagged(self, account_hash: str) -> bool:
        with self._lock:
            return self._registry.is_flagged(account_hash)

    def summary(self) -> dict[str, Any]:
        with self._lock:
            last = self._registry.chain[-1]
            return {
                "blocks": len(self._registry.chain),
                "flagged_accounts": len(self._registry.flagged),
                "last_block_index": last.index,
                "last_hash": last.hash,
                "last_validator": last.validator,
                "last_timestamp": last.timestamp,
                **self._validity.to_dict(),
            }

    def validate(self) -> dict[str, Any]:
        """Full re-check of every block; also confirms the flagged set can be rebuilt from records."""
        with self._lock:
            self._validity = Validity.of(self._registry)
            return {
                **self._validity.to_dict(),
                "blocks": len(self._registry.chain),
                "flagged_accounts": len(self._registry.flagged),
                "replay_matches": self._registry.replay_flags() == self._registry.flagged,
            }

    def blocks(self, offset: int, limit: int) -> dict[str, Any]:
        """Newest first: offset 0 is the latest block."""
        with self._lock:
            total = len(self._registry.chain)
            newest = total - 1 - offset
            oldest = max(newest - limit + 1, 0)
            items = [block_to_dict(self._registry.chain[i]) for i in range(newest, oldest - 1, -1)]
            return {"total": total, "offset": offset, "limit": limit, "blocks": items}

    def block(self, index: int) -> dict[str, Any]:
        with self._lock:
            if not 0 <= index < len(self._registry.chain):
                raise BlockNotFoundError(f"No block {index}; the chain has {len(self._registry.chain)} blocks")
            return block_to_dict(self._registry.chain[index])

    def account(self, account_hash: str) -> dict[str, Any]:
        with self._lock:
            history = [
                {"block_index": idx, "validator": validator,
                 "timestamp": self._registry.chain[idx].timestamp, "record": record}
                for idx, validator, record in self._registry.account_history(account_hash)
            ]
            return {"account_hash": account_hash, "in_registry": self._registry.is_flagged(account_hash),
                    "history": history}

    # ------------------------------------------------------------------ writes

    def flag(self, account_hash: str, source: str) -> Block:
        with self._lock:
            if self._registry.is_flagged(account_hash):
                raise AccountAlreadyFlaggedError("This account is already flagged in the registry")
            return self._append([{"type": "FLAGGED_ACCOUNT", "account_hash": account_hash, "source": source}])

    def hold_alert(self, step: int, risk: float, reason: str, amount: float) -> Block:
        # Same fields and rounding as the notebook's hourly simulation (cell 34).
        record = {"type": "HOLD_ALERT", "step": int(step), "risk": round(float(risk), 4),
                  "reason": reason, "amount": round(float(amount), 2)}
        with self._lock:
            return self._append([record])

    def delist(self, account_hash: str, reason: str, approved_by: str) -> Block:
        with self._lock:
            if not self._registry.is_flagged(account_hash):
                raise AccountNotFlaggedError("This account is not currently flagged in the registry")
            return self._append([{"type": "DELISTED", "account_hash": account_hash,
                                  "reason": reason, "approved_by": approved_by}])

    def reset(self) -> dict[str, Any]:
        """Discard every app-made block and restore the notebook's end-of-simulation chain."""
        registry = load_snapshot(self._snapshot_path)
        with self._lock:
            self._save(registry)
            self._registry = registry
            self._validity = Validity.of(registry)
        return self.summary()

    # ------------------------------------------------------------------ tamper demo

    def tamper_demo(self, block_index: int | None, action: TamperAction) -> dict[str, Any]:
        """Tamper with a deep COPY of the chain and show that validation catches it.

        The live chain is never touched; its validity is re-checked afterwards to prove it.
        """
        with self._lock:
            replica = self._replica()
            # The replica starts identical to the live chain, so it has the live chain's validity;
            # re-hashing all ~430 blocks here would only repeat that check.
            before = self._validity
        target = self._tamper_target(replica, block_index)
        if not target.records:
            raise TamperTargetError(f"Block {target.index} has no records to tamper with")
        # Prefer a flagged account, as in the notebook's tamper test (cell 37).
        k = next((i for i, r in enumerate(target.records) if r["type"] == "FLAGGED_ACCOUNT"), 0)
        original = copy.deepcopy(target.records[k])
        if action == "delete":
            target.records.pop(k)
            changed = None
        else:
            field, value = _TAMPER_EDITS.get(original["type"], ("note", "tampered"))
            target.records[k][field] = value
            changed = target.records[k]
        after = Validity.of(replica)
        evidence = self._tamper_evidence(replica, target)
        with self._lock:
            live = {**Validity.of(self._registry).to_dict(), "blocks": len(self._registry.chain)}
        return {
            "block_index": target.index,
            "action": action,
            "record_index": k,
            "record_before": original,
            "record_after": changed,
            "before": before.to_dict(),
            "after": after.to_dict(),
            "broken_block_index": after.broken_block_index,
            "evidence": evidence,
            "live_chain": live,
        }

    def _replica(self) -> FraudRegistryChain:
        """A copy of the live chain that the tamper demo may edit (caller holds the lock).

        Only one block is ever edited, and _tamper_target swaps in a deep copy of that block before
        the edit, so the other blocks can be shared with the live chain. Deep-copying all of them
        took about as long as validating the chain twice.
        """
        replica = FraudRegistryChain.__new__(FraudRegistryChain)
        replica.chain = list(self._registry.chain)
        replica.flagged = set(self._registry.flagged)
        return replica

    @staticmethod
    def _tamper_evidence(replica: FraudRegistryChain, target: Block) -> dict[str, Any]:
        """Why validation fails: the stored hash no longer matches the hash of the edited contents.

        The next block still points at the stored hash, so hiding the edit would mean re-hashing
        every later block, which the other consortium members would not accept.
        """
        following = replica.chain[target.index + 1] if target.index + 1 < len(replica.chain) else None
        return {
            "stored_hash": target.hash,
            "recomputed_hash": target.compute_hash(),
            "next_block_index": following.index if following else None,
            "next_block_previous_hash": following.previous_hash if following else None,
        }

    @staticmethod
    def _tamper_target(replica: FraudRegistryChain, block_index: int | None) -> Block:
        if block_index is None:
            found = next((b for b in replica.chain[1:]
                          if any(r["type"] == "FLAGGED_ACCOUNT" for r in b.records)), None)
            if found is None:
                raise TamperTargetError("No block with a flagged account to tamper with")
            return ChainStore._detach(replica, found.index)
        if block_index == 0:
            # The notebook's check starts at block 1: genesis is the agreed anchor, not re-hashed.
            raise TamperTargetError("Block 0 is the genesis block; pick a block from 1 upwards")
        if not 0 < block_index < len(replica.chain):
            raise BlockNotFoundError(f"No block {block_index}; the chain has {len(replica.chain)} blocks")
        return ChainStore._detach(replica, block_index)

    @staticmethod
    def _detach(replica: FraudRegistryChain, index: int) -> Block:
        """Replace block `index` of the replica with a deep copy, so editing it never reaches the live chain."""
        replica.chain[index] = copy.deepcopy(replica.chain[index])
        return replica.chain[index]
