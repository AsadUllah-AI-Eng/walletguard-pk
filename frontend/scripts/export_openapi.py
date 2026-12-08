"""Write the backend's OpenAPI schema to frontend/openapi.json for `npm run gen:api`.

Run with the project's .venv active. The app is built against a throwaway data folder so exporting
the schema never touches the user's live chain.
"""

from __future__ import annotations

import json
import tempfile
from pathlib import Path

from walletguard.app import create_app
from walletguard.config import Settings

OUTPUT = Path(__file__).resolve().parent.parent / "openapi.json"


def main() -> None:
    defaults = Settings.from_env()
    with tempfile.TemporaryDirectory() as data_dir:
        settings = Settings(
            artifacts_dir=defaults.artifacts_dir,
            data_dir=Path(data_dir),
            frontend_dist=Path(data_dir) / "no-dist",
        )
        schema = create_app(settings).openapi()
    OUTPUT.write_text(json.dumps(schema, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(f"Wrote {OUTPUT}")


if __name__ == "__main__":
    main()
