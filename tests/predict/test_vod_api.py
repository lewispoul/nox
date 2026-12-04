import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from api.routes.predict import router as predict_router


@pytest.mark.asyncio
async def test_predict_vod_returns_only_validated_model_by_default():
    app = FastAPI()
    app.include_router(predict_router)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        payload = {
            "rho_g_cc": 1.7,
            "N": 0.02,
            "M": 25.0,
            "Q_cal_g": 1000.0,
            "OB": -10.0,
            "Q_MJ_kg": 4.2,
        }
        r = await client.post("/predict/vod", json=payload)
        assert r.status_code == 200
        data = r.json()
        assert "models" in data and isinstance(data["models"], dict)
        assert set(data["models"]) == {"kamlet_jacobs"}
        assert data["models"]["kamlet_jacobs"]["VoD_km_s"] == pytest.approx(
            5.7654, rel=1e-3
        )
        assert data["models"]["kamlet_jacobs"]["status"] == (
            "empirical_literature_correlation"
        )


@pytest.mark.asyncio
async def test_predict_vod_labels_explicit_legacy_opt_in():
    app = FastAPI()
    app.include_router(predict_router)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.post(
            "/predict/vod",
            json={
                "rho_g_cc": 1.7,
                "OB": -10.0,
                "Q_MJ_kg": 4.2,
                "include_unvalidated_baselines": True,
            },
        )

    assert response.status_code == 200
    models = response.json()["models"]
    assert set(models) == {"legacy_linear_placeholder", "legacy_ml_placeholder"}
    assert all(
        model["status"] == "unvalidated_placeholder" for model in models.values()
    )
