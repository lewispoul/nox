from __future__ import annotations

import os
import re
import shutil
import subprocess
from datetime import datetime, timezone
from importlib import metadata
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel

from api.services.settings import settings


router = APIRouter(prefix="/system", tags=["system"])


class EngineStatus(BaseModel):
    id: str
    name: str
    category: str
    required: bool
    available: bool
    state: str
    version: str | None = None
    path: str | None = None
    detail: str


class EngineSummary(BaseModel):
    available: int
    total: int
    core_ready: bool
    quantum_ready: bool


class EngineStatusResponse(BaseModel):
    checked_at: str
    summary: EngineSummary
    engines: list[EngineStatus]


def _compact_version(output: str) -> str | None:
    lines = [line.strip() for line in output.splitlines() if line.strip()]
    if not lines:
        return None
    version_line = next(
        (line for line in lines if re.search(r"\bversion\b|\bv?\d+\.\d+", line, re.I)),
        lines[0],
    )
    return version_line[:160]


def _executable_status(
    engine_id: str,
    name: str,
    command: str,
    category: str,
    *,
    required: bool = False,
    version_args: tuple[str, ...] = ("--version",),
) -> EngineStatus:
    executable = shutil.which(command)
    if not executable:
        return EngineStatus(
            id=engine_id,
            name=name,
            category=category,
            required=required,
            available=False,
            state="not_installed",
            detail="Not installed in the active Nox runtime.",
        )

    try:
        completed = subprocess.run(
            [executable, *version_args],
            capture_output=True,
            check=False,
            text=True,
            timeout=4,
        )
        output = "\n".join((completed.stdout, completed.stderr)).strip()
        if completed.returncode != 0:
            return EngineStatus(
                id=engine_id,
                name=name,
                category=category,
                required=required,
                available=False,
                state="error",
                version=_compact_version(output),
                path=executable,
                detail=f"Executable found, but its version check returned {completed.returncode}.",
            )
        return EngineStatus(
            id=engine_id,
            name=name,
            category=category,
            required=required,
            available=True,
            state="ready",
            version=_compact_version(output),
            path=executable,
            detail="Executable is available to Nox.",
        )
    except (OSError, subprocess.TimeoutExpired) as exc:
        return EngineStatus(
            id=engine_id,
            name=name,
            category=category,
            required=required,
            available=False,
            state="error",
            path=executable,
            detail=f"Executable could not be checked: {exc}",
        )


def _package_status(
    engine_id: str,
    name: str,
    package: str,
    category: str,
    *,
    required: bool = False,
) -> EngineStatus:
    try:
        version = metadata.version(package)
    except metadata.PackageNotFoundError:
        return EngineStatus(
            id=engine_id,
            name=name,
            category=category,
            required=required,
            available=False,
            state="not_installed",
            detail="Python package is not installed in the active Nox runtime.",
        )
    return EngineStatus(
        id=engine_id,
        name=name,
        category=category,
        required=required,
        available=True,
        state="ready",
        version=version,
        detail="Python package is available to Nox.",
    )


def _chromatography_status() -> EngineStatus:
    try:
        from nox.chromatography.model import model_metadata

        model: dict[str, Any] = model_metadata()
        version = str(
            model.get("model_version")
            or model.get("version")
            or model.get("model", {}).get("version")
            or "bundled"
        )
        return EngineStatus(
            id="chromatography",
            name="Chromatography model",
            category="prediction",
            required=True,
            available=True,
            state="ready",
            version=version,
            detail="The bundled normal-phase silica model loaded successfully.",
        )
    except Exception as exc:  # noqa: BLE001 - health endpoint must report failures
        return EngineStatus(
            id="chromatography",
            name="Chromatography model",
            category="prediction",
            required=True,
            available=False,
            state="error",
            detail=f"The bundled model could not be loaded: {exc}",
        )


def _redis_status() -> EngineStatus:
    redis_url = os.getenv("REDIS_URL", "").strip()
    if not redis_url:
        return EngineStatus(
            id="redis",
            name="Redis job queue",
            category="infrastructure",
            required=False,
            available=False,
            state="not_configured",
            detail="Optional. Jobs currently use the in-process local queue.",
        )

    try:
        import redis

        client = redis.from_url(
            redis_url,
            socket_connect_timeout=0.35,
            socket_timeout=0.35,
        )
        client.ping()
        info = client.info(section="server")
        return EngineStatus(
            id="redis",
            name="Redis job queue",
            category="infrastructure",
            required=False,
            available=True,
            state="ready",
            version=str(info.get("redis_version") or "available"),
            detail="Redis is configured and answered the local health check.",
        )
    except Exception as exc:  # noqa: BLE001 - status should degrade, not fail the API
        return EngineStatus(
            id="redis",
            name="Redis job queue",
            category="infrastructure",
            required=False,
            available=False,
            state="error",
            detail=f"Redis is configured but unavailable: {exc}",
        )


def collect_engine_statuses() -> list[EngineStatus]:
    return [
        _package_status("rdkit", "RDKit", "rdkit", "cheminformatics", required=True),
        _chromatography_status(),
        _executable_status(
            "xtb", "xTB", settings.xtb_bin, "quantum chemistry", required=False
        ),
        _executable_status("crest", "CREST", "crest", "conformer search"),
        _executable_status("psi4", "Psi4", "psi4", "quantum chemistry"),
        _package_status("cantera", "Cantera", "cantera", "thermochemistry"),
        _redis_status(),
    ]


@router.get("/engines", response_model=EngineStatusResponse)
def get_engine_statuses() -> EngineStatusResponse:
    engines = collect_engine_statuses()
    required = [engine for engine in engines if engine.required]
    available = sum(engine.available for engine in engines)
    xtb = next(engine for engine in engines if engine.id == "xtb")
    return EngineStatusResponse(
        checked_at=datetime.now(timezone.utc).isoformat(),
        summary=EngineSummary(
            available=available,
            total=len(engines),
            core_ready=all(engine.available for engine in required),
            quantum_ready=xtb.available,
        ),
        engines=engines,
    )
