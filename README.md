# WalletGuard PK

Interactive demo of the MSc research project (MGT16503, University of Lahore):
**"Random Forest Fraud Detection with a Shared Blockchain Fraud Registry and Smart-Contract Payment Holds for Mobile-Wallet Transfers in Pakistan."**

WalletGuard PK scores mobile-wallet transfers with a Random Forest model trained on the PaySim dataset, compares it against a Logistic Regression baseline, and feeds the risk score into a smart-contract rule that decides whether a payment is held or released. Banks and wallets share a permissioned, SHA-256 hash-chained fraud registry in which account IDs are stored only as salted hashes, so institutions can warn each other about fraudulent receivers without exposing customer identities. The app shows only numbers computed from the trained model or its exported artifacts.

**Status: work in progress**

## Tech stack

- **Python 3.14** — model training, export and backend
- **scikit-learn**, pandas, NumPy, PyArrow, joblib — Random Forest and Logistic Regression
- **FastAPI** (+ Uvicorn, Pydantic) — scoring, smart-contract and registry API
- **React + Vite + TypeScript** — frontend
- **Tailwind CSS**, **shadcn/ui**, **Recharts**, **Framer Motion** — UI, charts and animation
- **pywebview** + **PyInstaller** — Windows desktop build
- pytest + httpx — tests

## Repository layout

| Folder | Purpose |
| --- | --- |
| `ml/` | Training and export scripts (reproduce notebook v5) |
| `backend/` | FastAPI package `walletguard` |
| `frontend/` | React app |
| `desktop/` | pywebview shell and PyInstaller build |
| `artifacts/` | Exported model files (small, committed) |
| `docs/` | Project documentation |
| `data/` | PaySim CSV — local only, never committed |

## Dataset

The PaySim dataset is **not included** in this repository. Download it from Kaggle
([ealaxi/paysim1](https://www.kaggle.com/datasets/ealaxi/paysim1)) and place the CSV in `data/`:

```
data/PS_20174392719_1491204439457_log.csv
```

`data/` is listed in `.gitignore` and must never be committed.

## Setup

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

## Reproduce the model

The scripts port `notebooks/MGT16503_Project_70202130_Code_v5.ipynb` exactly and write their output to `artifacts/`.

```powershell
# 1. Activate the virtual environment and install the pinned packages
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

# 2. Put the PaySim CSV in data/ (see "Dataset" above)

# 3. Train both models and export models, metrics, curves, test scores and the registry seed
python ml/train_export.py

# 4. Rebuild the fraud registry and run the hour-by-hour smart-contract simulation
python ml/simulate.py

# 5. Check every exported number against the expected research results
pytest
```

`ml/train_export.py` writes `rf_model.joblib`, `lr_model.joblib`, `metrics.json`, `curves.json`,
`feature_tiers.json`, `registry_seed.json` and `versions.json`, plus a working file
`artifacts/work/test_scores_full.parquet` (git-ignored) for the simulation.
`ml/simulate.py` writes `simulation.json` and `test_scores.parquet`: one row per test-period
transfer with its scores and whether its receiver was in the registry at the start of that hour.
No receiver identity is stored. scikit-learn must stay at 1.9.1: other versions grow slightly
different trees and the tests will fail.
