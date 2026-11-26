from __future__ import annotations

import csv
import json
import os
from pathlib import Path
from typing import Any, Dict


class CJNotAvailable(RuntimeError):
    """Raised when a CJ calculation cannot be performed."""


def _has_cantera() -> bool:
    try:
        import importlib

        importlib.import_module("cantera")
        return True
    except Exception:
        return False


def _hermetic_enabled() -> bool:
    return os.getenv("NOX_HERMETIC_CHEMISTRY", "").strip().lower() in {
        "1",
        "true",
        "yes",
        "on",
    }


def run_cj(job_dir: Path, request: Dict[str, Any]) -> Dict[str, Any]:
    """Run a Chapman–Jouguet detonation calculation (scaffold).

    The real implementation requires Cantera and thermochemical datasets. This
    scaffold records traceable inputs when Cantera is available and leaves a
    hook for a proper CJ solve. Deterministic fake values are available only
    when ``NOX_HERMETIC_CHEMISTRY=1`` is explicitly enabled for tests.
    """
    job_dir.mkdir(parents=True, exist_ok=True)

    if not _has_cantera():
        if not _hermetic_enabled():
            raise CJNotAvailable(
                "Cantera is not installed, so no CJ calculation was performed. "
                "Set NOX_HERMETIC_CHEMISTRY=1 only in tests that require "
                "deterministic placeholder output."
            )
        # Hermetic fallback: deterministic Pcj/Tcj values with CSV artifact
        pcj = 2.0e9
        tcj = 3000.0
        dcj = 8000.0
        csv_path = job_dir / "cj_results.csv"
        job_dir.mkdir(parents=True, exist_ok=True)
        with csv_path.open("w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f)
            writer.writerow(["Pcj_Pa", "Tcj_K", "Dcj_m_per_s"])
            writer.writerow([pcj, tcj, dcj])

        return {
            "scalars": {"Pcj_Pa": pcj, "Tcj_K": tcj, "Dcj_m_per_s": dcj},
            "series": {},
            "artifacts": [
                {
                    "name": csv_path.name,
                    "path": str(csv_path),
                    "mime": "text/csv",
                    "size": csv_path.stat().st_size,
                }
            ],
            "returncode": 0,
            "available": False,
            "hermetic": True,
            "message": "TEST-ONLY hermetic CJ placeholder; not a calculated result",
        }

    # Placeholder structure for future implementation
    # Extract minimal inputs for logging
    reactants = request.get("reactants", {})
    T0 = float(request.get("T0", 298.15))
    P0 = float(request.get("P0", 101325.0))

    # Record input for traceability
    (job_dir / "cj_request.json").write_text(
        json.dumps({"reactants": reactants, "T0": T0, "P0": P0}, indent=2),
        encoding="utf-8",
    )

    # TODO: Implement CJ via Cantera (Gibbs minimization at sonic condition)
    # For now, signal unimplemented but available
    return {
        "scalars": {},
        "series": {},
        "artifacts": [
            {
                "name": "cj_request.json",
                "path": str(job_dir / "cj_request.json"),
                "mime": "application/json",
                "size": (job_dir / "cj_request.json").stat().st_size,
            }
        ],
        "returncode": 1,
        "available": True,
        "message": "CJ calculation not yet implemented",
    }
