"""Rebuild the shared fraud registry and run the notebook's hour-by-hour smart-contract simulation.

Ported from notebooks/MGT16503_Project_70202130_Code_v5.ipynb (cells 32, 34, 37 and 39).
Reads artifacts/work/test_scores_full.parquet and artifacts/registry_seed.json (from
ml/train_export.py) and writes artifacts/simulation.json and the compact, committed
artifacts/test_scores.parquet (no receiver identities, only each transfer's registry status).

Usage:
    python ml/simulate.py [--artifacts artifacts/]
"""

from __future__ import annotations

import argparse
import copy
import json
import sys
import time
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from registry import (
    REGISTRY_MIN_RISK,
    RISK_THRESHOLD,
    FraudRegistryChain,
    Record,
    smart_contract_decision,
)

Json = dict[str, Any]

SETUPS = {
    "model_only": "Model only (risk > 0.8)",
    "registry_only": "Registry only",
    "approved": "Approved rule: risk > 0.8 OR registry",
    "refined": "Refined rule: risk > 0.8 OR (registry AND risk > 0.5)",
}


def seed_registry(seed: Json) -> FraudRegistryChain:
    """Cell 32: training-period fraud receivers, written 500 records per block."""
    registry = FraudRegistryChain()
    records: list[Record] = [
        {"type": "FLAGGED_ACCOUNT", "account_hash": h, "source": seed["source"]}
        for h in seed["account_hashes"]
    ]
    per_block = int(seed["records_per_block"])
    for i in range(0, len(records), per_block):
        registry.add_block(records[i:i + per_block])
    return registry


def run_hourly(registry: FraudRegistryChain, test: pd.DataFrame) -> tuple[np.ndarray, list[Json]]:
    """Cell 34 loop. Returns each transfer's registry status and the chain size after every hour.

    Registry status is read at the START of each hour: receivers confirmed during the hour only
    join the registry once the hour's block is written.
    """
    in_registry = np.zeros(len(test), bool)
    positions = test.groupby("step").indices
    chain_by_hour: list[Json] = []
    for step in sorted(positions):
        idx = positions[step]
        hour = test.iloc[idx]
        flags = hour["receiver_hash"].map(registry.is_flagged).to_numpy()
        in_registry[idx] = flags
        # The APPROVED contract runs on every transfer of the hour; each hold is recorded on chain.
        alerts: list[Record] = []
        for risk, flagged, amount in zip(hour["risk_rf"].to_numpy(), flags, hour["amount"].to_numpy()):
            action, reason = smart_contract_decision(risk, flagged)
            if action == "HOLD":
                alerts.append({"type": "HOLD_ALERT", "step": int(step), "risk": round(float(risk), 4),
                               "reason": reason, "amount": round(float(amount), 2)})
        # After review, this hour's confirmed fraud receivers join the registry.
        confirmed = hour.loc[hour["is_fraud"] == 1, "receiver_hash"].drop_duplicates()
        new_flags: list[Record] = [
            {"type": "FLAGGED_ACCOUNT", "account_hash": h, "source": f"confirmed_fraud_step_{int(step)}"}
            for h in confirmed if not registry.is_flagged(h)
        ]
        if alerts or new_flags:
            registry.add_block(alerts + new_flags)
        chain_by_hour.append({"step": int(step), "blocks": len(registry.chain),
                              "flagged_accounts": len(registry.flagged)})
    return in_registry, chain_by_hour


def held_masks(risk: np.ndarray, in_registry: np.ndarray) -> dict[str, np.ndarray]:
    held_model = risk > RISK_THRESHOLD
    return {
        "model_only": held_model,
        "registry_only": in_registry,
        "approved": held_model | in_registry,
        "refined": held_model | (in_registry & (risk > REGISTRY_MIN_RISK)),
    }


def summarise(held: np.ndarray, y: np.ndarray, amt: np.ndarray) -> Json:
    """Cell 34 summarise(): benefit (fraud stopped) vs customer cost (genuine held)."""
    return {
        "transfers_held": int(held.sum()),
        "fraud_caught": int((held & y).sum()),
        "fraud_caught_pct": float((held & y).sum() / y.sum()),
        "fraud_value_stopped_pct": float(amt[held & y].sum() / amt[y].sum()),
        "genuine_held": int((held & ~y).sum()),
        "false_hold_rate": float((held & ~y).sum() / (~y).sum()),
        "share_of_holds_fraud": float((held & y).sum() / max(held.sum(), 1)),
    }


def hourly_series(
    test: pd.DataFrame, masks: dict[str, np.ndarray], chain_by_hour: list[Json]
) -> list[Json]:
    y = test["is_fraud"].to_numpy().astype(bool)
    frame = pd.DataFrame({"step": test["step"].to_numpy()})
    for setup in ("approved", "refined"):
        held = masks[setup]
        frame[f"{setup}_holds"] = held
        frame[f"{setup}_fraud_caught"] = held & y
        frame[f"{setup}_genuine_held"] = held & ~y
    per_hour = frame.groupby("step").sum()
    chain = {row["step"]: row for row in chain_by_hour}
    return [
        {
            "step": int(step),
            "approved": {"holds": int(r.approved_holds), "fraud_caught": int(r.approved_fraud_caught),
                         "genuine_held": int(r.approved_genuine_held)},
            "refined": {"holds": int(r.refined_holds), "fraud_caught": int(r.refined_fraud_caught),
                        "genuine_held": int(r.refined_genuine_held)},
            "blocks": chain[step]["blocks"],
            "flagged_accounts": chain[step]["flagged_accounts"],
        }
        for step, r in per_hour.iterrows()
    ]


def compact_scores(test: pd.DataFrame, in_registry: np.ndarray) -> pd.DataFrame:
    """The per-transfer table the app needs: no receiver identity, only its registry status.

    `receiver_in_registry` is the registry state at the start of the transfer's hour under the
    approved-rule simulation, exactly what the notebook's masks use, so every set-up can be
    recomputed from this table alone.
    """
    return pd.DataFrame({
        "step": test["step"].astype("int16"),
        "type": test["type"].astype("category"),
        # float64: float32 would shift individual amounts by up to ~1.5 on the largest transfers.
        "amount": test["amount"].astype("float64"),
        "receiver_in_registry": in_registry.astype(bool),
        "is_fraud": test["is_fraud"].astype("int8"),
        # float32 is safe for RF: checked below that no 0.5 / 0.8 decision changes.
        "risk_rf": test["risk_rf"].astype("float32"),
        # float64: one LR score sits on the 0.8 boundary and would flip under >= in float32.
        "risk_lr": test["risk_lr"].astype("float64"),
    })


def check_compact_decisions(full: pd.DataFrame, compact: pd.DataFrame) -> None:
    """Refuse to write a table whose stored scores would change any threshold decision."""
    for col in ("risk_rf", "risk_lr"):
        exact = full[col].to_numpy()
        stored = compact[col].to_numpy()
        for thr in (REGISTRY_MIN_RISK, RISK_THRESHOLD):
            if not (np.array_equal(exact > thr, stored > thr) and np.array_equal(exact >= thr, stored >= thr)):
                sys.exit(f"Stored {col} ({stored.dtype}) changes decisions at {thr}; widen its dtype.")


def tamper_test(registry: FraudRegistryChain) -> Json:
    """Cell 37: secretly delete one flagged account from a block, check detection, then restore."""
    before = registry.is_chain_valid()
    target = next(b for b in registry.chain if any(r["type"] == "FLAGGED_ACCOUNT" for r in b.records))
    original_records = json.loads(json.dumps(target.records))
    k = next(i for i, r in enumerate(target.records) if r["type"] == "FLAGGED_ACCOUNT")
    removed = target.records.pop(k)
    after = registry.is_chain_valid()
    target.records = original_records
    restored = registry.is_chain_valid()
    return {
        "tampered_block": target.index,
        "removed_account_hash_prefix": removed["account_hash"][:16],
        "before": {"valid": before[0], "message": before[1]},
        "after_tampering": {"valid": after[0], "message": after[1]},
        "after_restoring": {"valid": restored[0], "message": restored[1]},
    }


def correction_demo(registry: FraudRegistryChain) -> Json:
    """Cell 39: a wrongly flagged account is DELISTED by a new block on a copy; nothing is erased."""
    demo = copy.deepcopy(registry)
    wrong_hash = next(r["account_hash"] for b in demo.chain for r in b.records
                      if r["type"] == "FLAGGED_ACCOUNT")
    low_risk = 0.10
    before = {"in_registry": demo.is_flagged(wrong_hash),
              "decision": list(smart_contract_decision(low_risk, demo.is_flagged(wrong_hash)))}
    demo.add_block([{"type": "DELISTED", "account_hash": wrong_hash,
                     "reason": "review_cleared_customer", "approved_by": "Bank_A_fraud_team"}])
    valid = demo.is_chain_valid()
    after = {"in_registry": demo.is_flagged(wrong_hash),
             "decision": list(smart_contract_decision(low_risk, demo.is_flagged(wrong_hash))),
             "chain_valid": valid[0],
             "replay_matches": demo.replay_flags() == demo.flagged}
    trail = [{"block": idx, "validator": v, "type": rec["type"],
              "detail": rec.get("source", rec.get("reason"))}
             for idx, v, rec in demo.account_history(wrong_hash)]
    demo.chain[-1].records[0]["reason"] = "edited_later"
    edited = demo.is_chain_valid()
    return {
        "account_hash_prefix": wrong_hash[:16],
        "risk_score": low_risk,
        "before": before,
        "after": after,
        "audit_trail": trail,
        "edit_delisted_record": {"valid": edited[0], "message": edited[1]},
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--artifacts", type=Path, default=Path("artifacts"))
    args = parser.parse_args()
    scores_path = args.artifacts / "work" / "test_scores_full.parquet"
    seed_path = args.artifacts / "registry_seed.json"
    if not (scores_path.exists() and seed_path.exists()):
        sys.exit(f"Missing {scores_path} or {seed_path}. Run python ml/train_export.py first.")
    t_start = time.time()

    test = pd.read_parquet(scores_path)
    seed = json.loads(seed_path.read_text(encoding="utf-8"))
    registry = seed_registry(seed)
    seed_blocks, seed_flagged = len(registry.chain), len(registry.flagged)

    in_registry, chain_by_hour = run_hourly(registry, test)
    risk = test["risk_rf"].to_numpy()
    y = test["is_fraud"].to_numpy().astype(bool)
    amt = test["amount"].to_numpy()
    masks = held_masks(risk, in_registry)
    valid = registry.is_chain_valid()

    result: Json = {
        "risk_threshold": RISK_THRESHOLD,
        "registry_min_risk": REGISTRY_MIN_RISK,
        "test_rows": len(test),
        "test_fraud": int(y.sum()),
        "setups": {key: {"label": label, **summarise(masks[key], y, amt)} for key, label in SETUPS.items()},
        "hourly": hourly_series(test, masks, chain_by_hour),
        "registry": {
            "seed_blocks": seed_blocks,
            "seed_flagged_accounts": seed_flagged,
            "final_blocks": len(registry.chain),
            "final_flagged_accounts": len(registry.flagged),
            "chain_valid": valid[0],
            "chain_message": valid[1],
            "replay_matches": registry.replay_flags() == registry.flagged,
        },
        "tamper_test": tamper_test(registry),
        "correction_demo": correction_demo(registry),
    }
    out = args.artifacts / "simulation.json"
    out.write_text(json.dumps(result, indent=2), encoding="utf-8")

    compact = compact_scores(test, in_registry)
    check_compact_decisions(test, compact)
    scores_out = args.artifacts / "test_scores.parquet"
    compact.to_parquet(scores_out, index=False, compression="zstd")

    print(f"Registry seeded: {seed_flagged:,} accounts in {seed_blocks} blocks")
    print(f"{'Set-up':<56}{'Held':>8}{'Caught':>8}{'Genuine held':>14}")
    for key, label in SETUPS.items():
        s = result["setups"][key]
        print(f"{label:<56}{s['transfers_held']:>8,}{s['fraud_caught']:>8,}{s['genuine_held']:>14,}")
    r = result["registry"]
    print(f"Final chain: {r['final_blocks']:,} blocks, {r['final_flagged_accounts']:,} hashed accounts, "
          f"{r['chain_message']}")
    t = result["tamper_test"]
    print(f"Tamper test: {t['after_tampering']['message']} -> restored: {t['after_restoring']['message']}")
    print(f"Wrote {out} ({out.stat().st_size / 1024:.0f} KB)")
    print(f"Wrote {scores_out} ({scores_out.stat().st_size / 1_048_576:.2f} MB)")
    print(f"Run time: {time.time() - t_start:.0f} s")


if __name__ == "__main__":
    main()
