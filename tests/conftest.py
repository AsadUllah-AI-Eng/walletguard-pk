"""Shared fixtures: the artifacts load once per session; every API test gets its own data folder."""

from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from walletguard.app import create_app
from walletguard.config import Settings
from walletguard.services.artifacts import Artifacts, ArtifactsMissingError

ARTIFACTS = Path(__file__).resolve().parent.parent / "artifacts"
SNAPSHOT = ARTIFACTS / "chain_snapshot.json.gz"


@pytest.fixture(scope="session")
def artifacts() -> Artifacts:
    try:
        return Artifacts.load(ARTIFACTS)
    except ArtifactsMissingError as exc:
        pytest.skip(str(exc))


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    if not SNAPSHOT.exists():
        pytest.skip(f"{SNAPSHOT} is missing. Run `python ml/simulate.py` first.")
    # No frontend build here, so the SPA fallback stays off unless a test turns it on.
    return Settings(artifacts_dir=ARTIFACTS, data_dir=tmp_path / "data", frontend_dist=tmp_path / "no-dist")


@pytest.fixture
def client(settings: Settings, artifacts: Artifacts) -> Iterator[TestClient]:
    with TestClient(create_app(settings, artifacts)) as test_client:
        yield test_client
