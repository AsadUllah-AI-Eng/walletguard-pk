"""FastAPI application factory."""

from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse

from walletguard import __version__
from walletguard.api import chain, rules, scoring, system
from walletguard.config import Settings
from walletguard.services import Services
from walletguard.services.artifacts import Artifacts
from walletguard.services.chain_store import (
    AccountAlreadyFlaggedError,
    AccountNotFlaggedError,
    BlockNotFoundError,
    ChainError,
    ChainInvalidError,
    TamperTargetError,
)

# Only the Vite dev server needs cross-origin access; the built frontend is served same-origin.
DEV_ORIGINS = ["http://localhost:5173"]

_CHAIN_ERROR_STATUS: dict[type[ChainError], int] = {
    AccountNotFlaggedError: 404,
    BlockNotFoundError: 404,
    AccountAlreadyFlaggedError: 409,
    ChainInvalidError: 409,
    TamperTargetError: 422,
}


async def chain_error_handler(_: Request, exc: Exception) -> JSONResponse:
    status = next((code for kind, code in _CHAIN_ERROR_STATUS.items() if isinstance(exc, kind)), 400)
    return JSONResponse(status_code=status, content={"detail": str(exc)})


def mount_frontend(app: FastAPI, dist: Path) -> None:
    """Serve the built React app at "/" with SPA fallback. Registered last so API routes win."""
    index = dist / "index.html"
    if not index.is_file():
        return
    root = dist.resolve()

    @app.get("/{full_path:path}", include_in_schema=False)
    def frontend(full_path: str) -> FileResponse:
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not Found")
        candidate = (root / full_path).resolve()
        # is_relative_to blocks "../" escapes out of dist/.
        if full_path and candidate.is_file() and candidate.is_relative_to(root):
            return FileResponse(candidate)
        return FileResponse(index)


def create_app(settings: Settings | None = None, artifacts: Artifacts | None = None) -> FastAPI:
    settings = settings or Settings.from_env()
    app = FastAPI(
        title="WalletGuard PK API",
        version=__version__,
        description=(
            "Random Forest fraud scoring, smart-contract payment holds and a shared, hash-chained "
            "fraud registry for mobile-wallet transfers (MGT16503, notebook v5). Every number comes "
            "from the trained models or the exported artifacts."
        ),
        docs_url="/api/docs",
        redoc_url=None,
        openapi_url="/api/openapi.json",
    )
    app.state.services = Services.build(settings, artifacts)
    app.add_middleware(
        CORSMiddleware, allow_origins=DEV_ORIGINS, allow_methods=["GET", "POST"], allow_headers=["*"],
    )
    app.add_exception_handler(ChainError, chain_error_handler)
    for module in (system, scoring, chain, rules):
        app.include_router(module.router)
    mount_frontend(app, settings.frontend_dist)
    return app
