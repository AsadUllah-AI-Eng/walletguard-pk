# Changelog

All notable changes to WalletGuard PK are listed here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [1.0.0] - 2026-12-09

First release: the interactive demo of the MSc research article *Random Forest Fraud Detection with
a Shared Blockchain Fraud Registry and Smart-Contract Payment Holds for Mobile-Wallet Transfers in
Pakistan* (MGT16503, University of Lahore).

### Research pipeline

- `ml/train_export.py` and `ml/simulate.py` port notebook v5 exactly: PaySim cleaning,
  `TRANSFER`/`CASH_OUT` only, a stable time sort, the four `MAIN` features (no balance columns),
  the time split at step 323, and the Random Forest and Logistic Regression baseline with
  `random_state=42`.
- Exported artifacts: both models, test-period metrics at 0.5 and 0.8, ROC and precision–recall
  curves, feature tiers, the fit check, per-transfer test scores, the registry seed and the
  hour-by-hour simulation with its 429-block chain snapshot.
- scikit-learn pinned at 1.9.1. The tests assert every headline result of the article: Random
  Forest precision 0.5154, recall 0.4567, F1 0.4842, ROC-AUC 0.8920, PR-AUC 0.4529; approved rule
  10,984 / 2,098 / 8,886 and refined rule 4,051 / 2,084 / 1,967 (held / fraud caught / genuine
  held); registry 429 blocks and 8,154 hashed accounts.

### Fraud registry and smart contract

- Permissioned SHA-256 hash chain with rotating validators (Bank_A, Wallet_B, Wallet_C, Bank_D)
  and a genesis block observed by SBP. Account IDs are stored only as salted hashes.
- `FLAGGED_ACCOUNT`, `HOLD_ALERT` and `DELISTED` records. Nothing is ever deleted; the latest record
  for an account wins, and the flagged set can always be rebuilt from the chain.
- Approved rule (HOLD if risk > 0.8 or the receiver is flagged) and refined rule (a registry match
  holds only if risk > 0.5), with strict `>` comparisons. Every decision returns its reason.

### Backend (FastAPI)

- Deterministic scoring of single transfers with both models, the registry lookup, both contract
  decisions and a plain-language explanation.
- Live chain stored in the user's app-data folder, created from the snapshot on first run and saved
  atomically. Endpoints to flag, record hold alerts, delist, validate, browse blocks, show an
  account's audit trail, run a tamper test on a copy, and reset.
- Rules lab: re-applies the hold rule to all 818,501 test-period transfers for any thresholds.
- Writes are refused while the live chain fails validation.

### App (React + TypeScript)

- **Overview:** headline results, a live view of the registry and the architecture.
- **Transfer Simulator:** presets for a genuine payment, a large night-time transfer and a payment
  to a flagged account; risk gauges; both rules side by side; writing flags, hold alerts and
  delistings to the chain.
- **Smart-Contract Lab:** threshold sliders, a four-set-up comparison table and chart, and a check
  against the research results.
- **Blockchain Explorer:** chain summary, latest-blocks strip with checked links, paginated block
  table and block details, full validation, account audit trail, tamper test and chain reset.
- **Test-Period Replay:** the notebook's simulation replayed hour by hour, with cumulative charts
  and a final check against the exported totals.
- **Model Performance:** metrics, confusion matrices, curves, feature importance, feature tiers and
  fit check.
- **About / Responsible use:** the article, stakeholders, responsible use, limitations and the
  library versions and seeds behind the results.
- Dark and light themes, reduced-motion support, keyboard and screen-reader friendly, fonts bundled
  for offline use.

### Windows desktop app

- pywebview (WebView2) window around the backend and the built frontend, with a loading screen, a
  single-instance lock, a WebView2 check, file logging and clean shutdown.
- PyInstaller one-folder build with version information and an icon, built by
  `scripts/build_windows.ps1`.
- GitHub Actions: CI (pytest, lint, tests and build on every pull request) and a release workflow
  that builds the zip on a version tag and publishes it with its SHA-256.

### Documentation

- User guide with screenshots and a glossary, a timed 3-minute demo script, and a README with
  architecture diagrams, quick start, limitations and citation. MIT licence.

[1.0.0]: https://github.com/AsadUllah-AI-Eng/walletguard-pk/releases/tag/v1.0.0
