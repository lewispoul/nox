from __future__ import annotations

from fastapi import APIRouter, HTTPException

from api.schemas.chromatography import ChromatographyRequest
from nox.chromatography.model import ChromatographyModelUnavailable, model_metadata
from nox.chromatography.optimizer import optimize_eluent


router = APIRouter(prefix="/predict/chromatography/v1", tags=["chromatography"])


@router.get("/model")
def get_chromatography_model():
    try:
        return model_metadata()
    except ChromatographyModelUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("")
def predict_chromatography(body: ChromatographyRequest):
    try:
        return optimize_eluent(
            compounds=[compound.model_dump() for compound in body.compounds],
            target_index=body.target_index,
            observations=[
                observation.model_dump() for observation in body.observations
            ],
            target_rf_low=body.target_rf_low,
            target_rf_high=body.target_rf_high,
        )
    except ChromatographyModelUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
