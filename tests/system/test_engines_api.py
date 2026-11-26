from __future__ import annotations

import pytest
from httpx import ASGITransport, AsyncClient

from api.main import app
from api.routes import engines as engine_routes


@pytest.mark.asyncio
async def test_engine_status_endpoint_reports_the_full_local_stack(monkeypatch):
    monkeypatch.delenv("REDIS_URL", raising=False)
    monkeypatch.setattr(engine_routes.shutil, "which", lambda command: None)

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/system/engines")

    assert response.status_code == 200
    body = response.json()
    assert body["summary"]["total"] == 7
    assert body["summary"]["core_ready"] is True
    assert {engine["id"] for engine in body["engines"]} == {
        "rdkit",
        "chromatography",
        "xtb",
        "crest",
        "psi4",
        "cantera",
        "redis",
    }
    xtb = next(engine for engine in body["engines"] if engine["id"] == "xtb")
    redis = next(engine for engine in body["engines"] if engine["id"] == "redis")
    assert xtb["state"] == "not_installed"
    assert redis["state"] == "not_configured"


def test_executable_status_reports_version(monkeypatch):
    class Result:
        returncode = 0
        stdout = "xtb version 6.7.1\n"
        stderr = ""

    monkeypatch.setattr(engine_routes.shutil, "which", lambda command: "/opt/xtb")
    monkeypatch.setattr(
        engine_routes.subprocess, "run", lambda *args, **kwargs: Result()
    )

    status = engine_routes._executable_status("xtb", "xTB", "xtb", "quantum chemistry")

    assert status.available is True
    assert status.state == "ready"
    assert status.version == "xtb version 6.7.1"
    assert status.path == "/opt/xtb"
