#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
VENV="${NOX_LOCAL_VENV:-$ROOT/.venv-local}"
if [[ ! -x "$VENV/bin/python" ]]; then
    "${NOX_LOCAL_PYTHON:-python3.12}" -m venv "$VENV"
fi
"$VENV/bin/python" -c 'import sys; assert sys.version_info[:2] == (3, 12), "Use Python 3.12 for this validated profile"'
STAMP="$VENV/.nox-local-requirements.sha256"
DIGEST="$(sha256sum "$ROOT/requirements-local.lock" | cut -d ' ' -f 1)"
if [[ ! -f "$STAMP" ]] || [[ "$(cat "$STAMP")" != "$DIGEST" ]]; then
    "$VENV/bin/python" -m pip install -r "$ROOT/requirements-local.lock"
    "$VENV/bin/python" -m pip check
    printf '%s\n' "$DIGEST" > "$STAMP"
fi
if [[ "$#" -eq 0 ]]; then
    set -- serve
fi
exec "$VENV/bin/python" "$ROOT/scripts/local_runtime.py" "$@"
