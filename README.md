# NOx — assistant modulaire de laboratoire

Le projet principal est **NOx**. Le pilote laboratoire ChemLab, GasCalc et la
preuve RMN/FID sont des modules de ce projet.

- [Plan des travaux et branches](docs/nox/WORK_PLAN.md)
- [Lancer le pilote local et son interface](docs/nox/RUN_LOCAL.md)
- [Validation du lot courant](docs/nox/VALIDATION.md)
- [Preuve FID et limites de licence/traitement](docs/nox/NMR_FID_SPIKE.md)

La documentation historique ci-dessous décrit d'autres étapes de NOX; ses
affirmations de maturité ne constituent pas une validation du lot courant.

---

# NOX API

Developer tooling: [local code knowledge graph with Graphify](docs/dev/GRAPHIFY.md).

A secure, sandboxed execution platform built on **FastAPI** for autonomous computational chemistry workflows.

## 🚀 Overview

NOX API combines secure Python/shell execution with advanced AI agent capabilities, designed for computational chemistry research and automation.

**Key Features:**
- 🤖 **NOX Agent**: Autonomous coding system with file operations and LLM integration
- ⚗️ **XTB Integration**: Quantum chemistry computation workflows with JSON parsing
- 🧪 **Chromatography Scouting**: Structure-based normal-phase TLC retention and eluent ranking with uncertainty and experimental recalibration
- 🔒 **Secure Execution**: Sandboxed environment with comprehensive safety guardrails
- 📊 **Job Management**: Asynchronous task processing with state tracking
- 🔑 **OAuth2 + IAM**: Advanced authentication and role-based access control

## 📚 Documentation

- [Documentation index](./docs/README.md)
- [Local runtime guide](./docs/RUNTIME_LOCAL.md)
- [Outdated files and migration guide](./docs/OUTDATED_FILES.md)
- [Deployment guides](./docs/deployment-guides/)

**Quick Start:**
- 📖 **[Documentation Index](./docs/INDEX.md)** - Complete documentation overview
- ⭐ **[NEXT STEPS GUIDE](./NEXT_STEPS_GUIDE.md)** - **NEW!** Prioritized roadmap and action items
- 🎯 **[Repository Status](./docs/REPOSITORY_STATUS_SUMMARY.md)** - Current project status
- 📋 **[Latest Session Summary](./docs/SESSION_SUMMARY_2026-01-26.md)** - Recent achievements
- 🚀 **[Deployment Guides](./docs/deployment-guides/)** - Production setup instructions

**Recent Major Achievements (January 2026):**
- ✅ **Documentation Consolidation** - Organized all docs with active/legacy separation
- ✅ **Repository Hygiene** - Cleaned up outdated and duplicate files
- ✅ **IAM 2.0 Integration** - Advanced authentication and role-based access control
- ✅ **Agent System Enhancement** - Improved autonomous coding capabilities
- ✅ **API Stability** - Secure execution platform with comprehensive safeguards
## Private local runtime (WSL / Linux, Python 3.12)

```bash
bash scripts/run_local.sh
```

This creates `.venv-local`, installs the pinned minimal runtime and starts the API
on `127.0.0.1:8080`. It disables chromatography in this profile; the full API
configuration and existing scientific dependencies remain available separately.

Prerequisites:

- Python 3.12 and `python3.12-venv`
- Redis is optional for the basic local API
- xTB/Psi4 executables are not required for the synthetic smoke test

Install Python 3.12 on Debian/Ubuntu when it is missing:

```bash
sudo apt-get update
sudo apt-get install -y python3.12 python3.12-venv
bash scripts/run_local.sh
```

The launcher creates or updates `.venv-local` automatically. If `requirements-local.lock`
changes, rerun the launcher; it detects the lock digest and reinstalls dependencies.

Run synthetic end-to-end checks with automatic cleanup:

# Run the private local API
python -m uvicorn api.main:app --host 127.0.0.1 --port 8080
```

### Local Chemistry Hub

The unified repository includes the Windows/local-browser interface in
[`apps/chemistry-hub`](./apps/chemistry-hub). After installing the Python and
Node dependencies and building the interface, double-click
`Open Chemistry Hub.cmd` at the repository root. The launcher starts both the
Nox API and Chemistry Hub from this repository; it does not require OpenClaw or
the former WSL checkout.
```bash
bash scripts/run_local.sh smoke
bash scripts/run_local.sh smoke --redis-server /usr/bin/redis-server
```

The Redis check starts its own loopback instance on a temporary port and verifies
queued work, worker/API restarts, AOF persistence and reconnection. It does not
use an existing Redis instance. See [the runtime guide](docs/RUNTIME_LOCAL.md)
for configuration and limitations.

## 🧪 Tests

```bash
.venv/bin/python -m pytest -q
bash scripts/run_local.sh smoke
```

The development virtualenv currently contains the test dependencies. The full suite
and the local smoke test are the supported validation commands.

### Chromatography endpoint

`POST /predict/chromatography/v1` accepts two to eight named SMILES structures, a target index, an optional target Rf window, and optional measured TLC points. It returns ranked hexanes/ethyl acetate, DCM/methanol, and hexanes/diethyl ether scouting conditions for normal-phase silica.

The model reports holdout error, nearest-training-structure similarity, prediction uncertainty, and limitations. Treat the result as a first-TLC recommendation, not as a validated purification method. The Apache-2.0 dataset source and model provenance are recorded in [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).

## 🎯 Architecture

- **`/api`** - FastAPI application with REST endpoints
- **`/agent`** - NOX Agent system with autonomous coding capabilities  
- **`/nox`** - Core computation modules (XTB, parsers, runners)
- **`/apps/chemistry-hub`** - Local Nox interface, reaction editor, calculators, solvent references, and chromatography workflow
- **`/tests`** - Comprehensive test suite with async testing
- **`/docs`** - Complete documentation library (91+ files)
- **`/docs-interactive`** - Interactive documentation website (Next.js)

## 📊 Current Status

**Development Phase:** Advanced autonomous agent integration with production-ready systems.

For detailed status, see [Repository Status](./docs/REPOSITORY_STATUS_SUMMARY.md).

## 🤝 Contributing

1. Review the [Documentation Index](./docs/INDEX.md) for project context
2. Check [Repository Status](./docs/REPOSITORY_STATUS_SUMMARY.md) for active development areas
3. Follow the development protocols in [.copilot-instructions.md](./.copilot-instructions.md)

## 🔒 Security & Safety

NOX API implements comprehensive security measures:
- Sandboxed execution environments with path restrictions
- Bearer token authentication with configurable permissions
- File operation allowlists and size limits
- Comprehensive audit logging and monitoring

## 📄 License

See LICENSE file for details.

---

*For the most current information, always refer to the organized documentation in [`docs/`](./docs/).*

## ChemLab Assistant local pilot

An isolated, simulation-only laboratory prototype is available in
[`chemlab/`](chemlab/README.md): device registry, durable observations, draft notes,
inventory arithmetic, and a local `thesis_ai` JSONL literature-export bridge.
Run `python -m chemlab.demo` after installing the documented dependencies.
# NOX API

A secure, sandboxed execution platform built on **FastAPI** for autonomous computational chemistry workflows.

## 🚀 Overview

NOX API combines secure Python/shell execution with advanced AI agent capabilities, designed for computational chemistry research and automation.

**Key Features:**
- 🤖 **NOX Agent**: Autonomous coding system with file operations and LLM integration
- ⚗️ **XTB Integration**: Quantum chemistry computation workflows with JSON parsing
- 🧪 **Chromatography Scouting**: Structure-based normal-phase TLC retention and eluent ranking with uncertainty and experimental recalibration
- 🔒 **Secure Execution**: Sandboxed environment with comprehensive safety guardrails
- 📊 **Job Management**: Asynchronous task processing with state tracking
- 🔑 **OAuth2 + IAM**: Advanced authentication and role-based access control

## 📚 Documentation

All documentation has been comprehensively organized in the [`docs/`](./docs/) directory.

**Quick Start:**
- 📖 **[Documentation Index](./docs/INDEX.md)** - Complete documentation overview
- ⭐ **[NEXT STEPS GUIDE](./NEXT_STEPS_GUIDE.md)** - **NEW!** Prioritized roadmap and action items
- 🎯 **[Repository Status](./docs/REPOSITORY_STATUS_SUMMARY.md)** - Current project status
- 📋 **[Latest Session Summary](./docs/SESSION_SUMMARY_2026-01-26.md)** - Recent achievements
- 🚀 **[Deployment Guides](./docs/deployment-guides/)** - Production setup instructions

**Recent Major Achievements (January 2026):**
- ✅ **Documentation Consolidation** - Organized all docs with active/legacy separation
- ✅ **Repository Hygiene** - Cleaned up outdated and duplicate files
- ✅ **IAM 2.0 Integration** - Advanced authentication and role-based access control
- ✅ **Agent System Enhancement** - Improved autonomous coding capabilities
- ✅ **API Stability** - Secure execution platform with comprehensive safeguards

## 🛠️ Quick Setup

```bash
# Clone the repository
git clone https://github.com/lewispoul/nox.git
cd nox

# Install the complete local/developer suite
pip install -r requirements-all.txt

# For the API runtime only, use requirements.txt instead

# Run the private local API
python -m uvicorn api.main:app --host 127.0.0.1 --port 8080
```

### Local Chemistry Hub

The unified repository includes the Windows/local-browser interface in
[`apps/chemistry-hub`](./apps/chemistry-hub). After installing the Python and
Node dependencies and building the interface, double-click
`Open Chemistry Hub.cmd` at the repository root. The launcher starts both the
Nox API and Chemistry Hub from this repository; it does not require OpenClaw or
the former WSL checkout. The **System** page reports which local scientific
engines are ready, and the **Calculations** page runs and records real local
GFN-xTB jobs when xTB is installed.

See the [backend/frontend inventory](./docs/CHEMISTRY_HUB_INVENTORY.md) for the
active surface and known limits, and the [chemistry-suite roadmap](./docs/CHEMISTRY_SUITE_ROADMAP.md)
for prioritized cheminformatics and computational-chemistry additions.

### Chromatography endpoint

`POST /predict/chromatography/v1` accepts two to eight named SMILES structures, a target index, an optional target Rf window, and optional measured TLC points. It returns ranked hexanes/ethyl acetate, DCM/methanol, and hexanes/diethyl ether scouting conditions for normal-phase silica.

The model reports holdout error, nearest-training-structure similarity, prediction uncertainty, and limitations. Treat the result as a first-TLC recommendation, not as a validated purification method. The Apache-2.0 dataset source and model provenance are recorded in [`THIRD_PARTY_NOTICES.md`](./THIRD_PARTY_NOTICES.md).

## 🎯 Architecture

- **`/api`** - FastAPI application with REST endpoints
- **`/agent`** - NOX Agent system with autonomous coding capabilities  
- **`/nox`** - Core computation modules (XTB, parsers, runners)
- **`/apps/chemistry-hub`** - Local Nox interface, reaction editor, calculators, solvent references, and chromatography workflow
- **`/tests`** - Comprehensive test suite with async testing
- **`/docs`** - Complete documentation library (91+ files)
- **`/docs-interactive`** - Interactive documentation website (Next.js)

## 📊 Current Status

**Development Phase:** Advanced autonomous agent integration with production-ready systems.

For detailed status, see [Repository Status](./docs/REPOSITORY_STATUS_SUMMARY.md).

## 🤝 Contributing

1. Review the [Documentation Index](./docs/INDEX.md) for project context
2. Check [Repository Status](./docs/REPOSITORY_STATUS_SUMMARY.md) for active development areas
3. Follow the development protocols in [.copilot-instructions.md](./.copilot-instructions.md)

## 🔒 Security & Safety

NOX API implements comprehensive security measures:
- Sandboxed execution environments with path restrictions
- Bearer token authentication with configurable permissions
- File operation allowlists and size limits
- Comprehensive audit logging and monitoring

## 📄 License

See LICENSE file for details.

---

*For the most current information, always refer to the organized documentation in [`docs/`](./docs/).*
