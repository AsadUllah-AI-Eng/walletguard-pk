# PyInstaller spec for the WalletGuard PK Windows desktop app: one-folder, windowed, no console.
#
#   python -m PyInstaller desktop/walletguard.spec --noconfirm --clean
#
# Output: dist/WalletGuardPK/WalletGuardPK.exe with its files in dist/WalletGuardPK/_internal/.
# Inside the bundle the repository layout is kept (artifacts/, frontend/dist/, desktop/assets/), so
# desktop/main.py finds everything under sys._MEIPASS exactly as it does in the repository.
# Nothing here trains a model: the app only loads the exported files in artifacts/.

import re
from pathlib import Path

from PyInstaller.utils.win32.versioninfo import (
    FixedFileInfo,
    StringFileInfo,
    StringStruct,
    StringTable,
    VarFileInfo,
    VarStruct,
    VSVersionInfo,
)

DESKTOP = Path(SPECPATH)  # noqa: F821  (defined by PyInstaller)
REPO = DESKTOP.parent
ICON = DESKTOP / "assets" / "walletguard.ico"
FRONTEND_DIST = REPO / "frontend" / "dist"
ARTIFACTS = REPO / "artifacts"


def app_version() -> str:
    """walletguard.__version__, read as text so the spec does not import the backend."""
    source = (REPO / "backend" / "walletguard" / "__init__.py").read_text(encoding="utf-8")
    return re.search(r'^__version__ = "([^"]+)"', source, re.MULTILINE).group(1)


def require(path: Path, hint: str) -> None:
    if not path.exists():
        raise SystemExit(f"Missing {path}. {hint}")


VERSION = app_version()
require(FRONTEND_DIST / "index.html", "Build the frontend first: cd frontend; npm ci; npm run build")
require(ARTIFACTS / "rf_model.joblib", "The exported artifacts are committed; check out the full repository.")

# Top-level artifact files only: artifacts/work/ holds per-transfer receiver hashes for ml/simulate.py
# and is never shipped.
artifact_files = [(str(path), "artifacts") for path in sorted(ARTIFACTS.iterdir()) if path.is_file()]
datas = [
    *artifact_files,
    (str(FRONTEND_DIST), "frontend/dist"),
    (str(ICON), "desktop/assets"),
    (str(DESKTOP / "assets" / "loading.html"), "desktop/assets"),
]

hiddenimports = [
    # The models are unpickled, so PyInstaller cannot see these classes being used.
    "sklearn.ensemble._forest",
    "sklearn.tree._classes",
    "sklearn.tree._tree",
    "sklearn.pipeline",
    "sklearn.preprocessing._data",
    "sklearn.linear_model._logistic",
    # pandas imports its parquet engine by name.
    "pyarrow",
    "pyarrow.parquet",
    # uvicorn loads these by name; desktop/backend_thread.py pins loop, http and lifespan to them.
    "uvicorn.loops.asyncio",
    "uvicorn.protocols.http.h11_impl",
    "uvicorn.lifespan.on",
]

excludes = [
    # GUI toolkits, notebooks and dev tools nothing in the app uses.
    "tkinter", "_tkinter", "matplotlib", "IPython", "jupyter_client", "notebook", "PIL",
    "pytest", "_pytest", "httpx", "setuptools", "pkg_resources", "lib2to3",
    "pydoc_data", "sphinx", "docutils",
    # pywebview back ends for other platforms (Windows uses winforms + WebView2; mshtml stays because
    # winforms imports it when WebView2 is missing, which is when main.py shows its dialog).
    "webview.platforms.android", "webview.platforms.cef", "webview.platforms.cocoa",
    "webview.platforms.gtk", "webview.platforms.qt",
    # Optional uvicorn extras: the app pins asyncio + h11, no websockets, no reload, no env file.
    "httptools", "uvloop", "watchfiles", "websockets", "wsproto", "dotenv", "yaml",
    # Optional array back ends scikit-learn probes for.
    "torch", "cupy", "dask", "jax",
    # pyarrow parts the app never loads: pandas.read_parquet on a local file needs none of them.
    "pyarrow.flight", "pyarrow._flight", "pyarrow.substrait", "pyarrow._substrait",
    "pyarrow._s3fs", "pyarrow._gcsfs", "pyarrow._hdfs", "pyarrow._azurefs",
    "pyarrow.orc", "pyarrow._orc", "pyarrow.cuda", "pyarrow._cuda", "pyarrow.gandiva",
]

# The native libraries behind the excluded pyarrow modules (Flight alone is ~14 MB).
UNUSED_BINARIES = re.compile(r"(^|[\\/])arrow_(python_)?(flight|flight_sql|s3|substrait)\.dll$", re.IGNORECASE)
TEST_PATH = re.compile(r"(^|[\\/.])tests?([\\/.]|$)")
SKLEARN_SAMPLE_DATA = re.compile(r"sklearn[\\/]datasets[\\/](data|descr|images)[\\/]")
# Build-time files pyarrow ships as package data: C++ headers, import libraries, Cython sources.
BUILD_ONLY_DATA = re.compile(r"(^pyarrow[\\/]include[\\/]|\.(lib|h|hpp|pxd|pxi|pyx|cc|cpp|cmake)$)", re.IGNORECASE)

a = Analysis(  # noqa: F821
    [str(DESKTOP / "main.py")],
    pathex=[str(REPO / "backend"), str(DESKTOP)],
    binaries=[],
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    runtime_hooks=[],
    excludes=excludes,
    noarchive=False,
    optimize=0,  # keep docstrings and asserts: FastAPI and pydantic read docstrings at run time
)


def is_unused_package_data(dest: str) -> bool:
    """Test suites, sample datasets and build-time files that hooks collect along with packages."""
    if dest.startswith(("artifacts", "frontend", "desktop")):
        return False
    return any(pattern.search(dest) for pattern in (TEST_PATH, SKLEARN_SAMPLE_DATA, BUILD_ONLY_DATA))


a.pure = [entry for entry in a.pure if not TEST_PATH.search(entry[0])]
a.binaries = [entry for entry in a.binaries if not UNUSED_BINARIES.search(entry[0])]
a.datas = [entry for entry in a.datas if not is_unused_package_data(entry[0])]

pyz = PYZ(a.pure)  # noqa: F821

numeric_version = tuple(int(part) for part in VERSION.split(".")) + (0,)
version_info = VSVersionInfo(
    ffi=FixedFileInfo(filevers=numeric_version, prodvers=numeric_version),
    kids=[
        StringFileInfo([
            StringTable("040904B0", [
                StringStruct("CompanyName", "Asad Ullah"),
                StringStruct("FileDescription", "WalletGuard PK"),
                StringStruct("FileVersion", VERSION),
                StringStruct("InternalName", "WalletGuardPK"),
                StringStruct("LegalCopyright", "Copyright (c) 2026 Asad Ullah"),
                StringStruct("OriginalFilename", "WalletGuardPK.exe"),
                StringStruct("ProductName", "WalletGuard PK"),
                StringStruct("ProductVersion", VERSION),
                StringStruct("Comments", "MSc research demo (MGT16503). Author: Asad Ullah."),
            ]),
        ]),
        VarFileInfo([VarStruct("Translation", [0x0409, 1200])]),
    ],
)

exe = EXE(  # noqa: F821
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="WalletGuardPK",
    icon=str(ICON),
    version=version_info,
    console=False,
    disable_windowed_traceback=False,
    upx=False,  # UPX-packed DLLs break more often and trip antivirus heuristics
    debug=False,
    strip=False,
)

coll = COLLECT(  # noqa: F821
    exe,
    a.binaries,
    a.datas,
    name="WalletGuardPK",
    upx=False,
    strip=False,
)
