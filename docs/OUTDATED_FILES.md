# NOX repository cleanup and migration status

This document identifies launch and deployment files that are obsolete, historical,
or retained only for compatibility. The reproducible local workflow is the source
of truth:

```bash
bash scripts/run_local.sh
bash scripts/run_local.sh smoke
```

## Current files

| File | Purpose |
|---|---|
| `scripts/run_local.sh` | Create/update `.venv-local` and start NOX or run synthetic checks |
| `scripts/local_runtime.py` | Private API, worker, and smoke-test launcher |
| `requirements-local.lock` | Pinned dependencies for the minimal Python 3.12 runtime |
| `docs/RUNTIME_LOCAL.md` | Local runtime behavior and Redis/API/worker usage |
| `Makefile` | Thin compatibility layer for tests and the local launcher |

## Removed legacy launchers

The following files were removed because they contain old machine paths, old ports,
legacy workers, embedded credentials, or duplicate API implementations:

- `run_nox.sh`
- `scripts/nox_bg.sh`
- `scripts/nox_bootstrap.sh`
- `scripts/install_nox.sh`
- `scripts/start_api_bg.sh`
- `scripts/start_worker_bg.sh`
- `scripts/stop_api_bg.sh`
- `scripts/stop_worker_bg.sh`
- `scripts/check_nox.sh`

Do not restore these files or copy their `/home/lppou*`, `/home/nox/nox`, port 8082,
`nox-env`, `api.routes.jobs`, or embedded-token patterns into the current setup.

## Legacy files that remain

- `scripts/dev.sh` is not a replacement for `scripts/run_local.sh`.
- `scripts/noxctl` depends on `/etc/default/nox-api` and the legacy systemd deployment.
- `Makefile` legacy targets are compatibility wrappers, not production installers.
- `archive/`, `docs/legacy/`, and the old progress reports are historical references.
- `docs-interactive/README.md`, some deployment documentation, and Docker Compose files
  may describe older ports or infrastructure. Use `scripts/run_local.sh` and
  `docs/RUNTIME_LOCAL.md` unless a file is explicitly marked for deployment.

## Security cleanup

Searches should not contain real API tokens, passwords, or private machine paths.
Use environment variables and a secret manager instead. Never commit tokens to
`run_nox.sh`, installer scripts, systemd units, Docker Compose files, or test fixtures.

## Validation

Supported validation commands:

```bash
.venv/bin/python -m pytest -q
bash scripts/run_local.sh smoke
bash scripts/run_local.sh smoke --redis-server /usr/bin/redis-server
```
