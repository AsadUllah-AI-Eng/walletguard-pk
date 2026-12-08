"""Rules lab: re-apply the hold rule to the whole test period with chosen thresholds."""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Query

from walletguard.api.deps import ServicesDep
from walletguard.api.schemas import RulesLabResponse
from walletguard.core.contract import ContractConfig
from walletguard.core.registry import REGISTRY_MIN_RISK, RISK_THRESHOLD

router = APIRouter(prefix="/api/rules", tags=["rules"])

NOTE = (
    "Computed from test_scores.parquet: every test-period transfer's Random Forest risk and whether "
    "its receiver was in the registry at the start of its hour (notebook simulation, approved rule). "
    "Changing thresholds re-applies the hold rule; it does not re-run the registry's growth."
)


@router.get("/lab", response_model=RulesLabResponse)
def rules_lab(
    services: ServicesDep,
    risk_threshold: Annotated[float, Query(ge=0.0, le=1.0)] = RISK_THRESHOLD,
    registry_min_risk: Annotated[float, Query(ge=0.0, le=1.0)] = REGISTRY_MIN_RISK,
) -> dict[str, Any]:
    result = services.rules_lab.run(ContractConfig(risk_threshold, registry_min_risk))
    return {**result, "note": NOTE}
