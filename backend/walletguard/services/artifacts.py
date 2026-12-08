"""Load every exported artifact once at start-up. Nothing here is computed or invented."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd

Json = dict[str, Any]

JSON_ARTIFACTS = ("metrics.json", "curves.json", "feature_tiers.json", "simulation.json", "versions.json")
MODEL_ARTIFACTS = ("rf_model.joblib", "lr_model.joblib")
SCORES_ARTIFACT = "test_scores.parquet"


class ArtifactsMissingError(RuntimeError):
    pass


def load_forest_for_scoring(path: Path) -> Any:
    """Load the Random Forest and make its predictions bit-for-bit repeatable.

    Training used n_jobs=-1 (CLAUDE.md section 1, unchanged). With several threads, predict_proba
    adds the trees' probabilities in whatever order the threads finish, so the same transfer can
    score differently in the last bit. n_jobs=1 adds them in a fixed order. This only affects
    prediction; the fitted trees are untouched.
    """
    forest = joblib.load(path)
    forest.set_params(n_jobs=1)
    return forest


@dataclass(frozen=True)
class ScoreTable:
    """The columns the rules lab needs, as numpy arrays (test period, notebook row order)."""

    risk_rf: np.ndarray
    in_registry: np.ndarray
    is_fraud: np.ndarray  # bool
    amount: np.ndarray

    @classmethod
    def from_parquet(cls, path: Path) -> ScoreTable:
        frame = pd.read_parquet(path, columns=["risk_rf", "receiver_in_registry", "is_fraud", "amount"])
        return cls(
            # Kept at the stored float32: simulate.py checked that it gives the same 0.5 / 0.8
            # decisions as the full-precision scores.
            risk_rf=frame["risk_rf"].to_numpy(),
            in_registry=frame["receiver_in_registry"].to_numpy().astype(bool),
            is_fraud=frame["is_fraud"].to_numpy().astype(bool),
            amount=frame["amount"].to_numpy(),
        )


@dataclass(frozen=True)
class Artifacts:
    rf_model: Any
    lr_model: Any
    metrics: Json
    curves: Json
    feature_tiers: Json
    simulation: Json
    versions: Json
    test_scores: ScoreTable

    @classmethod
    def load(cls, artifacts_dir: Path) -> Artifacts:
        required = (*JSON_ARTIFACTS, *MODEL_ARTIFACTS, SCORES_ARTIFACT)
        missing = [name for name in required if not (artifacts_dir / name).exists()]
        if missing:
            raise ArtifactsMissingError(
                f"{artifacts_dir} is missing {', '.join(missing)}. "
                "Run `python ml/train_export.py` and `python ml/simulate.py` first."
            )
        docs = {name: json.loads((artifacts_dir / name).read_text(encoding="utf-8")) for name in JSON_ARTIFACTS}
        return cls(
            rf_model=load_forest_for_scoring(artifacts_dir / "rf_model.joblib"),
            lr_model=joblib.load(artifacts_dir / "lr_model.joblib"),
            metrics=docs["metrics.json"],
            curves=docs["curves.json"],
            feature_tiers=docs["feature_tiers.json"],
            simulation=docs["simulation.json"],
            versions=docs["versions.json"],
            test_scores=ScoreTable.from_parquet(artifacts_dir / SCORES_ARTIFACT),
        )
