"""Hold outcomes of the four contract set-ups over a set of transfers (notebook cell 34).

Shared by ml/simulate.py (which writes simulation.json) and the backend rules lab, so both count
holds with the same masks. Comparisons are strict, as in the smart contract.
"""

from __future__ import annotations

from typing import Any

import numpy as np

from walletguard.core.registry import REGISTRY_MIN_RISK, RISK_THRESHOLD

SETUP_KEYS = ("model_only", "registry_only", "approved", "refined")


def setup_labels(
    risk_threshold: float = RISK_THRESHOLD, registry_min_risk: float = REGISTRY_MIN_RISK
) -> dict[str, str]:
    rt, rm = f"{risk_threshold:g}", f"{registry_min_risk:g}"
    return {
        "model_only": f"Model only (risk > {rt})",
        "registry_only": "Registry only",
        "approved": f"Approved rule: risk > {rt} OR registry",
        "refined": f"Refined rule: risk > {rt} OR (registry AND risk > {rm})",
    }


def held_masks(
    risk: np.ndarray,
    in_registry: np.ndarray,
    risk_threshold: float = RISK_THRESHOLD,
    registry_min_risk: float = REGISTRY_MIN_RISK,
) -> dict[str, np.ndarray]:
    held_model = risk > risk_threshold
    return {
        "model_only": held_model,
        "registry_only": in_registry,
        "approved": held_model | in_registry,
        "refined": held_model | (in_registry & (risk > registry_min_risk)),
    }


def summarise(held: np.ndarray, y: np.ndarray, amt: np.ndarray) -> dict[str, Any]:
    """Cell 34 summarise(): benefit (fraud stopped) vs customer cost (genuine held). `y` is boolean."""
    return {
        "transfers_held": int(held.sum()),
        "fraud_caught": int((held & y).sum()),
        "fraud_caught_pct": float((held & y).sum() / y.sum()),
        "fraud_value_stopped_pct": float(amt[held & y].sum() / amt[y].sum()),
        "genuine_held": int((held & ~y).sum()),
        "false_hold_rate": float((held & ~y).sum() / (~y).sum()),
        "share_of_holds_fraud": float((held & y).sum() / max(held.sum(), 1)),
    }
