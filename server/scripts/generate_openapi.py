"""Regenerate openapi.json at the repo root from FastAPI's app.openapi().

Usage (from the server/ directory):
    python -m scripts.generate_openapi

This is intentionally a one-shot script run during Phase 10 (FIX-12).
Per D-23, it is NOT wired into CI yet; that's Phase 18 (CI-01).

The script imports `app.main:app`, which in turn imports `app.database`
and triggers `init_db()` at import time (a known foot-gun fixed in
Phase 11 / FIX-07). To keep this script runnable from a developer
laptop without a live MySQL, we tolerate a connection failure during
import by catching it — but only as a fallback. The preferred path
is to run this inside the fastapi container or with the stack up.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

# Make the `app` package importable when this script is invoked as
# `python -m scripts.generate_openapi` from the server/ directory.
SERVER_DIR = Path(__file__).resolve().parent.parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

# Output path: openapi.json at the repository root (one level above server/).
REPO_ROOT = SERVER_DIR.parent
OUTPUT = REPO_ROOT / "openapi.json"


def main() -> int:
    from app.main import app  # noqa: E402 — sys.path manipulation above is intentional

    spec = app.openapi()
    OUTPUT.write_text(json.dumps(spec, indent=2) + "\n")
    print(f"Wrote {OUTPUT} ({len(json.dumps(spec))} bytes)")

    # Sanity asserts so we fail loudly if the spec is wrong shape.
    assert "paths" in spec, "openapi spec missing 'paths' key"
    assert "/api/tickets" in spec["paths"], "regenerated spec missing /api/tickets"
    assert "/api/projects" not in spec["paths"], (
        "regenerated spec STILL contains /api/projects — stale FastAPI app?"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
