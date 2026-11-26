# NOx

NOx combines Chemistry Hub, the ChemLab laboratory pilot, GasCalc/Parr,
chromatography scouting, calculation jobs, and the bounded NMR/FID proof.

The single working folder on this laptop is **`C:\Users\pouli\source\nox`**.
From WSL, use **`/mnt/c/Users/pouli/source/nox`**. Existing NOx folder paths are
redirected to this directory after consolidation; dated originals are backups.
Read [AGENTS.md](AGENTS.md) before making changes.

## Open the applications

- Double-click **Open NOx.cmd** for Chemistry Hub at <http://127.0.0.1:3000>.
  The launcher starts its API at port 8080, using WSL when native RDKit is blocked.
- Double-click **Open GasCalc.cmd** for GasCalc directly at
  <http://127.0.0.1:8091/#parr>. Click the navigation links for the other tools.
- ChemLab retains its separate authenticated API and interface. See
  [the local pilot guide](docs/nox/RUN_LOCAL.md).

The Hub library database lives in `.nox-data/chemistry_hub.sqlite3`. ChemLab's
existing local database was retained as `.run/chemlab-local.sqlite3`; select it
with `CHEMLAB_DB` when starting that API. Runtime data and credentials stay out
of Git. GasCalc works directly from `chemlab/web/gascalc/index.html` as well.

## Install and verify

Python 3.12 and Node 22.13+ are used for this consolidated version. On Windows:

```powershell
cd C:\Users\pouli\source\nox
uv venv --python 3.12 .venv
uv pip install --python .venv/Scripts/python.exe -r requirements-all.txt
npm ci --prefix apps/chemistry-hub
npm test --prefix apps/chemistry-hub
node chemlab/web/gascalc/tests.cjs
node chemlab/web/gascalc/integration-tests.cjs
```

Windows application control currently blocks an RDKit DLL on this laptop.
Use the launcher's WSL fallback for the full scientific API. The ChemLab and
minimal job/runtime checks also run natively. The WSL fallback maintains its
Linux virtual environment in `~/.cache/nox-chemistry-hub/venv`; this is a
dependency cache, not a second source checkout.

See [the consolidation report](docs/nox/CONSOLIDATION_2026-11-25.md) for source
inventories, merge decisions, validation and remaining limits. Other guides:

- [Local runtime and job dispatch](docs/RUNTIME_LOCAL.md)
- [Chemistry Hub](apps/chemistry-hub/README.md)
- [GasCalc, Stull and Parr](chemlab/web/gascalc/README.md)
- [Immutable experiment artifacts](chemlab/ARTIFACTS.md)
- [Optional Graphify tooling](docs/dev/GRAPHIFY.md)
- [NMR/FID validation limits](docs/nox/NMR_FID_SPIKE.md)

Remote agents cannot access a private Windows folder. They must use this
repository's consolidated branch, follow the versioned agent instructions,
and return their changes for integration into this working folder. Publication
of the local consolidation is still required before remote agents can fetch it.
