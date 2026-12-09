# desktop/

WalletGuard PK as a Windows desktop app: a pywebview (WebView2) window around the FastAPI backend
and the built React frontend, packaged with PyInstaller. Build output (`build/`, `dist/`) is
git-ignored. To build, run `scripts\build_windows.ps1` (see the main README).

| File | Purpose |
| --- | --- |
| `main.py` | Entry point: single-instance lock, loading screen, window, logging, shutdown |
| `backend_thread.py` | Runs uvicorn in a background thread on `127.0.0.1` and a free port; waits for `/api/health` |
| `win32_ui.py` | Message boxes, the single-instance mutex, focusing the running window, screen work area |
| `walletguard.spec` | PyInstaller spec: one-folder, windowed, version resource, bundled artifacts and frontend |
| `requirements-desktop.txt` | Pinned pywebview and PyInstaller (on top of `requirements.txt`) |
| `assets/walletguard.ico` | App icon (16–256 px), drawn from the app's shield + chain logo |
| `assets/make_icon.py` | Regenerates the icon (needs Pillow; run only when the logo changes) |
| `assets/loading.html` | The built-in loading screen shown while the models load |

## How it runs

1. Takes a per-session named mutex. If another copy holds it, that copy's window is brought to the
   front and this one exits.
2. Checks for the Microsoft Edge WebView2 Runtime. Without it pywebview would fall back to
   Internet Explorer, which cannot run the app, so it shows a dialog with the download link instead.
3. Opens the window (1400 × 880, minimum 1100 × 720; maximized when the screen is smaller) with the
   loading screen, and meanwhile loads the models and starts uvicorn in a background thread.
4. Once `GET /api/health` answers, the window loads the app. If it does not answer within 120 s, or
   the backend fails (e.g. missing artifacts), an error dialog shows the reason and the log path.
5. Closing the window stops uvicorn and exits.

In the packaged app, `artifacts/` and `frontend/dist/` are found under `sys._MEIPASS`
(`WalletGuardPK\_internal\`). The live chain, the WebView2 profile and the rotating log
(`logs\app.log`, 1 MB × 4) live in `%APPDATA%\WalletGuardPK`, or in `WALLETGUARD_DATA_DIR` if set.
Nothing is ever written to a console.
