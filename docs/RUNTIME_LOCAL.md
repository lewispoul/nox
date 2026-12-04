# Local runtime and job dispatch

This runbook describes the active `api.main:app` application. Older OAuth2,
multi-node and deployment documents describe other configurations and do not
establish the protections of this entry point.

## Start a private local API

Use the repository's Python environment and installed requirements:

```sh
JOBS_FORCE_LOCAL=1 python -m uvicorn api.main:app --host 127.0.0.1 --port 8080
```

`nox_api:app` and `nox_api.main:app` are compatibility aliases for the same app.
Missing dependencies must raise their actual import error.

Check `GET /health`. `/metrics` is not implemented by this application.
The active routes do not enforce authentication. Bind to loopback for private
development; a shared deployment requires its own tested access controls.
The Dockerfile listens on all container interfaces; it does not add authentication.
The older production Compose stack still requires a separate review, including
its healthcheck, Redis credentials, worker wiring and scientific dependencies.

## Select an execution mode

| Configuration | Storage | Dispatch |
|---|---|---|
| `JOBS_FORCE_LOCAL=1`, `true` or `yes` | Process memory | Local thread, even if `REDIS_URL` is set |
| No force-local override and no `REDIS_URL` | Process memory | Local thread |
| Local dispatch with `NOX_JOBS_STORE=sqlite` | SQLite at `NOX_STATE_DB` | Local thread; completed jobs survive restart |
| No force-local override and `REDIS_URL` set | Redis | Dramatiq worker |

An explicit `JOBS_FORCE_LOCAL=false` overrides the settings object's force-local
value. When the variable is absent, `settings.jobs_force_local` applies.
Redis selection remains based on the `REDIS_URL` environment variable; the
default `settings.redis_url` does not implicitly enable a broker.
Set these variables before starting API and worker processes. Runtime switching
creates a new store and does not migrate existing jobs. Memory jobs disappear
on process restart and are not shared among multiple API workers.

After an enqueue exception, the job is marked `failed` with `Job dispatch failed`.
It is never executed automatically on the API host. An exception may occur after
the broker accepted a message, so this state does not prove that a worker will
never receive it. Reconcile uncertain delivery before retrying. Durable outbox,
idempotent execution and restart recovery are separate follow-up work.

Raw jobs expose `queued/running/done/failed`; the status endpoint maps these to
`pending/running/completed/failed`. Preserve these public mappings until clients
are migrated explicitly.

## Regression checks

```sh
python -m pytest -q tests/unit/test_runtime_contract.py tests/jobs/test_jobs_api.py
```

The runtime contract tests use synthetic jobs, FakeRedis and a simulated broker.
They do not validate real instruments or deployment infrastructure.


## Reproducible minimal profile (Python 3.12)

```sh
bash scripts/run_local.sh                 # install if needed, then serve
bash scripts/run_local.sh smoke           # local synthetic job, then cleanup
bash scripts/run_local.sh smoke --redis-server /usr/bin/redis-server
```

The lock file `requirements-local.lock` pins the 16 dependencies used by the
minimal API/job profile. The launcher creates `.venv-local` and installs when
the lock changes. Override `NOX_LOCAL_VENV` to choose a different environment;
`NOX_LOCAL_PYTHON` selects the Python 3.12 executable used to create it.
The environment version is checked on each launch. No system service is installed.

The launcher sets `NOX_ENABLE_CHROMATOGRAPHY=0`, `NOX_ENABLE_LIBRARY=0`, `IAM_USE_REMOTE=false` and an
explicit local/broker choice. Direct `api.main:app` startup retains chromatography
by default; set `NOX_ENABLE_CHROMATOGRAPHY=0` to disable its routes and imports.
The minimal lock does not provide xTB/Psi4 executables or a scientific validation.

For separate API and worker processes using an explicitly configured Redis:

```sh
bash scripts/run_local.sh serve --redis-url redis://127.0.0.1:6379/0
bash scripts/run_local.sh worker --redis-url redis://127.0.0.1:6379/0
```

The isolated Redis smoke check selects temporary ports and directories, starts
Redis with AOF persistence and starts/stops its own API/worker processes. It
checks queued work without a worker, API/worker restart, Redis restart and
reconnection. It sends only synthetic echo jobs and cleans up its processes.
A Redis outage currently appears as HTTP 500; structured 503/readiness responses
are follow-up work. These checks do not establish exactly-once delivery.

From Windows PowerShell for this checkout:

```powershell
wsl --cd /mnt/c/Users/pouli/source/nox bash scripts/run_local.sh
```
