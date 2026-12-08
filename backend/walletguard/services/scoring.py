"""Score one transfer with both models and run the smart contract on the Random Forest risk.

Only the Random Forest drives the contract (as in the notebook); the Logistic Regression score is
returned for comparison.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from walletguard.core.contract import DEFAULT_CONTRACT, ContractConfig, Decision, decide
from walletguard.core.features import MainFeatures, build_main_features
from walletguard.core.registry import hash_account
from walletguard.services.chain_store import ChainStore


@dataclass(frozen=True)
class TransferInput:
    transfer_type: str
    amount: float
    hour: int
    receiver_id: str
    receiver_history: int


@dataclass(frozen=True)
class ScoreResult:
    features: MainFeatures
    risk_rf: float
    risk_lr: float
    receiver_hash: str
    in_registry: bool
    approved: Decision
    refined: Decision
    config: ContractConfig
    explanation: str


def model_risk(model: Any, features: MainFeatures) -> float:
    """Risk score = predict_proba(X)[:, 1], exactly as the notebook scores the test period."""
    return float(model.predict_proba(features.to_frame())[0, 1])


def score_transfer(
    transfer: TransferInput,
    rf_model: Any,
    lr_model: Any,
    chain: ChainStore,
    config: ContractConfig = DEFAULT_CONTRACT,
) -> ScoreResult:
    features = build_main_features(transfer.transfer_type, transfer.amount, transfer.hour, transfer.receiver_history)
    risk_rf = model_risk(rf_model, features)
    risk_lr = model_risk(lr_model, features)
    receiver_hash = hash_account(transfer.receiver_id)
    in_registry = chain.is_flagged(receiver_hash)
    approved = decide(risk_rf, in_registry, "approved", config)
    refined = decide(risk_rf, in_registry, "refined", config)
    return ScoreResult(
        features=features, risk_rf=risk_rf, risk_lr=risk_lr, receiver_hash=receiver_hash,
        in_registry=in_registry, approved=approved, refined=refined, config=config,
        explanation=explain(transfer, risk_rf, risk_lr, in_registry, approved, refined, config),
    )


def _rule_sentence(rule: str, decision: Decision, in_registry: bool, config: ContractConfig) -> str:
    rt, rm = f"{config.risk_threshold:g}", f"{config.registry_min_risk:g}"
    if decision.reason == "high_model_risk":
        return f"{rule} rule: HOLD, because the model risk is above {rt}."
    if decision.reason == "receiver_in_registry":
        if rule == "Refined":
            return f"{rule} rule: HOLD, because the receiver is in the registry and the risk is above {rm}."
        return f"{rule} rule: HOLD, because the receiver is in the registry."
    if in_registry:  # only the refined rule can release a registry hit
        return (f"{rule} rule: RELEASE. The receiver is in the registry, but the risk is not above {rm}, "
                "so the registry hit alone does not hold the payment.")
    return f"{rule} rule: RELEASE. The risk is not above {rt} and the receiver is not in the registry."


def explain(
    transfer: TransferInput,
    risk_rf: float,
    risk_lr: float,
    in_registry: bool,
    approved: Decision,
    refined: Decision,
    config: ContractConfig,
) -> str:
    """Plain-English account of the decision, built only from this request's computed numbers."""
    kind = "transfer" if transfer.transfer_type == "TRANSFER" else "cash-out"
    history = (
        "had no earlier incoming transfers" if transfer.receiver_history == 0
        else f"had {transfer.receiver_history:,} earlier incoming transfer"
             f"{'' if transfer.receiver_history == 1 else 's'}"
    )
    side = "above" if risk_rf > config.risk_threshold else "not above"
    return " ".join([
        f"The Random Forest gives this {kind} of {transfer.amount:,.2f} at hour {transfer.hour % 24}, "
        f"to a receiver that {history}, a risk score of {risk_rf:.4f}, which is {side} the "
        f"{config.risk_threshold:g} hold threshold.",
        f"The receiver's salted hash {'is' if in_registry else 'is not'} in the shared fraud registry.",
        _rule_sentence("Approved", approved, in_registry, config),
        _rule_sentence("Refined", refined, in_registry, config),
        f"For comparison, the Logistic Regression baseline scores it {risk_lr:.4f}; "
        "only the Random Forest score drives the contract.",
    ])
