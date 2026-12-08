"""Health, overview and the read-only research artifacts."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter

from walletguard import __version__
from walletguard.api.deps import ServicesDep
from walletguard.api.schemas import HealthResponse
from walletguard.services.overview import build_overview

router = APIRouter(prefix="/api", tags=["system"])


@router.get("/health", response_model=HealthResponse)
def health(services: ServicesDep) -> dict[str, Any]:
    chain = services.chain.summary()
    artifacts = services.artifacts
    model_loaded = artifacts.rf_model is not None and artifacts.lr_model is not None
    return {
        "status": "ok" if model_loaded and chain["valid"] else "degraded",
        "app_version": __version__,
        "model_loaded": model_loaded,
        "chain_valid": chain["valid"],
        "chain_blocks": chain["blocks"],
        "flagged_accounts": chain["flagged_accounts"],
        "versions": artifacts.versions,
    }


@router.get("/overview")
def overview(services: ServicesDep) -> dict[str, Any]:
    """Headline KPIs from metrics.json and simulation.json, plus the live chain's state."""
    return build_overview(services.artifacts, services.chain.summary())


@router.get("/metrics")
def metrics(services: ServicesDep) -> dict[str, Any]:
    return services.artifacts.metrics


@router.get("/curves")
def curves(services: ServicesDep) -> dict[str, Any]:
    return services.artifacts.curves


@router.get("/feature-tiers")
def feature_tiers(services: ServicesDep) -> dict[str, Any]:
    return services.artifacts.feature_tiers


@router.get("/replay")
def replay(services: ServicesDep) -> dict[str, Any]:
    """The notebook's hour-by-hour simulation: holds per rule and chain growth per test hour."""
    sim = services.artifacts.simulation
    return {
        "risk_threshold": sim["risk_threshold"],
        "registry_min_risk": sim["registry_min_risk"],
        "hours": len(sim["hourly"]),
        "hourly": sim["hourly"],
        "registry": sim["registry"],
    }
