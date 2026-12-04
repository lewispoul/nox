# Nox and Chemistry Hub consolidation

Date: 2026-08-19

## Result

Nox and Chemistry Hub now share one repository. The local browser application is
stored in `apps/chemistry-hub`, while the FastAPI service, chromatography model,
scientific runners, and predictors remain in the repository root.

The Windows launcher resolves both services from this repository. It no longer
depends on OpenClaw, the former shared-project directory, or the WSL checkout.

## Preserved sources

The migration was performed on branch `codex/consolidate-chemistry-hub`. The
original OpenClaw and WSL source directories were read but not modified.

- Starting Codex snapshot: commit `54f063a`
- Imported WSL branch head: commit `49a783b`
- WSL working changes: 11 modified files and 12 new files
- Trained model: `nox/chromatography/models/tlc_rf_extra_trees.joblib`
- Model metadata: `nox/chromatography/models/tlc_rf_extra_trees.metadata.json`

The 44 apparent changes in the Windows snapshot were executable-bit differences,
not content changes. Git is configured locally to ignore Unix file-mode changes
on this Windows checkout. Three OpenClaw path-probe text files were preserved in
the project-level `.migration/legacy-openclaw-probes` folder rather than added to
the Nox source tree.

## Local layout

```text
nox/
  api/                         FastAPI service
  nox/chromatography/          TLC model and optimizer
  tests/chromatography/        Model and API tests
  apps/chemistry-hub/          Local React/Vite interface
  Open Chemistry Hub.cmd       One-click Windows launcher
```

## Recreated environments

- Python 3.12 virtual environment: `.venv`
- Python packages: `requirements.txt` and `dev-requirements.txt`
- Node packages: `apps/chemistry-hub/package-lock.json`

Generated environments, caches, and frontend build output are intentionally
ignored by Git and can be recreated from the declared dependency files.

## Verification

- Nox tests: 73 passed, 2 skipped
- Chromatography tests: 4 passed within the Nox suite
- Migrated Python files: Black and flake8 passed
- Chemistry Hub TypeScript check: passed
- Chemistry Hub ESLint check: passed
- Chemistry Hub production build: passed
- Chemistry Hub artifact tests: 3 passed
- Production dependency audit: 0 vulnerabilities
- Live Nox health endpoint: HTTP 200
- Live Chemistry Hub page: HTTP 200
- Live model: `nox-tlc-rf-1.0.0`
- Live prediction: five ranked recommendations returned with local CORS enabled

Repository-wide Black formatting still reports pre-existing formatting drift in
legacy and unrelated historical modules. Those files were not mechanically
reformatted during this migration because doing so would obscure the functional
changes. The migrated and modified Python files pass both Black and flake8.
