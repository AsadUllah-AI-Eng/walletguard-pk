"""Smart-contract hold decision with configurable thresholds.

A thin wrapper: the rule itself lives in walletguard.core.registry.smart_contract_decision (the
notebook port shared with ml/), so there is only one implementation of strict `>` and of the
"model risk is checked first" order.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

from walletguard.core.registry import REGISTRY_MIN_RISK, RISK_THRESHOLD, smart_contract_decision

Action = Literal["HOLD", "RELEASE"]
Reason = Literal["high_model_risk", "receiver_in_registry", "passed_checks"]
RuleName = Literal["approved", "refined"]


@dataclass(frozen=True)
class ContractConfig:
    risk_threshold: float = RISK_THRESHOLD
    registry_min_risk: float = REGISTRY_MIN_RISK

    def __post_init__(self) -> None:
        for name in ("risk_threshold", "registry_min_risk"):
            value = getattr(self, name)
            if not 0.0 <= value <= 1.0:
                raise ValueError(f"{name} must be between 0 and 1, got {value}")


DEFAULT_CONTRACT = ContractConfig()


@dataclass(frozen=True)
class Decision:
    action: Action
    reason: Reason


def decide(
    risk: float, receiver_flagged: bool, rule: RuleName, config: ContractConfig = DEFAULT_CONTRACT
) -> Decision:
    action, reason = smart_contract_decision(
        risk, receiver_flagged, refined=(rule == "refined"),
        risk_threshold=config.risk_threshold, registry_min_risk=config.registry_min_risk,
    )
    return Decision(action, reason)  # type: ignore[arg-type]  # values come from the fixed rule
