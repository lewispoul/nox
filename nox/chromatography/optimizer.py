from __future__ import annotations

import math
from collections import defaultdict
from typing import Any

import numpy as np

from .model import SYSTEMS, model_metadata, predict_curve


def _logit(value: float) -> float:
    bounded = min(0.995, max(0.005, value))
    return math.log(bounded / (1.0 - bounded))


def _sigmoid(value: float) -> float:
    return 1.0 / (1.0 + math.exp(-value))


def _calibration_offsets(
    compounds: list[dict[str, Any]], observations: list[dict[str, Any]]
) -> dict[tuple[str, str], float]:
    by_key: dict[tuple[str, str], list[float]] = defaultdict(list)
    names = {compound["name"]: compound for compound in compounds}
    for observation in observations:
        name = observation["compound_name"]
        family = observation["family"]
        if name not in names:
            raise ValueError(f"Observation refers to unknown compound: {name}")
        predicted = predict_curve(
            names[name]["smiles"], family, [float(observation["strong_fraction"])]
        )["rf"][0]
        by_key[(name, family)].append(
            _logit(float(observation["rf"])) - _logit(predicted)
        )
    return {key: float(np.mean(values)) for key, values in by_key.items()}


def _target_fit(rf: float, low: float, high: float) -> float:
    if low <= rf <= high:
        midpoint = (low + high) / 2
        width = max((high - low) / 2, 0.01)
        return 1.0 - 0.12 * min(1.0, abs(rf - midpoint) / width)
    distance = low - rf if rf < low else rf - high
    return math.exp(-9.0 * distance)


def _confidence_number(label: str) -> float:
    return {"high": 1.0, "medium": 0.68, "low": 0.32}[label]


def optimize_eluent(
    compounds: list[dict[str, Any]],
    target_index: int,
    observations: list[dict[str, Any]] | None = None,
    target_rf_low: float = 0.15,
    target_rf_high: float = 0.35,
) -> dict[str, Any]:
    if not 2 <= len(compounds) <= 8:
        raise ValueError("Provide between 2 and 8 compounds")
    if not 0 <= target_index < len(compounds):
        raise ValueError("target_index is outside the compound list")
    if not 0.05 <= target_rf_low < target_rf_high <= 0.8:
        raise ValueError("Target Rf window is invalid")

    normalized: list[dict[str, Any]] = []
    seen_names: set[str] = set()
    for index, compound in enumerate(compounds):
        name = str(compound.get("name") or f"Compound {index + 1}").strip()
        if name in seen_names:
            raise ValueError(f"Compound names must be unique: {name}")
        seen_names.add(name)
        normalized.append(
            {
                "name": name,
                "smiles": str(compound["smiles"]),
                "role": compound.get("role", "unknown"),
            }
        )

    observations = observations or []
    offsets = _calibration_offsets(normalized, observations)
    candidates: list[dict[str, Any]] = []

    for family, system in SYSTEMS.items():
        ratios = system["ratios"]
        fractions = [fraction for _, fraction in ratios]
        curves = []
        for compound in normalized:
            curve = predict_curve(compound["smiles"], family, fractions)
            offset = offsets.get((compound["name"], family), 0.0)
            if offset:
                corrected = [_sigmoid(_logit(rf) + offset) for rf in curve["rf"]]
                curve["rf"] = np.maximum.accumulate(corrected).tolist()
                curve["calibrated"] = True
            else:
                curve["calibrated"] = False
            curves.append(curve)

        for ratio_index, (ratio_label, strong_fraction) in enumerate(ratios):
            predictions = []
            for compound, curve in zip(normalized, curves, strict=True):
                rf = float(curve["rf"][ratio_index])
                predictions.append(
                    {
                        "name": compound["name"],
                        "role": compound["role"],
                        "smiles": curve["canonical_smiles"],
                        "rf": round(rf, 4),
                        "rf_uncertainty": round(
                            float(curve["uncertainty"][ratio_index]), 4
                        ),
                        "column_volumes": round(1.0 / max(rf, 0.01), 2),
                        "confidence": curve["confidence"],
                        "nearest_training_similarity": round(
                            float(curve["nearest_training_similarity"]), 3
                        ),
                        "calibrated": bool(curve["calibrated"]),
                        "descriptors": curve["descriptors"],
                    }
                )

            target = predictions[target_index]
            other_cvs = [
                prediction["column_volumes"]
                for idx, prediction in enumerate(predictions)
                if idx != target_index
            ]
            nearest_delta_cv = min(
                abs(target["column_volumes"] - other_cv) for other_cv in other_cvs
            )
            separation = 1.0 - math.exp(-nearest_delta_cv / 1.6)
            target_fit = _target_fit(target["rf"], target_rf_low, target_rf_high)
            confidence = min(
                _confidence_number(item["confidence"]) for item in predictions
            )
            practicality = float(system["practicality"])
            score = 100.0 * (
                0.55 * separation
                + 0.25 * target_fit
                + 0.15 * confidence
                + 0.05 * practicality
            )
            candidates.append(
                {
                    "rank": 0,
                    "score": round(score, 1),
                    "family": family,
                    "eluent": f'{system["weak"]} / {system["strong"]}',
                    "ratio_weak_to_strong": ratio_label,
                    "strong_fraction": round(strong_fraction, 5),
                    "target_rf": target["rf"],
                    "nearest_delta_cv": round(nearest_delta_cv, 2),
                    "predictions": predictions,
                    "safety_note": system["safety"],
                    "provisional_flash_gradient": {
                        "start_strong_percent": round(
                            max(0.0, strong_fraction * 50.0), 1
                        ),
                        "end_strong_percent": round(
                            min(
                                95.0,
                                max(
                                    strong_fraction * 175.0,
                                    strong_fraction * 100.0 + 10.0,
                                ),
                            ),
                            1,
                        ),
                        "gradient_column_volumes": 10,
                        "status": "provisional; confirm with TLC before scale-up",
                    },
                }
            )

    candidates.sort(key=lambda item: item["score"], reverse=True)
    for rank, candidate in enumerate(candidates, start=1):
        candidate["rank"] = rank

    best_by_family = []
    used_families: set[str] = set()
    for candidate in candidates:
        if candidate["family"] in used_families:
            continue
        best_by_family.append(candidate)
        used_families.add(candidate["family"])

    return {
        "stationary_phase": "normal-phase silica",
        "target_compound": normalized[target_index]["name"],
        "target_rf_window": [target_rf_low, target_rf_high],
        "recommendations": candidates[:5],
        "best_per_eluent_family": best_by_family,
        "calibration_points_used": len(observations),
        "model": model_metadata(),
        "limitations": [
            "Predictions are scouting estimates for normal-phase silica, not validated purification results.",
            "Unknown by-products, salts, protonation state, silica activity, humidity, loading, and solubility can change retention and selectivity.",
            "Confirm the recommended system by TLC, ideally using silica matched to the flash cartridge.",
            "Modifiers for acidic or basic analytes are not modeled; assess them separately under the current SDS and SOP.",
        ],
    }
