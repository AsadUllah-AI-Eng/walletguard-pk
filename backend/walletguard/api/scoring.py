"""Score one transfer and run both contract rules on it."""

from __future__ import annotations

from dataclasses import asdict
from typing import Any

from fastapi import APIRouter

from walletguard.api.deps import ServicesDep
from walletguard.api.schemas import ScoreRequest, ScoreResponse
from walletguard.services.scoring import TransferInput, score_transfer

router = APIRouter(prefix="/api", tags=["scoring"])


@router.post("/score", response_model=ScoreResponse)
def score(body: ScoreRequest, services: ServicesDep) -> dict[str, Any]:
    """Random Forest and Logistic Regression risk, registry lookup and the approved/refined decisions.

    Read-only: scoring never writes to the chain. Record a hold with POST /api/chain/hold-alert.
    """
    result = score_transfer(
        TransferInput(body.type, body.amount, body.hour, body.receiver_id, body.receiver_history),
        services.artifacts.rf_model, services.artifacts.lr_model, services.chain,
    )
    return {
        "features": asdict(result.features),
        "risk_rf": result.risk_rf,
        "risk_lr": result.risk_lr,
        "receiver_hash": result.receiver_hash,
        "in_registry": result.in_registry,
        "thresholds": asdict(result.config),
        "approved": {"decision": result.approved.action, "reason": result.approved.reason},
        "refined": {"decision": result.refined.action, "reason": result.refined.reason},
        "explanation": result.explanation,
    }
