from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, model_validator


class ChromatographyCompound(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    smiles: str = Field(min_length=1, max_length=1000)
    role: Literal["reactant", "product", "impurity", "unknown"] = "unknown"


class TLCObservation(BaseModel):
    compound_name: str
    family: Literal["hexane_ethyl_acetate", "dcm_methanol", "hexane_diethyl_ether"]
    strong_fraction: float = Field(ge=0.0, le=1.0)
    rf: float = Field(gt=0.0, lt=1.0)


class ChromatographyRequest(BaseModel):
    compounds: list[ChromatographyCompound] = Field(min_length=2, max_length=8)
    target_index: int = Field(default=0, ge=0)
    observations: list[TLCObservation] = Field(default_factory=list, max_length=40)
    target_rf_low: float = Field(default=0.15, ge=0.05, le=0.7)
    target_rf_high: float = Field(default=0.35, ge=0.1, le=0.8)

    @model_validator(mode="after")
    def validate_request(self):
        if self.target_index >= len(self.compounds):
            raise ValueError("target_index is outside the compound list")
        if self.target_rf_low >= self.target_rf_high:
            raise ValueError("target_rf_low must be below target_rf_high")
        return self
