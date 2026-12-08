"""What-if totals for the four contract set-ups over the full test period (test_scores.parquet).

Each transfer's registry status is the one recorded in the notebook's approved-rule simulation
(registry state at the start of its hour). Changing the thresholds here re-applies the hold rule
to those transfers; it does not re-run the hour-by-hour registry growth.
"""

from __future__ import annotations

from functools import lru_cache
from typing import Any

from walletguard.core.contract import ContractConfig
from walletguard.core.outcomes import SETUP_KEYS, held_masks, setup_labels, summarise
from walletguard.services.artifacts import ScoreTable


class RulesLab:
    def __init__(self, scores: ScoreTable) -> None:
        self._scores = scores
        # Each call scans ~820k rows; the UI's sliders revisit the same settings often.
        self._cached = lru_cache(maxsize=256)(self._compute)

    def run(self, config: ContractConfig) -> dict[str, Any]:
        return self._cached(config.risk_threshold, config.registry_min_risk)

    def _compute(self, risk_threshold: float, registry_min_risk: float) -> dict[str, Any]:
        s = self._scores
        masks = held_masks(s.risk_rf, s.in_registry, risk_threshold, registry_min_risk)
        labels = setup_labels(risk_threshold, registry_min_risk)
        return {
            "risk_threshold": risk_threshold,
            "registry_min_risk": registry_min_risk,
            "test_rows": int(len(s.risk_rf)),
            "test_fraud": int(s.is_fraud.sum()),
            "setups": {key: {"label": labels[key], **summarise(masks[key], s.is_fraud, s.amount)}
                       for key in SETUP_KEYS},
        }
