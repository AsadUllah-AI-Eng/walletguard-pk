"""Where the app reads its artifacts and keeps its live chain. All paths can be overridden by env."""

from __future__ import annotations

import os
import sys
from dataclasses import dataclass
from pathlib import Path

APP_DIR_NAME = "WalletGuardPK"
# backend/walletguard/config.py -> repository root
REPO_ROOT = Path(__file__).resolve().parents[2]


def default_data_dir() -> Path:
    """Per-user folder for the live chain, outside the repo so the demo state survives updates."""
    if sys.platform == "win32":
        base = os.environ.get("APPDATA")
        return Path(base) / APP_DIR_NAME if base else Path.home() / "AppData" / "Roaming" / APP_DIR_NAME
    if sys.platform == "darwin":
        return Path.home() / "Library" / "Application Support" / APP_DIR_NAME
    xdg = os.environ.get("XDG_DATA_HOME")
    return (Path(xdg) if xdg else Path.home() / ".local" / "share") / APP_DIR_NAME


def _env_path(name: str, default: Path) -> Path:
    value = os.environ.get(name)
    return Path(value).expanduser() if value else default


@dataclass(frozen=True)
class Settings:
    artifacts_dir: Path
    data_dir: Path
    frontend_dist: Path

    @property
    def chain_path(self) -> Path:
        return self.data_dir / "chain.json"

    @property
    def snapshot_path(self) -> Path:
        return self.artifacts_dir / "chain_snapshot.json.gz"

    @classmethod
    def from_env(cls) -> Settings:
        return cls(
            artifacts_dir=_env_path("WALLETGUARD_ARTIFACTS_DIR", REPO_ROOT / "artifacts"),
            data_dir=_env_path("WALLETGUARD_DATA_DIR", default_data_dir()),
            frontend_dist=_env_path("WALLETGUARD_FRONTEND_DIST", REPO_ROOT / "frontend" / "dist"),
        )
