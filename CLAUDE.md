# CLAUDE.md — WalletGuard PK project rules

WalletGuard PK is the interactive demo of the MSc research project (MGT16503, University of Lahore):
"Random Forest Fraud Detection with a Shared Blockchain Fraud Registry and Smart-Contract Payment
Holds for Mobile-Wallet Transfers in Pakistan". Author: Asad Ullah.

These rules are binding for every session. When a rule and a convenience conflict, the rule wins.

---

## 0. Source of truth

**`notebooks/MGT16503_Project_70202130_Code_v5.ipynb` is the source of truth; when in doubt, read the
notebook code and port it exactly.** The research article is based on this notebook. If this file and
the notebook ever disagree, the notebook wins. Fix this file and say so in the PR.

---

## 1. The model must reproduce notebook v5 exactly

Any change that alters the numbers in section 4 is a bug, not an improvement.

### Data preparation (notebook order)

1. Load PaySim from `data/PS_20174392719_1491204439457_log.csv` with the notebook's dtypes:
   `step` int16, `type` category, `nameOrig`/`nameDest` string, `isFraud`/`isFlaggedFraud` int8,
   all money columns float64.
2. Clean the full dataset: drop fully duplicated rows (there are 0), then keep `amount > 0`.
   This removes the 16 zero-amount rows (all of them are fraud). 6,362,604 rows remain.
3. Keep only `type` in `{"TRANSFER", "CASH_OUT"}`. 2,770,393 rows remain.
4. Sort by `step` with a **stable** sort (`sort_values("step", kind="stable").reset_index(drop=True)`)
   so ties keep file order. Feature 4 and the registry seed order depend on this.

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

Risk score = `predict_proba(X)[:, 1]`. Both models are fit on `train_fit[MAIN]` and scored on the
full test period.

### scikit-learn stays pinned at 1.9.1

**Never upgrade or downgrade `scikit-learn` from `1.9.1`.** Other versions grow slightly different
trees from the same code and seed, which changes every Random Forest number in section 4. The
results in section 4 were produced with 1.9.1. An older Colab run of v4 with a different version gave
RF precision 0.5197 instead of 0.5154. Treat any change to this pin as a change to the research
results: it needs the author's approval.

The reference run (notebook v5 on Colab) used Python 3.13.18, NumPy 2.4.6 and pandas 2.2.3. If the
local pipeline with `requirements.txt` does not reproduce section 4, compare these versions first.

### Evaluation (notebook `evaluate()`)

- Model metrics flag a transfer when `proba >= threshold`. **This is `>=`**, unlike the smart contract
  in section 2, which uses `>`.
- Precision, recall and F1 use `zero_division=0`. ROC-AUC = `roc_auc_score`, PR-AUC =
  `average_precision_score`, both on the raw probabilities.

---

## 2. Smart contract (payment hold)

```python
RISK_THRESHOLD = 0.8
REGISTRY_MIN_RISK = 0.5
```

- **Approved rule:** HOLD if `risk > 0.8` OR receiver is in the registry.
- **Refined rule:** HOLD if `risk > 0.8` OR (receiver is in the registry AND `risk > 0.5`).
- Otherwise RELEASE.

Confirmed against the notebook (`smart_contract_decision`):

- Comparisons are **strict (`>`)**, not `>=`, for both thresholds.
- **`high_model_risk` is checked first.** If a transfer has `risk > 0.8` and its receiver is also in
  the registry, the reason is `high_model_risk`.

```python
def smart_contract_decision(risk_score, receiver_flagged, refined=False):
    if risk_score > RISK_THRESHOLD:
        return "HOLD", "high_model_risk"
    if receiver_flagged and (not refined or risk_score > REGISTRY_MIN_RISK):
        return "HOLD", "receiver_in_registry"
    return "RELEASE", "passed_checks"
```

Every decision **must return its reason**, one of:

| Reason | When |
| --- | --- |
| `high_model_risk` | `risk > RISK_THRESHOLD` (checked first) |
| `receiver_in_registry` | held because of the registry condition |
| `passed_checks` | released |

---

## 3. Fraud registry (permissioned blockchain)

A **permissioned SHA-256 hash chain**: each block stores the hash of the previous block.
**Nothing is ever deleted** from the chain. Corrections are new blocks.

### Account hashing (salt is a prefix)

Account IDs are **never stored in plain text**. They are stored only as salted SHA-256 hashes:

```python
CONSORTIUM_SALT = "MGT16503-shared-secret"

def hash_account(account_id: str) -> str:
    return hashlib.sha256((CONSORTIUM_SALT + str(account_id)).encode()).hexdigest()
```

### Block hash

```python
content = json.dumps({"index": index, "timestamp": timestamp, "records": records,
                      "validator": validator, "previous_hash": previous_hash}, sort_keys=True)
block_hash = hashlib.sha256(content.encode()).hexdigest()
```

- `timestamp` = `datetime.datetime.now(datetime.timezone.utc).isoformat()` when the block is made.
  This means block hashes differ between runs. Tests must check chain validity, block count and the
  flagged-account count, not specific hash values.
- `records` is a list of dicts. The block's own `hash` is not part of its hash content.
- Validity (`is_chain_valid`): for every block `i >= 1`, `hash == compute_hash()` and
  `previous_hash == chain[i-1].hash`.

### Genesis and validators

- Genesis: `index 0`, records `[{"type": "GENESIS", "note": "Shared fraud registry created"}]`,
  `previous_hash = "0" * 64`, validator `SBP_Observer`.
- `VALIDATORS = ["Bank_A", "Wallet_B", "Wallet_C", "Bank_D"]`. The validator of a new block is
  `VALIDATORS[len(chain) % 4]`, which is `VALIDATORS[new_block_index % 4]`. Block 1 is therefore
  written by **`Wallet_B`**, block 4 by `Bank_A`, and so on.

### Record types and the flagged set

| Type | Fields | Effect on the flagged set |
| --- | --- | --- |
| `FLAGGED_ACCOUNT` | `account_hash`, `source` | add `account_hash` |
| `HOLD_ALERT` | `step`, `risk` (rounded to 4 dp), `reason`, `amount` (rounded to 2 dp) | none. It has **no** `account_hash` |
| `DELISTED` | `account_hash`, `reason`, `approved_by` | remove `account_hash` |

- Records are applied in block order, and within a block in list order. **The latest record for an
  account wins.** `replay_flags()` must rebuild exactly the same set from the chain alone.
- `account_history(hash)` returns `(block index, validator, record)` for every record with that
  `account_hash`, in block order.

### Seeding from the training period

1. `train.loc[train.isFraud == 1, "nameDest"].drop_duplicates()`, in the stable-sorted data order.
2. One record per receiver:
   `{"type": "FLAGGED_ACCOUNT", "account_hash": hash_account(a), "source": "confirmed_fraud_training_period"}`.
3. Write them **500 records per block** (`records[i:i + 500]`).
   Result: 3,619 flagged accounts, 9 blocks including genesis.

### Hour-by-hour simulation over the test period

Group the test period by `step` and process the steps in ascending order. For each hour:

1. Hash every receiver (`dest_hash`) and look it up in the registry **as it stands at the start of
   the hour**. Store the result as that transfer's `in_registry`. Receivers flagged later in the same
   hour do not count.
2. Apply the **approved** rule (`refined=False`) to every transfer of the hour, in row order. For each
   HOLD, create
   `{"type": "HOLD_ALERT", "step": int(step), "risk": round(float(risk), 4), "reason": reason, "amount": round(float(amount), 2)}`.
3. "After review": take the hour's confirmed fraud receivers
   (`hour.loc[hour.isFraud == 1, "nameDest"].drop_duplicates()`). Make a `FLAGGED_ACCOUNT` record
   with `source = f"confirmed_fraud_step_{step}"` for each one that is **not already flagged**.
4. If there are any alerts or new flags, write **one** block with `alerts + new_flags`, alerts first.
   Hours with neither add no block.

The outcome tables are computed afterwards with vectorised masks over the full test period:
- `held_model = risk > 0.8`
- `held_approved = held_model | in_registry`
- `held_refined = held_model | (in_registry & (risk > 0.5))`

Result: **429 blocks, 8,154 hashed accounts**, and the chain is valid.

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

Ratios are compared to 4 decimal places; counts must match exactly. These are the values that
scikit-learn 1.9.1 produces, and they match the saved outputs of notebook v5.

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

## 8. Backend (`backend/walletguard`)

- **Scores must be fully deterministic: the same input always gives exactly the same risk score.**
  After loading `rf_model.joblib`, the backend sets the forest's `n_jobs` to `1` for prediction
  (`services/artifacts.py`, `load_forest_for_scoring`). With `n_jobs=-1`, `predict_proba` adds the
  trees' probabilities in thread-finish order, so repeated calls can differ in the last bit.
  This changes prediction only: the training settings in section 1 (`n_jobs=-1` when fitting)
  stay as they are, and the fitted trees are untouched. Tests compare scores with exact equality.
- The registry, contract, `MAIN` feature list and outcome summaries have one implementation in
  `walletguard.core`, shared with `ml/`. Never copy them.

---

## Repository layout

| Folder | Purpose |
| --- | --- |
| `ml/` | Training and export scripts (reproduce notebook v5) |
| `backend/` | FastAPI package `walletguard` |
| `frontend/` | React + Vite + TypeScript app |
| `desktop/` | pywebview shell and PyInstaller build |
| `artifacts/` | Exported model files (small, committed) |
| `docs/` | Project documentation |
| `data/` | PaySim CSV — local only, git-ignored |

Environment: Windows, Python 3.14, Node 24. Python deps are pinned in `requirements.txt`;
use the `.venv` virtual environment.
