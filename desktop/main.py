"""WalletGuard PK desktop app: the FastAPI backend and the React frontend in one native window.

Start-up: take the single-instance lock, open a window with a built-in loading screen, load the
models and start uvicorn on 127.0.0.1 in a background thread, then point the window at it once
/api/health answers. Closing the window stops the server.

Run from source:  python desktop/main.py   (after `npm run build` in frontend/)
"""

from __future__ import annotations

import time

STARTED = time.perf_counter()  # before the heavy imports, so the logged start-up time is honest

import logging  # noqa: E402
import multiprocessing  # noqa: E402
import os  # noqa: E402
import sys  # noqa: E402
import threading  # noqa: E402
import webbrowser  # noqa: E402
from logging.handlers import RotatingFileHandler  # noqa: E402
from pathlib import Path  # noqa: E402
from types import TracebackType  # noqa: E402

import webview  # noqa: E402

from backend_thread import BackendServer, BackendStartupError  # noqa: E402
from walletguard.config import Settings  # noqa: E402  (light: no pandas or scikit-learn behind it)
from win32_ui import (  # noqa: E402
    SingleInstanceLock,
    ask_yes_no,
    focus_window,
    show_error,
    show_info,
    work_area_size,
)

APP_TITLE = "WalletGuard PK"
WINDOW_SIZE = (1400, 880)
MIN_WINDOW_SIZE = (1100, 720)
BACKGROUND = "#0B1220"  # the dark theme's background, so nothing flashes white while loading
HEALTH_TIMEOUT_S = 120.0  # model loading takes seconds; a slow disk or antivirus scan can add more
MUTEX_NAME = "Local\\WalletGuardPK.SingleInstance"
WEBVIEW2_DOWNLOAD_URL = "https://developer.microsoft.com/microsoft-edge/webview2/"

LOG_MAX_BYTES = 1_000_000
LOG_BACKUPS = 3

log = logging.getLogger("walletguard.desktop")


def resource_root() -> Path:
    """Where artifacts/, frontend/dist/ and desktop/assets/ live: the PyInstaller bundle or the repo."""
    bundle = getattr(sys, "_MEIPASS", None)
    return Path(bundle) if bundle else Path(__file__).resolve().parent.parent


def point_backend_at_resources(root: Path) -> None:
    """The backend finds its files through these variables; values set by the user still win."""
    os.environ.setdefault("WALLETGUARD_ARTIFACTS_DIR", str(root / "artifacts"))
    os.environ.setdefault("WALLETGUARD_FRONTEND_DIST", str(root / "frontend" / "dist"))


class _LogStream:
    """Stands in for the missing stdout/stderr of a windowed app, so stray prints reach the log."""

    def __init__(self, level: int) -> None:
        self._logger = logging.getLogger("walletguard.desktop.stdio")
        self._level = level

    def write(self, text: str) -> int:
        if text.strip():
            self._logger.log(self._level, text.rstrip())
        return len(text)

    def flush(self) -> None:
        pass

    def isatty(self) -> bool:
        return False


def configure_logging(log_dir: Path) -> Path:
    log_dir.mkdir(parents=True, exist_ok=True)
    log_path = log_dir / "app.log"
    handler = RotatingFileHandler(log_path, maxBytes=LOG_MAX_BYTES, backupCount=LOG_BACKUPS, encoding="utf-8")
    handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)-7s [%(threadName)s] %(name)s: %(message)s"))
    root = logging.getLogger()
    root.handlers[:] = [handler]
    if not getattr(sys, "frozen", False) and sys.stderr is not None and sys.stderr.isatty():
        root.addHandler(logging.StreamHandler())  # running from source in a terminal
    root.setLevel(logging.INFO)
    logging.captureWarnings(True)
    if sys.stdout is None:
        sys.stdout = _LogStream(logging.INFO)  # type: ignore[assignment]
    if sys.stderr is None:
        sys.stderr = _LogStream(logging.ERROR)  # type: ignore[assignment]
    sys.excepthook = _log_uncaught
    threading.excepthook = lambda args: _log_uncaught(args.exc_type, args.exc_value, args.exc_traceback)
    return log_path


def _log_uncaught(
    exc_type: type[BaseException], exc: BaseException | None, tb: TracebackType | None,
) -> None:
    log.critical("Uncaught exception", exc_info=(exc_type, exc, tb))


def webview2_available() -> bool:
    """pywebview silently falls back to Internet Explorer (MSHTML) without WebView2; the app needs Edge."""
    if sys.platform != "win32":
        return True
    from webview.platforms import winforms  # the same import webview.start() does; it picks the renderer

    return bool(winforms.renderer == "edgechromium")


def report_missing_webview2() -> None:
    log.error("Microsoft Edge WebView2 Runtime not found")
    message = (
        "WalletGuard PK needs the Microsoft Edge WebView2 Runtime, which is not installed on this PC.\n\n"
        "Open the download page now? Install the 'Evergreen' runtime, then start WalletGuard PK again."
    )
    if ask_yes_no(APP_TITLE, message):
        webbrowser.open(WEBVIEW2_DOWNLOAD_URL)


def starts_maximized() -> bool:
    """Open maximized when the preferred size does not fit, e.g. on a 1366 x 768 laptop screen."""
    area = work_area_size()
    return area is not None and (WINDOW_SIZE[0] > area[0] or WINDOW_SIZE[1] > area[1])


def show_app_when_ready(window: webview.Window, backend: BackendServer, log_path: Path) -> None:
    """Runs on pywebview's worker thread once the window (with its loading screen) is up."""
    log.info("Window shown after %.1f s", time.perf_counter() - STARTED)
    try:
        health = backend.wait_until_healthy(HEALTH_TIMEOUT_S)
    except BackendStartupError as exc:
        log.error("Start-up failed: %s", exc)
        show_error(APP_TITLE, f"WalletGuard PK could not start.\n\n{exc}\n\nDetails are in the log:\n{log_path}")
        window.destroy()
        return
    log.info(
        "Backend healthy after %.1f s (status=%s, chain blocks=%s)",
        time.perf_counter() - STARTED, health.get("status"), health.get("chain_blocks"),
    )
    window.events.loaded += lambda: log.info("Page loaded after %.1f s", time.perf_counter() - STARTED)
    window.load_url(backend.url)


def run() -> int:
    root = resource_root()
    point_backend_at_resources(root)
    settings = Settings.from_env()
    log_path = configure_logging(settings.data_dir / "logs")
    log.info("WalletGuard PK starting (frozen=%s, resources=%s)", getattr(sys, "frozen", False), root)
    log.info("Live chain: %s", settings.chain_path)

    lock = SingleInstanceLock(MUTEX_NAME)
    if not lock.acquire():
        log.info("Another instance is running; focusing it")
        if not focus_window(APP_TITLE):
            show_info(APP_TITLE, "WalletGuard PK is already running.")
        return 0

    try:
        if not webview2_available():
            report_missing_webview2()
            return 1
        backend = BackendServer(settings)
        backend.start()
        window = webview.create_window(
            APP_TITLE,
            html=(root / "desktop" / "assets" / "loading.html").read_text(encoding="utf-8"),
            width=WINDOW_SIZE[0],
            height=WINDOW_SIZE[1],
            min_size=MIN_WINDOW_SIZE,
            maximized=starts_maximized(),
            background_color=BACKGROUND,
            text_select=True,  # account hashes and block hashes are meant to be copied
        )
        webview.start(
            show_app_when_ready,
            (window, backend, log_path),
            icon=str(root / "desktop" / "assets" / "walletguard.ico"),
            private_mode=True,
            # WebView2's profile goes next to the live chain, not into the (possibly read-only) app folder.
            storage_path=str(settings.data_dir / "webview"),
        )
        log.info("Window closed; shutting down")
        backend.stop()
        return 0
    finally:
        lock.release()
        logging.shutdown()


def main() -> int:
    try:
        return run()
    except Exception as exc:
        # A windowed app has no console: without this dialog an unexpected error would look like
        # the app silently refusing to open.
        log.exception("Unexpected error")
        show_error(APP_TITLE, f"WalletGuard PK stopped because of an unexpected error:\n\n{exc}")
        return 1


if __name__ == "__main__":
    multiprocessing.freeze_support()  # a frozen app must not re-run itself if a library spawns a process
    exit_code = main()
    # By now the server has stopped, every chain block was written when it was made, and the log
    # is flushed. Normal interpreter shutdown would then spend 10+ s tearing down pythonnet's .NET
    # runtime with the window already gone, so the process looks hung; skip it.
    os._exit(exit_code)
