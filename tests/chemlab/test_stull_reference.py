from fastapi.testclient import TestClient
import pytest

from chemlab.app import create_app

TOKEN = "local-reference-test-token-123456789"


def test_only_explicit_stull_pdf_is_served(tmp_path, monkeypatch):
    monkeypatch.delenv("CHEMLAB_STULL_PDF", raising=False)
    source = tmp_path / "reference.pdf"
    source.write_bytes(b"%PDF-1.4\nsynthetic reference fixture")
    app = create_app(db_path=tmp_path / "lab.sqlite3", token=TOKEN, stull_pdf_path=source)
    with TestClient(app) as client:
        response = client.get("/ui/gascalc/stull-source.pdf")
        assert response.status_code == 200
        assert response.headers["content-type"] == "application/pdf"
        assert response.content == source.read_bytes()
        assert client.get("/projects").status_code == 401
        assert client.get("/ui/gascalc/another-personal-file.pdf").status_code == 404


def test_no_personal_reference_is_exposed_by_default(tmp_path, monkeypatch):
    monkeypatch.delenv("CHEMLAB_STULL_PDF", raising=False)
    app = create_app(db_path=tmp_path / "lab.sqlite3", token=TOKEN)
    with TestClient(app) as client:
        assert client.get("/ui/gascalc/stull-source.pdf").status_code == 404


def test_missing_configured_pdf_is_explicit_error(tmp_path, monkeypatch):
    monkeypatch.delenv("CHEMLAB_STULL_PDF", raising=False)
    with pytest.raises(RuntimeError, match="Stull PDF was not found"):
        create_app(db_path=tmp_path / "lab.sqlite3", token=TOKEN,
                   stull_pdf_path=tmp_path / "missing.pdf")
