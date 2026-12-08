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
| `ml/` | Training and export scripts (reproduce notebook v4) |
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
