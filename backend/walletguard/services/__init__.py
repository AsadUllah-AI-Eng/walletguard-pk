"""Application services, built once at start-up and shared by every request."""

from __future__ import annotations

from dataclasses import dataclass

from walletguard.config import Settings
from walletguard.services.artifacts import Artifacts
from walletguard.services.chain_store import ChainStore
from walletguard.services.rules_lab import RulesLab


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
