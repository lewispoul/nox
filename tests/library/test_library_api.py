import pytest
from httpx import ASGITransport, AsyncClient

from api.main import app
from api.services import library_store


@pytest.mark.asyncio
async def test_project_molecule_and_spectrum_persist(tmp_path, monkeypatch):
    monkeypatch.setenv("NOX_STATE_DB", str(tmp_path / "library.sqlite3"))
    monkeypatch.setattr(library_store, "_library_singleton", None)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        project_response = await client.post(
            "/library/projects", json={"name": "Aspirin", "description": "Route"}
        )
        assert project_response.status_code == 200
        project_id = project_response.json()["id"]

        molecule_response = await client.post(
            "/library/molecules/import",
            json={
                "project_id": project_id,
                "format": "smiles",
                "content": "CCO Ethanol\nCC(=O)O Acetic acid",
            },
        )
        assert molecule_response.status_code == 200
        assert molecule_response.json()["imported"] == 2
        assert molecule_response.json()["molecules"][0]["molblock_3d"]

        spectrum_response = await client.post(
            "/library/spectra",
            json={
                "project_id": project_id,
                "name": "IR",
                "spectrum_type": "Infrared",
                "x_label": "cm-1",
                "y_label": "A",
                "points": [[4000, 0.1], [1700, 0.9]],
            },
        )
        assert spectrum_response.status_code == 200

        projects = (await client.get("/library/projects")).json()["projects"]
        molecules = (
            await client.get(f"/library/molecules?project_id={project_id}")
        ).json()["molecules"]
        spectra = (
            await client.get(f"/library/spectra?project_id={project_id}")
        ).json()["spectra"]

    assert projects[0]["molecule_count"] == 2
    assert {molecule["formula"] for molecule in molecules} == {"C2H4O2", "C2H6O"}
    assert spectra[0]["points"] == [[4000.0, 0.1], [1700.0, 0.9]]


@pytest.mark.asyncio
async def test_invalid_smiles_is_rejected(tmp_path, monkeypatch):
    monkeypatch.setenv("NOX_STATE_DB", str(tmp_path / "library.sqlite3"))
    monkeypatch.setattr(library_store, "_library_singleton", None)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        project = (await client.post("/library/projects", json={"name": "Test"})).json()
        response = await client.post(
            "/library/molecules/import",
            json={
                "project_id": project["id"],
                "format": "smiles",
                "content": "not-a-smiles",
            },
        )

    assert response.status_code == 422
    assert "Invalid SMILES" in response.json()["detail"]
