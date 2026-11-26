"""Verify that NOx work uses the owner's designated source directory."""
import os
from pathlib import Path
import sys

root = Path(__file__).resolve().parents[1]
override = os.environ.get("NOX_CANONICAL_ROOT")
if override:
    expected = Path(override).expanduser().resolve()
else:
    candidates = [Path(r"C:\Users\pouli\source\nox"), Path("/mnt/c/Users/pouli/source/nox")]
    expected = next((p.resolve() for p in candidates if p.is_dir()), None)
if expected is None:
    sys.exit("Remote host: set NOX_CANONICAL_ROOT to its designated NOx checkout.")
if root != expected:
    sys.exit(f"Use the canonical NOx folder: {expected}; this checkout is {root}")
print(f"NOx canonical workspace: {root}")
