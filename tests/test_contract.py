"""core/contract.py: both rules, strict thresholds, model risk checked first, configurable."""

from __future__ import annotations

import pytest

from walletguard.core.contract import ContractConfig, Decision, decide


@pytest.mark.parametrize(
    ("risk", "flagged", "approved", "refined"),
    [
        (0.95, False, ("HOLD", "high_model_risk"), ("HOLD", "high_model_risk")),
        # Model risk is checked first, even when the receiver is also in the registry.
        (0.95, True, ("HOLD", "high_model_risk"), ("HOLD", "high_model_risk")),
        (0.80, False, ("RELEASE", "passed_checks"), ("RELEASE", "passed_checks")),  # strict >
        (0.60, True, ("HOLD", "receiver_in_registry"), ("HOLD", "receiver_in_registry")),
        (0.50, True, ("HOLD", "receiver_in_registry"), ("RELEASE", "passed_checks")),  # strict >
        (0.10, True, ("HOLD", "receiver_in_registry"), ("RELEASE", "passed_checks")),
        (0.10, False, ("RELEASE", "passed_checks"), ("RELEASE", "passed_checks")),
        (0.80, True, ("HOLD", "receiver_in_registry"), ("HOLD", "receiver_in_registry")),
    ],
)
def test_default_rules(
    risk: float, flagged: bool, approved: tuple[str, str], refined: tuple[str, str]
) -> None:
    assert decide(risk, flagged, "approved") == Decision(*approved)  # type: ignore[arg-type]
    assert decide(risk, flagged, "refined") == Decision(*refined)  # type: ignore[arg-type]


def test_configurable_thresholds() -> None:
    strict = ContractConfig(risk_threshold=0.6, registry_min_risk=0.3)
    assert decide(0.7, False, "approved", strict) == Decision("HOLD", "high_model_risk")
    assert decide(0.4, True, "refined", strict) == Decision("HOLD", "receiver_in_registry")
    assert decide(0.3, True, "refined", strict) == Decision("RELEASE", "passed_checks")


@pytest.mark.parametrize("bad", [-0.1, 1.1])
def test_thresholds_must_be_probabilities(bad: float) -> None:
    with pytest.raises(ValueError):
        ContractConfig(risk_threshold=bad)
