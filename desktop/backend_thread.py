"""Run the existing FastAPI app with uvicorn in a background thread on 127.0.0.1."""

from __future__ import annotations

import json
import logging
import socket
import threading
import time
import urllib.error
import urllib.request
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    import uvicorn

    from walletguard.config import Settings

log = logging.getLogger("walletguard.desktop.backend")

HOST = "127.0.0.1"  # never listen on other interfaces
HEALTH_POLL_INTERVAL_S = 0.25
HEALTH_REQUEST_TIMEOUT_S = 2.0
SHUTDOWN_TIMEOUT_S = 10.0

# The local server must never be reached through a system or corporate proxy.
_NO_PROXY_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))


class BackendStartupError(RuntimeError):
    pass


def bind_free_socket() -> socket.socket:
    """Bind port 0 and hand the socket to uvicorn, so no other process can take the port meanwhile."""
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.bind((HOST, 0))
    return sock


class BackendServer:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._socket = bind_free_socket()
        self.port: int = self._socket.getsockname()[1]
        self.url = f"http://{HOST}:{self.port}"
        self._server: uvicorn.Server | None = None
        self._stop_requested = threading.Event()
        self.error: str | None = None
        # Daemon: if a shutdown ever hangs, closing the window must still end the process.
        self._thread = threading.Thread(target=self._run, name="backend", daemon=True)

    def start(self) -> None:
        self._thread.start()

    def is_alive(self) -> bool:
        return self._thread.is_alive()

    def _run(self) -> None:
        try:
            self._serve()
        except BaseException as exc:  # SystemExit too: uvicorn exits that way when start-up fails
            self.error = str(exc) or type(exc).__name__
            log.exception("Backend stopped with an error")

    def _serve(self) -> None:
        # Imported here, off the GUI thread: pandas, scikit-learn and the models take seconds to
        # load, and the window should show its loading screen meanwhile.
        import uvicorn

        from walletguard.app import create_app

        started = time.perf_counter()
        app = create_app(self._settings)
        app.state.services.warm_up()
        log.info("Models and artifacts loaded in %.1f s", time.perf_counter() - started)
        if self._stop_requested.is_set():
            return
        config = uvicorn.Config(
            app,
            log_config=None,  # keep our file logging; uvicorn's default writes to the (absent) console
            log_level="info",
            access_log=False,
            # Explicit choices, so the frozen build needs no auto-detected optional modules.
            loop="asyncio",
            http="h11",
            ws="none",
            lifespan="on",
        )
        self._server = uvicorn.Server(config)
        if self._stop_requested.is_set():  # the window closed while the server was being built
            return
        log.info("Serving on %s", self.url)
        self._server.run(sockets=[self._socket])

    def wait_until_healthy(self, timeout_s: float) -> dict[str, Any]:
        """Poll /api/health until it answers. Raises BackendStartupError on timeout or crash."""
        deadline = time.monotonic() + timeout_s
        while time.monotonic() < deadline:
            if not self.is_alive():
                raise BackendStartupError(self.error or "The backend stopped during start-up.")
            health = self._fetch_health()
            if health is not None:
                return health
            time.sleep(HEALTH_POLL_INTERVAL_S)
        raise BackendStartupError(f"The backend did not answer {self.url}/api/health within {timeout_s:.0f} s.")

    def _fetch_health(self) -> dict[str, Any] | None:
        try:
            with _NO_PROXY_OPENER.open(f"{self.url}/api/health", timeout=HEALTH_REQUEST_TIMEOUT_S) as response:
                return dict(json.load(response))
        except (urllib.error.URLError, OSError, ValueError):
            return None

    def stop(self) -> None:
        self._stop_requested.set()
        if self._server is not None:
            self._server.should_exit = True
        self._thread.join(SHUTDOWN_TIMEOUT_S)
        if self._thread.is_alive():
            log.warning("Backend did not stop within %.0f s; exiting anyway", SHUTDOWN_TIMEOUT_S)
        else:
            log.info("Backend stopped")
        self._socket.close()
