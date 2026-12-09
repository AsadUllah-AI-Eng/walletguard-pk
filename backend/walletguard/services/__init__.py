"""Application services, built once at start-up and shared by every request."""

from __future__ import annotations

from dataclasses import dataclass

from walletguard.config import Settings
from walletguard.core.contract import DEFAULT_CONTRACT
from walletguard.core.features import build_main_features
from walletguard.services.artifacts import Artifacts
from walletguard.services.chain_store import ChainStore
from walletguard.services.rules_lab import RulesLab
from walletguard.services.scoring import model_risk


@dataclass(frozen=True)
class Services:
    settings: Settings
    artifacts: Artifacts
    chain: ChainStore
    rules_lab: RulesLab

    @classmethod
    def build(cls, settings: Settings, artifacts: Artifacts | None = None) -> Services:
        """`artifacts` can be passed in so tests load the 20 MB model once, not per app."""
        loaded = artifacts if artifacts is not None else Artifacts.load(settings.artifacts_dir)
        return cls(
            settings=settings,
            artifacts=loaded,
            chain=ChainStore(settings.chain_path, settings.snapshot_path),
            rules_lab=RulesLab(loaded.test_scores),
        )

    def warm_up(self) -> None:
        """Do the slow first-time work at start-up instead of on the user's first click.

        The first predict_proba of each model and the first rules-lab scan (~820k rows) are several
        times slower than later calls. The scores computed here are thrown away; the rules-lab
        result at the research thresholds stays in its cache, which is what the Lab opens with.
        """
        features = build_main_features("TRANSFER", 1.0, 0, 0)
        model_risk(self.artifacts.rf_model, features)
        model_risk(self.artifacts.lr_model, features)
        self.rules_lab.run(DEFAULT_CONTRACT)
