# backend/

FastAPI package `walletguard`: transfer scoring, smart-contract hold decisions and the fraud registry
API. It reads the models and results from `artifacts/` and keeps the live chain in the user's
app-data folder. Run it with `python -m walletguard` (see the main README).

| Module | Purpose |
| --- | --- |
| `core/registry.py` | Notebook port: `hash_account`, `Block`, `FraudRegistryChain`, `smart_contract_decision`. Also used by `ml/`. |
| `core/features.py` | The four `MAIN` features for one transfer (same formulas as the notebook). |
| `core/contract.py` | Hold decision with configurable thresholds (wraps `smart_contract_decision`). |
| `core/outcomes.py` | Hold masks and outcome summary for the four set-ups. Also used by `ml/simulate.py`. |
| `services/` | Artifact loading, model scoring, chain store (atomic JSON persistence), rules lab, overview. |
| `api/` | Routers and Pydantic schemas. |

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Status, model loaded, chain valid, library versions |
| GET | `/api/overview` | KPIs from `metrics.json` and `simulation.json`, plus the live chain |
| POST | `/api/score` | RF and LR risk, receiver hash, registry hit, approved/refined decision and reason, explanation |
| POST | `/api/chain/flag` | New `FLAGGED_ACCOUNT` block (409 if already flagged) |
| POST | `/api/chain/hold-alert` | New `HOLD_ALERT` block (notebook fields and rounding) |
| POST | `/api/chain/delist` | New `DELISTED` block (404 if not currently flagged) |
| GET | `/api/chain/summary` | Blocks, flagged accounts, last hash, validity |
| GET | `/api/chain/blocks?offset&limit` | Blocks, newest first (limit ≤ 100) |
| GET | `/api/chain/blocks/{index}` | One block |
| GET | `/api/chain/validate` | Full re-validation and replay check |
| POST | `/api/chain/tamper-demo` | Tamper with a deep copy; the live chain never changes |
| GET | `/api/chain/account/{id_or_hash}` | Audit trail of one account |
| POST | `/api/chain/reset` | `{"confirm": true}` restores the snapshot |
| GET | `/api/rules/lab?risk_threshold&registry_min_risk` | Set-up totals over the full test period |
| GET | `/api/replay` | Hourly series from the notebook simulation |
| GET | `/api/metrics`, `/api/curves`, `/api/feature-tiers` | The exported artifacts as-is |

Writes to the chain are refused (409) while the live chain fails validation, for example after the
file was edited by hand; reset it first. The rules lab keeps each transfer's registry status from the
notebook simulation and re-applies only the hold rule, so it equals CLAUDE.md section 4 at the
default thresholds.
