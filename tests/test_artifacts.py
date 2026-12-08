"""Check the exported artifacts against the expected results in CLAUDE.md section 4.

These values are what notebook v5 produces with scikit-learn 1.9.1. A failure here means the port
or the environment has drifted from the research results: fix the cause, never the expected value.
Ratios are compared to 4 decimal places; counts exactly.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import pytest

ARTIFACTS = Path(__file__).resolve().parent.parent / "artifacts"
REQUIRED = ["metrics.json", "simulation.json", "test_scores.parquet", "rf_model.joblib", "lr_model.joblib"]
MAX_MODEL_BYTES = 50 * 1024 * 1024

_missing = [name for name in REQUIRED if not (ARTIFACTS / name).exists()]
if _missing:
    pytest.skip(
        f"artifacts/ is missing {', '.join(_missing)}. "
        "Run `python ml/train_export.py` and `python ml/simulate.py` first.",
        allow_module_level=True,
    )


def _load(name: str) -> dict[str, Any]:
    return json.loads((ARTIFACTS / name).read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def metrics() -> dict[str, Any]:
    return _load("metrics.json")


@pytest.fixture(scope="module")
def simulation() -> dict[str, Any]:
    return _load("simulation.json")


def test_test_period_size(metrics: dict[str, Any], simulation: dict[str, Any]) -> None:
    test = metrics["data_profile"]["test"]
    assert test["rows"] == 818_501
    assert test["fraud"] == 4_557
    assert simulation["test_rows"] == 818_501
    assert simulation["test_fraud"] == 4_557


@pytest.mark.parametrize(
    ("field", "expected"),
    [("precision", 0.5154), ("recall", 0.4567), ("f1", 0.4842), ("roc_auc", 0.8920), ("pr_auc", 0.4529)],
)
def test_random_forest_at_0_8(metrics: dict[str, Any], field: str, expected: float) -> None:
    assert round(metrics["models"]["random_forest"]["0.8"][field], 4) == expected


def test_random_forest_genuine_held(metrics: dict[str, Any], simulation: dict[str, Any]) -> None:
    assert metrics["models"]["random_forest"]["0.8"]["genuine_held"] == 1_957
    # The contract's model-only hold (risk > 0.8) must agree with the metric (risk >= 0.8).
    assert simulation["setups"]["model_only"]["genuine_held"] == 1_957


@pytest.mark.parametrize(("field", "expected"), [("precision", 0.0930), ("f1", 0.1536)])
def test_logistic_regression_at_0_8(metrics: dict[str, Any], field: str, expected: float) -> None:
    assert round(metrics["models"]["logistic_regression"]["0.8"][field], 4) == expected


def test_logistic_regression_genuine_held(metrics: dict[str, Any]) -> None:
    assert metrics["models"]["logistic_regression"]["0.8"]["genuine_held"] == 19_649


@pytest.mark.parametrize(
    ("setup", "held", "caught", "genuine"),
    [("approved", 10_984, 2_098, 8_886), ("refined", 4_051, 2_084, 1_967)],
)
def test_smart_contract_rules(
    simulation: dict[str, Any], setup: str, held: int, caught: int, genuine: int
) -> None:
    result = simulation["setups"][setup]
    assert (result["transfers_held"], result["fraud_caught"], result["genuine_held"]) == (held, caught, genuine)


def test_registry_after_simulation(simulation: dict[str, Any]) -> None:
    registry = simulation["registry"]
    assert registry["final_blocks"] == 429
    assert registry["final_flagged_accounts"] == 8_154
    assert registry["chain_valid"] is True
    assert registry["replay_matches"] is True


def test_tamper_is_detected(simulation: dict[str, Any]) -> None:
    tamper = simulation["tamper_test"]
    assert tamper["before"]["valid"] is True
    assert tamper["after_tampering"]["valid"] is False
    assert tamper["after_restoring"]["valid"] is True


@pytest.fixture(scope="module")
def scores() -> pd.DataFrame:
    return pd.read_parquet(ARTIFACTS / "test_scores.parquet")


def _setup_totals(held: np.ndarray, y: np.ndarray) -> tuple[int, int, int]:
    return int(held.sum()), int((held & y).sum()), int((held & ~y).sum())


def test_test_scores_columns_and_dtypes(scores: pd.DataFrame) -> None:
    assert list(scores.columns) == [
        "step", "type", "amount", "receiver_in_registry", "is_fraud", "risk_rf", "risk_lr"
    ]
    assert str(scores["step"].dtype) == "int16"
    assert str(scores["is_fraud"].dtype) == "int8"
    assert str(scores["receiver_in_registry"].dtype) == "bool"
    assert str(scores["risk_rf"].dtype) == "float32"
    # No receiver identity of any kind leaves the pipeline in this table.
    assert not any("hash" in c or "name" in c.lower() for c in scores.columns)


def test_set_ups_recomputed_from_test_scores_alone(
    scores: pd.DataFrame, simulation: dict[str, Any]
) -> None:
    """The four set-ups rebuilt from the parquet alone must match section 4 and simulation.json."""
    assert (len(scores), int(scores["is_fraud"].sum())) == (818_501, 4_557)
    risk = scores["risk_rf"].to_numpy()
    in_registry = scores["receiver_in_registry"].to_numpy()
    y = scores["is_fraud"].to_numpy().astype(bool)
    held_model = risk > 0.8
    masks = {
        "model_only": held_model,
        "registry_only": in_registry,
        "approved": held_model | in_registry,
        "refined": held_model | (in_registry & (risk > 0.5)),
    }
    totals = {key: _setup_totals(held, y) for key, held in masks.items()}

    assert totals["model_only"][2] == 1_957
    assert totals["approved"] == (10_984, 2_098, 8_886)
    assert totals["refined"] == (4_051, 2_084, 1_967)
    for key, (held, caught, genuine) in totals.items():
        s = simulation["setups"][key]
        assert (held, caught, genuine) == (s["transfers_held"], s["fraud_caught"], s["genuine_held"]), key


def test_model_metrics_recomputed_from_test_scores(scores: pd.DataFrame) -> None:
    """Stored scores keep the notebook's >= 0.8 decisions, so section 4's model rows are reproducible."""
    y = scores["is_fraud"].to_numpy().astype(bool)
    rf = scores["risk_rf"].to_numpy() >= 0.8
    lr = scores["risk_lr"].to_numpy() >= 0.8
    assert int((rf & ~y).sum()) == 1_957
    assert round(int((rf & y).sum()) / int(rf.sum()), 4) == 0.5154
    assert int((lr & ~y).sum()) == 19_649
    assert round(int((lr & y).sum()) / int(lr.sum()), 4) == 0.0930


@pytest.mark.parametrize("name", ["rf_model.joblib", "lr_model.joblib"])
def test_model_file_under_50_mb(name: str) -> None:
    size = (ARTIFACTS / name).stat().st_size
    assert size < MAX_MODEL_BYTES, f"{name} is {size / 1_048_576:.1f} MB"
