# WalletGuard PK

**Random Forest fraud scoring, a shared blockchain fraud registry and smart-contract payment holds
for mobile-wallet transfers in Pakistan.**

WalletGuard PK is the interactive demo of the MSc research article *"Random Forest Fraud Detection
with a Shared Blockchain Fraud Registry and Smart-Contract Payment Holds for Mobile-Wallet Transfers
in Pakistan"* (MGT16503, University of Lahore). It runs as a Windows desktop app, and every number
it shows is computed by the trained models or read from the results the research pipeline exported.

![WalletGuard PK overview](docs/screenshots/01-overview.png)

## Features

- **Transfer Simulator:** score a transfer with the Random Forest (and the Logistic Regression
  baseline), look its receiver up in the shared registry by salted hash, and see the approved and
  refined contract rules decide HOLD or RELEASE, each with its reason and a plain-language
  explanation.
- **Shared fraud registry:** a permissioned SHA-256 hash chain with rotating validators. Flag a
  receiver, record a hold alert or delist an account; every action is a new block, and nothing is
  ever deleted.
- **Blockchain Explorer:** browse every block, validate the whole chain, see an account's audit
  trail, and run a tamper test on a copy of the chain to watch the hash mismatch being caught.
- **Smart-Contract Lab:** move the hold thresholds and compare four set-ups (model only, registry
  only, approved rule, refined rule) over all 818,501 test-period transfers.
- **Test-Period Replay:** replay the research simulation hour by hour as holds add up and the
  registry grows from 9 to 429 blocks.
- **Model Performance:** metrics at two thresholds, confusion matrices, ROC and precision–recall
  curves, feature importance, feature tiers and a fit check.
- **About / Responsible use:** stakeholders, limitations, responsible-use notes and the exact
  library versions and seeds behind the results.
- Dark and light themes, keyboard accessible, works offline, one-folder Windows app with no
  installer.

| | |
| --- | --- |
| ![Large night-time transfer held](docs/screenshots/08-simulator-hold.png) | ![Approved rule holds, refined rule releases](docs/screenshots/10-refined-rule.png) |
| ![Tamper test](docs/screenshots/11-tamper-test.png) | ![Smart-Contract Lab](docs/screenshots/03-contract-lab.png) |

See the [user guide](docs/USER_GUIDE.md) for every page, and the
[3-minute demo script](docs/DEMO_SCRIPT.md) for a live presentation.

## Architecture

### How a transfer is decided

```mermaid
flowchart LR
    T["Transfer<br/>type, amount, hour,<br/>receiver history"] --> RF["Random Forest<br/>risk score 0-1"]
    T --> H["Receiver ID<br/>salted SHA-256 hash"]
    H --> REG[("Shared fraud registry<br/>permissioned hash chain")]
    RF --> SC{"Smart contract"}
    REG -- "receiver flagged?" --> SC
    SC -- "risk > 0.8, or flagged<br/>(refined: flagged and risk > 0.5)" --> HOLD["HOLD for review<br/>+ reason"]
    SC -- "otherwise" --> REL["RELEASE<br/>passed_checks"]
    HOLD -. "confirmed fraud:<br/>FLAGGED_ACCOUNT block" .-> REG
    HOLD -. "cleared:<br/>DELISTED block" .-> REG
```

The contract holds a payment when the Random Forest risk is above 0.8 (`high_model_risk`, checked
first) or when the receiver is in the registry (`receiver_in_registry`). The **refined rule**, the
article's recommendation, holds a registry match only if the risk is also above 0.5. Account IDs
are never stored, only hashes of a consortium salt plus the ID.

### How the repository fits together

```mermaid
flowchart LR
    NB["notebooks/<br/>notebook v5<br/>(source of truth)"] -. "ported exactly" .-> ML
    DATA[("data/<br/>PaySim CSV<br/>local only")] --> ML["ml/<br/>train_export.py<br/>simulate.py"]
    ML --> ART[("artifacts/<br/>models, metrics,<br/>test scores,<br/>chain snapshot")]
    CORE["backend/walletguard/core<br/>features, registry,<br/>contract, outcomes"] --> ML
    CORE --> API["backend/<br/>FastAPI app"]
    ART --> API
    API -- "/api" --> FE["frontend/<br/>React + Vite + TS"]
    FE -- "built dist/" --> API
    API --> DESK["desktop/<br/>pywebview window<br/>+ PyInstaller exe"]
    API --> CHAIN[("%APPDATA%<br/>live chain.json")]
```

- `ml/` reproduces the notebook and writes `artifacts/`. It shares one implementation of the
  features, registry, contract and outcome summaries with the backend (`walletguard.core`).
- `backend/` loads the artifacts once, scores transfers, runs the rules lab and keeps the live
  chain in the user's app-data folder.
- `frontend/` is the React app; it shows only what the API returns.
- `desktop/` runs the backend in a background thread and shows the built frontend in a WebView2
  window; PyInstaller packages it with the artifacts.

## How the numbers match the research article

The research article is based on `notebooks/MGT16503_Project_70202130_Code_v5.ipynb`, which is the
source of truth for this repository.

1. **Ported, not re-designed.** `ml/train_export.py` and `ml/simulate.py` follow the notebook step
   by step: the same cleaning, the same four features (no balance columns), the same time split
   at step 323, the same training sample and seeds (`random_state=42`), the same models and the
   same hour-by-hour registry simulation.
2. **scikit-learn is pinned at 1.9.1.** Other versions grow slightly different trees from the same
   code and seed, which changes the Random Forest's numbers. `requirements.txt` pins it, and the
   About page shows the versions recorded at export time.
3. **Tests check the published results.** `pytest` asserts the exported artifacts and the live API
   against the article: on 818,501 test transfers (4,557 fraud), Random Forest precision 0.5154,
   recall 0.4567, F1 0.4842, ROC-AUC 0.8920 and PR-AUC 0.4529 at 0.8; Logistic Regression
   precision 0.0930; approved rule 10,984 held / 2,098 fraud caught / 8,886 genuine held; refined
   rule 4,051 / 2,084 / 1,967; registry 429 blocks and 8,154 hashed accounts. Counts must match
   exactly and ratios to four decimal places.
4. **No invented numbers.** The app computes or reads every figure it shows; if a value is not
   available, it says so. Scoring is deterministic: the same input always gives exactly the same
   risk score.

CI runs the tests and the frontend checks on every pull request.

## Quick start

### Download the Windows app

1. Download `WalletGuardPK-windows-<version>.zip` from the latest
   [release](https://github.com/AsadUllah-AI-Eng/walletguard-pk/releases).
2. Unzip it anywhere and run `WalletGuardPK\WalletGuardPK.exe`. No installer or admin rights.

Windows 10 or 11, 64-bit. The first start takes a few seconds while the models load.

- **"Windows protected your PC":** the app is not code-signed. Click **More info → Run anyway**.
  Each release lists the zip's SHA-256, which you can check with
  `Get-FileHash .\WalletGuardPK-windows-<version>.zip`.
- **WebView2:** Windows 11 and up-to-date Windows 10 already include the Microsoft Edge WebView2
  Runtime. If it is missing, the app says so and opens the download page.
- **Your data:** the live registry chain is `%APPDATA%\WalletGuardPK\chain.json` and logs are in
  `%APPDATA%\WalletGuardPK\logs\`. Only one copy of the app runs at a time.

### Run from source

Requires Python 3.14 and Node 24. The PaySim CSV is **not** needed to run the app: the committed
`artifacts/` are enough.

```powershell
git clone https://github.com/AsadUllah-AI-Eng/walletguard-pk.git
cd walletguard-pk
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt     # also installs the walletguard package (backend/) in editable mode

cd frontend
npm ci
npm run build                       # writes frontend/dist
cd ..

python -m walletguard               # prints the URL; open it in a browser
```

The backend serves the app at `/` and the API at `/api` (interactive docs at `/api/docs`). It picks
a free port; set `WALLETGUARD_PORT` to fix it and `WALLETGUARD_DATA_DIR` to keep the live chain
somewhere other than `%APPDATA%\WalletGuardPK`. See [backend/README.md](backend/README.md) for the
endpoints.

To run the desktop window from source instead:
`pip install -r desktop\requirements-desktop.txt`, then `python desktop\main.py`.

**Frontend development (hot reload):** start the backend on a fixed port, then the Vite dev server,
which proxies `/api` to it.

```powershell
$env:WALLETGUARD_PORT = "8000"; python -m walletguard   # terminal 1, repository root
cd frontend; npm run dev                                 # terminal 2, then open http://localhost:5173
```

| Command | Purpose |
| --- | --- |
| `pytest` | Backend, artifact and research-result tests |
| `npm run lint` | ESLint (typescript-eslint strict), zero warnings allowed |
| `npm run test` | Vitest + Testing Library |
| `npm run build` | Type-check and build `frontend/dist` |
| `npm run gen:api` | Regenerate `src/api/schema.gen.ts` from the backend's OpenAPI schema (venv active) |

### Build the Windows app

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build_windows.ps1
```

The script builds the frontend, installs `requirements.txt` and the pinned desktop tools into
`.venv`, runs `pytest`, packages the app with PyInstaller (`desktop\walletguard.spec`) and zips it.
It stops at the first error and never retrains the model. Output:

- `dist\WalletGuardPK\WalletGuardPK.exe` (one-folder build; keep `_internal\` next to it)
- `dist\WalletGuardPK-windows-<version>.zip`

If `.venv` does not exist yet, pass the interpreter to create it with, e.g. `-Python py`.

**Releases:** the version lives in `backend/walletguard/__init__.py`. Pushing a matching tag
(`v1.0.0`) runs the [Release workflow](.github/workflows/release.yml), which builds on
`windows-latest` and attaches the zip to a GitHub Release.

### Reproduce the model from the data

Only needed to regenerate `artifacts/`. Download PaySim from Kaggle
([ealaxi/paysim1](https://www.kaggle.com/datasets/ealaxi/paysim1)) and save it as
`data/PS_20174392719_1491204439457_log.csv` (`data/` is git-ignored; never commit it). Then:

```powershell
python ml/train_export.py   # trains both models; writes models, metrics, curves, registry seed
python ml/simulate.py       # rebuilds the registry hour by hour; writes simulation, scores, chain snapshot
pytest                      # checks every exported number against the research results
```

Block hashes include a timestamp, so they change on every run; block and account counts do not.

## Tech stack

Python 3.14 · scikit-learn 1.9.1 · pandas · NumPy · PyArrow · joblib · FastAPI · Uvicorn ·
Pydantic · React · Vite · TypeScript (strict) · Tailwind CSS · shadcn/ui · TanStack Query ·
Recharts · Framer Motion · pywebview (WebView2) · PyInstaller · pytest · Vitest.

## Limitations

- **Synthetic, non-Pakistani data.** PaySim simulates a mobile-money service in an African
  country. It is not data from Pakistani wallets, and its amounts are not rupees.
- **A hash chain, not a distributed network.** The registry is a single-process, permissioned
  SHA-256 hash chain with simulated, rotating validators. It shows tamper evidence and
  auditability, not consensus, networking or performance across real institutions.
- **Salted hashes are pseudonymous.** Anyone with the consortium salt can test whether an ID is
  flagged, so the salt must be protected like a key and the registry treated as personal data. In
  this demo the salt is in the source code.
- **Fairness could not be tested.** PaySim has no demographic data.
- **Moderate precision.** At the research threshold about half of the model's holds are genuine
  transfers, so every hold needs a person to review it.
- **The rules lab** re-applies the hold rule to each transfer's recorded registry status; it does
  not re-run the registry's growth for new thresholds.
- **A research demo, not a production system:** no authentication, no real payment integration,
  Windows-only packaged build, not code-signed.

## Citation

If you use this work, please cite the research article:

> Ullah, A. (2026). *Random Forest Fraud Detection with a Shared Blockchain Fraud Registry and
> Smart-Contract Payment Holds for Mobile-Wallet Transfers in Pakistan.* MSc research article,
> Foundations of Blockchain and Digital Transformation (MGT16503), Lahore Business School, The
> University of Lahore.

```bibtex
@misc{ullah2026walletguard,
  author       = {Ullah, Asad},
  title        = {Random Forest Fraud Detection with a Shared Blockchain Fraud Registry and
                  Smart-Contract Payment Holds for Mobile-Wallet Transfers in Pakistan},
  year         = {2026},
  month        = dec,
  howpublished = {MSc research article, MGT16503, Lahore Business School, The University of Lahore},
  note         = {Software: \url{https://github.com/AsadUllah-AI-Eng/walletguard-pk}}
}
```

The PaySim dataset: E. A. Lopez-Rojas, A. Elmir and S. Axelsson, "PaySim: A financial mobile money
simulator for fraud detection", *28th European Modeling and Simulation Symposium (EMSS)*, 2016.

## Licence

The code is released under the [MIT Licence](LICENSE). The PaySim dataset is not part of this
repository and is distributed under its own licence on Kaggle.

## Author

**Asad Ullah** — MS Applied AI & Data Analytics, Lahore Business School, The University of Lahore.
GitHub: [AsadUllah-AI-Eng](https://github.com/AsadUllah-AI-Eng).

See the [changelog](CHANGELOG.md) for what is in each release.
