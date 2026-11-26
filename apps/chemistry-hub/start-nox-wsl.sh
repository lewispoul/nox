#!/usr/bin/env bash
set -euo pipefail

nox_root="${1:?Nox repository path is required}"
requirements_hash="${2:?Requirements hash is required}"
runtime_root="${XDG_CACHE_HOME:-$HOME/.cache}/nox-chemistry-hub"
venv="$runtime_root/venv"
stamp="$venv/.requirements.sha256"
log_dir="$nox_root/.run/chemistry-hub"
engine_prefix="${NOX_ENGINE_PREFIX:-${XDG_DATA_HOME:-$HOME/.local/share}/nox-engines/xtb}"

mkdir -p "$runtime_root" "$log_dir"

installed_hash=""
if [[ -f "$stamp" ]]; then
  installed_hash="$(<"$stamp")"
fi

if [[ ! -x "$venv/bin/python" || "$installed_hash" != "$requirements_hash" ]]; then
  python3 -m venv "$venv"
  "$venv/bin/python" -m pip install --upgrade pip
  "$venv/bin/python" -m pip install -r "$nox_root/requirements.txt"
  printf '%s' "$requirements_hash" > "$stamp"
fi

if [[ -d "$engine_prefix/bin" ]]; then
  export PATH="$engine_prefix/bin:$PATH"
  export LD_LIBRARY_PATH="$engine_prefix/lib:${LD_LIBRARY_PATH:-}"
fi

cd "$nox_root"
export NOX_JOBS_STORE="sqlite"
export NOX_STATE_DB="$nox_root/.nox-data/chemistry_hub.sqlite3"
exec "$venv/bin/python" -m uvicorn api.main:app --host 127.0.0.1 --port 8080
