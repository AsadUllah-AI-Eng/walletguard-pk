"""`python -m walletguard`: serve the API (and the built frontend, if any) on 127.0.0.1."""

from __future__ import annotations

import os
import socket
import sys

import uvicorn

from walletguard.app import create_app
from walletguard.config import Settings
from walletguard.services.artifacts import ArtifactsMissingError

HOST = "127.0.0.1"  # local demo app: never listen on other interfaces


def pick_port() -> int:
    """WALLETGUARD_PORT if set, otherwise a port the OS reports as free."""
    configured = os.environ.get("WALLETGUARD_PORT")
    if configured:
        return int(configured)
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind((HOST, 0))
        return int(sock.getsockname()[1])


def main() -> None:
    settings = Settings.from_env()
    try:
        app = create_app(settings)
    except ArtifactsMissingError as exc:
        sys.exit(str(exc))
    app.state.services.warm_up()
    port = pick_port()
    url = f"http://{HOST}:{port}"
    print(f"WalletGuard PK API: {url}  (docs: {url}/api/docs)", flush=True)
    print(f"Live chain: {settings.chain_path}", flush=True)
    uvicorn.run(app, host=HOST, port=port, log_level="info")


if __name__ == "__main__":
    main()
