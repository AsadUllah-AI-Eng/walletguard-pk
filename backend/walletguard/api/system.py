"""Health, overview and the read-only research artifacts."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter

from walletguard import __version__
from walletguard.api.deps import ServicesDep
from walletguard.api.schemas import HealthResponse
from walletguard.services.overview import build_overview

router = APIRouter(prefix="/api", tags=["system"])

# The replay compares its hour-by-hour sums with these exported totals.
REPLAY_SETUPS = ("approved", "refined")


def model_seed(model: Any) -> int | None:
    """The fitted model's own random_state, so the About page never hard-codes the seed."""
    if model is None:
        return None
    params = model.get_params()
    seed = next((value for key, value in params.items() if key.split("__")[-1] == "random_state"), None)
    return seed if isinstance(seed, int) else None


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
        "model_seeds": {
            "random_forest": model_seed(artifacts.rf_model),
            "logistic_regression": model_seed(artifacts.lr_model),
        },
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
        "setups": {key: sim["setups"][key] for key in REPLAY_SETUPS},
    }
