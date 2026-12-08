# CLAUDE.md — WalletGuard PK project rules

WalletGuard PK is the interactive demo of the MSc research project (MGT16503, University of Lahore):
"Random Forest Fraud Detection with a Shared Blockchain Fraud Registry and Smart-Contract Payment
Holds for Mobile-Wallet Transfers in Pakistan". Author: Asad Ullah.

These rules are binding for every session. When a rule and a convenience conflict, the rule wins.

---

## 1. The model must reproduce notebook v4 exactly

Any change that alters the numbers in section 4 is a bug, not an improvement.

### Data preparation (in this order)

1. Load PaySim from `data/PS_20174392719_1491204439457_log.csv`.
2. Keep only `type` in `{"TRANSFER", "CASH_OUT"}`.
3. Remove the 16 rows with `amount == 0`.
4. Sort by `step` with a **stable** sort (`kind="stable"` / `mergesort`) so ties keep file order.
   Feature 4 depends on this order.

### Features — `MAIN` (exactly these four, in this order)

| Feature | Definition |
| --- | --- |
| `is_transfer` | `1` if `type == "TRANSFER"`, else `0` |
| `log_amount` | `log1p(amount)` |
| `hour_of_day` | `step % 24` |
| `log_receiver_history` | `log1p(df.groupby("nameDest").cumcount())` — computed after the stable sort |

**Never use the balance columns** (`oldbalanceOrg`, `newbalanceOrig`, `oldbalanceDest`,
`newbalanceDest`) in the main model. They leak the label in PaySim.

### Time split

- `cutoff = int(df["step"].quantile(0.70))` → **323**
- Training period: `step <= cutoff`
- Test period: `step > cutoff`

### Training sample

- All fraud rows from the training period + 30% of genuine rows sampled with `random_state=42`.
- Then shuffle the combined sample with `random_state=42`.
- The test period is **never** sampled; it is evaluated in full.

### Models

```python
# Baseline
logistic = make_pipeline(
    StandardScaler(),
    LogisticRegression(class_weight="balanced", max_iter=2000, random_state=42),
)

# Main model
forest = RandomForestClassifier(
    n_estimators=150,
    min_samples_leaf=5,
    class_weight="balanced_subsample",
    n_jobs=-1,
    random_state=42,
)
```

Risk score = `predict_proba(X)[:, 1]`.

---

## 2. Smart contract (payment hold)

```python
RISK_THRESHOLD = 0.8
REGISTRY_MIN_RISK = 0.5
```

- **Approved rule:** HOLD if `risk > 0.8` OR receiver is in the registry.
- **Refined rule:** HOLD if `risk > 0.8` OR (receiver is in the registry AND `risk > 0.5`).
- Otherwise RELEASE.

Comparisons are strict (`>`), not `>=`.

Every decision **must return its reason**, one of:

| Reason | When |
| --- | --- |
| `high_model_risk` | `risk > RISK_THRESHOLD` (checked first) |
| `receiver_in_registry` | held because of the registry condition |
| `passed_checks` | released |

---

## 3. Fraud registry (permissioned blockchain)

- A **permissioned SHA-256 hash chain**: each block stores the hash of the previous block.
- Account IDs are **never stored in plain text** — only as salted SHA-256 hashes,
  salt = `"MGT16503-shared-secret"`. The exact way the salt is combined with the ID must match
  notebook v4; check the notebook before implementing and record it here.
- **Genesis block** is created by `SBP_Observer`.
- Validators take turns **round-robin**: `Bank_A`, `Wallet_B`, `Wallet_C`, `Bank_D`.
- Record types:
  - `FLAGGED_ACCOUNT` — account reported as fraudulent
  - `HOLD_ALERT` — a payment to the account was held
  - `DELISTED` — a correction. **The latest record for an account wins.**
- **Nothing is ever deleted** from the chain. Corrections are new blocks.

---

## 4. Expected test-period results (tests must assert these)

Test period: **818,501** transfers, **4,557** fraud.

| Check | Expected |
| --- | --- |
| Random Forest @ 0.8 — precision | 0.5154 |
| Random Forest @ 0.8 — recall | 0.4567 |
| Random Forest @ 0.8 — F1 | 0.4842 |
| Random Forest — ROC-AUC | 0.8920 |
| Random Forest — PR-AUC | 0.4529 |
| Random Forest @ 0.8 — genuine held | 1,957 |
| Logistic Regression @ 0.8 — precision | 0.0930 |
| Logistic Regression @ 0.8 — F1 | 0.1536 |
| Logistic Regression @ 0.8 — genuine held | 19,649 |
| Approved rule — held / fraud caught / genuine held | 10,984 / 2,098 / 8,886 |
| Refined rule — held / fraud caught / genuine held | 4,051 / 2,084 / 1,967 |
| Registry after simulation — blocks / hashed accounts | 429 / 8,154 |

Ratios are compared to 4 decimal places; counts must match exactly.

---

## 5. Honesty

The app **never shows a number that is not computed from the model or the exported artifacts**.
No hard-coded metrics, no placeholder figures, no "example" values dressed up as results.
If a value is not available yet, show that it is unavailable.

---

## 6. Code style

- Clear, descriptive names; short functions that do one thing.
- Comments explain **why**, not what.
- Python: type hints everywhere.
- TypeScript: `strict` mode, no `any` without a written reason.

---

## 7. Workflow

- One feature branch per task (e.g. `feature/registry-chain`), branched from `main`.
- Small, focused commits.
- Every branch goes into `main` through a PR with a clear description and a test checklist.
- **Never commit anything in `data/`.** Before committing, check `git status` shows nothing under `data/`.
- Large files (`*.zip`, PyInstaller `build/` and `dist/`) stay out of Git. Exported model files in
  `artifacts/` are committed only if they are small.

---

## Repository layout

| Folder | Purpose |
| --- | --- |
| `ml/` | Training and export scripts (reproduce notebook v4) |
| `backend/` | FastAPI package `walletguard` |
| `frontend/` | React + Vite + TypeScript app |
| `desktop/` | pywebview shell and PyInstaller build |
| `artifacts/` | Exported model files (small, committed) |
| `docs/` | Project documentation |
| `data/` | PaySim CSV — local only, git-ignored |

Environment: Windows, Python 3.14, Node 24. Python deps are pinned in `requirements.txt`;
use the `.venv` virtual environment.
