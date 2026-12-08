# ml/

Training and export scripts. They reproduce notebook v5 exactly (see CLAUDE.md) and write the exported model files to `artifacts/`.

Requires the PaySim CSV in `data/` (not committed).

The registry, smart contract, feature list and outcome summaries come from the shared `walletguard`
package in `backend/` (installed by `pip install -r requirements.txt`), so the scripts and the API use
one implementation.
