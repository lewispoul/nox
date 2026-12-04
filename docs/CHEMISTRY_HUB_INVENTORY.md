# Nox / Chemistry Hub inventory

This document describes what is present in the consolidated Codex project. The source of truth for the user interface is `apps/chemistry-hub`; the FastAPI service and scientific engines remain at the Nox repository root.

## Active backend surface

### API and local runtime

- FastAPI application in `api/main.py`, with local CORS restricted by default to `127.0.0.1:3000` and `localhost:3000`.
- `GET /health` for launcher and service checks.
- Local launcher at `Open Chemistry Hub.cmd` and `apps/chemistry-hub/Start Chemistry Hub.ps1`.
- Native Windows Python is used when its RDKit libraries pass a startup probe. When Windows application-control policy blocks those libraries, the launcher builds or reuses an isolated WSL runtime and still executes the source from this Nox checkout.
- `requirements-all.txt` is the complete developer installation entry point. `requirements.txt` remains the production/API set; `dev-requirements.txt` contains tests and quality tools; `requirements-phase2.txt` contains the broader Phase 2 services.

### Scientific endpoints and engines

- **Chromatography** — `GET /predict/chromatography/v1/model` and `POST /predict/chromatography/v1`.
  - RDKit molecular descriptors and fingerprints.
  - Extra Trees TLC model stored with metadata under `nox/chromatography/models`.
  - Three normal-phase silica eluent families.
  - Ranked recommendations, predicted Rf, uncertainty, similarity/applicability, column-volume separation, provisional gradient, and measured-TLC recalibration.
- **XTB jobs** — job schema, XTB runner, JSON parser, energy/orbital/dipole extraction, and optional HOMO/LUMO cube artifacts. Real execution requires the external `xtb` binary.
- **Psi4 jobs** — job schema and worker integration for Psi4 calculations. Real execution requires a functioning Psi4 installation.
- **Velocity of detonation** — `/predict/vod` exposes the Kamlet–Jacobs empirical correlation. Older illustrative baselines are disabled unless explicitly requested and are labelled unvalidated.
- **CJ calculation** — `/predict/cj` queues a Cantera-oriented CJ job, but the production CJ solver is still a placeholder. Hermetic test values are explicitly test-only.

### Jobs, artifacts and orchestration

- `POST /jobs`, `/jobs/simple`, status, wait/polling and artifacts endpoints.
- In-memory job store for a single local process and Redis-backed store when `REDIS_URL` is configured.
- Dramatiq worker with echo, XTB, Psi4 and CJ dispatch.
- Job result bundles with scalars, series and file artifacts.
- Local job directories and cube-generation helpers.
- Rule-based `/agent/run`, `/agent/ask`, and `/agent/state/{job_id}` intent routing for XTB, Psi4 and CJ. The conversational history is currently process-local, not durable agent memory.

### Present but not active in the main application

- Authentication/RBAC routes, JWT utilities and user models exist under `auth/`, but the auth router is not mounted by `api/main.py`.
- Distributed session/database managers, Kubernetes, monitoring, deployment and Redis-cluster material exist, but they are not part of the default local Chemistry Hub startup path.
- SSE, OAuth/database schemas and some dashboard material are scaffolding rather than complete user-facing workflows.

## Active frontend surface

- **Overview** — local/private positioning and direct entry points into the main tools.
- **System status** — live availability and version reporting for RDKit, the chromatography model, xTB, CREST, Psi4, Cantera and Redis.
- **Calculations** — real local GFN0/1/2-xTB submission from XYZ coordinates, optional geometry optimization, current-session job history, scalar results and recorded artifact inventory.
- **Chromatography copilot** — bundled Ketcher reaction editor, manual SMILES fallback, two-to-eight compound review, roles and target selection, target Rf window, ranked TLC systems, TLC plate visualization, uncertainty, confidence, similarity, flash-gradient suggestion and one-point TLC recalibration.
- **Periodic table** — all 118 elements, searchable by name, symbol or atomic number, with mass, group, period, family and standard state.
- **Calculator library** — 56 calculators spanning stoichiometry, solutions, reactions, physical chemistry, acid–base chemistry, analytical chemistry, thermodynamics, kinetics, electrochemistry, spectroscopy, computational chemistry and lab operations. Recent results are stored locally in the browser.
- **Solvent desk** — 18 common solvents, four sortable properties, polarity chart, formula/boiling/freezing/vapor-pressure/miscibility table, and eight common normal-phase eluent starting systems.
- **Lab tools** — pressure and temperature conversions, core constants and safety reminder.
- Responsive Nox blue/indigo visual language and local static server at `127.0.0.1:3000`.

## Known boundaries

- The chromatography model is a scouting model for normal-phase silica, not a validated experimental result.
- XTB, Psi4, Cantera and other external scientific engines need their own tested installations and explicit availability reporting.
- The calculation dashboard currently covers xTB jobs in the active API session. It does not yet provide persistent projects/samples, batch molecule tables, a 3D viewer or spectra viewer.
- Authentication, multi-user persistence and distributed deployment should not be described as active until their routers, migrations and end-to-end tests are wired into the default application.
- Calculation provenance must remain explicit: input structure, charge, multiplicity, method, basis, solvent model, engine version, executable hash, timestamps and output artifacts.
