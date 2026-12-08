# artifacts/

Exported model files produced by `ml/`. Committed, so keep them small. Every number the app shows must come from the model or from these files.

`chain_snapshot.json.gz` is the full fraud registry (429 blocks, 8,154 flagged accounts) at the end
of the notebook simulation, written by `ml/simulate.py`. It contains only salted account hashes. The
backend copies it to the user's app-data folder on first run. Block timestamps, and therefore block
hashes, change every time the simulation is re-run.
