from __future__ import annotations

import warnings
from functools import lru_cache
from pathlib import Path
from typing import Iterable

import joblib
import numpy as np

from .features import FEATURE_VERSION, molecule_features, tanimoto_similarity


MODEL_PATH = Path(__file__).with_name("models") / "tlc_rf_extra_trees.joblib"

SYSTEMS = {
    "hexane_ethyl_acetate": {
        "weak": "Hexanes",
        "strong": "Ethyl acetate",
        "ratios": [
            ("100:0", 0.0),
            ("100:1", 1 / 101),
            ("50:1", 1 / 51),
            ("20:1", 1 / 21),
            ("10:1", 1 / 11),
            ("5:1", 1 / 6),
            ("3:1", 1 / 4),
            ("2:1", 1 / 3),
            ("1:1", 1 / 2),
            ("1:2", 2 / 3),
        ],
        "practicality": 0.86,
        "safety": "Prefer heptane to hexanes when a TLC check confirms equivalent selectivity.",
    },
    "dcm_methanol": {
        "weak": "Dichloromethane",
        "strong": "Methanol",
        "ratios": [
            ("100:0", 0.0),
            ("100:1", 1 / 101),
            ("50:1", 1 / 51),
            ("30:1", 1 / 31),
            ("20:1", 1 / 21),
            ("10:1", 1 / 11),
        ],
        "practicality": 0.48,
        "safety": "Use in a fume hood and verify compound stability; DCM is volatile and hazardous.",
    },
    "hexane_diethyl_ether": {
        "weak": "Hexanes",
        "strong": "Diethyl ether",
        "ratios": [("2:1", 1 / 3), ("1:1", 1 / 2), ("1:2", 2 / 3)],
        "practicality": 0.56,
        "safety": "Diethyl ether is extremely flammable and peroxide-forming; check the current SDS and SOP.",
    },
}


class ChromatographyModelUnavailable(RuntimeError):
    pass


@lru_cache(maxsize=1)
def load_model_bundle() -> dict:
    if not MODEL_PATH.exists():
        raise ChromatographyModelUnavailable(
            "Chromatography model is not installed. Run scripts/train_chromatography_model.py."
        )
    with warnings.catch_warnings():
        warnings.filterwarnings(
            "ignore",
            message="Setting the shape on a NumPy array has been deprecated.*",
            category=DeprecationWarning,
            module="joblib.numpy_pickle",
        )
        bundle = joblib.load(MODEL_PATH)
    if bundle.get("feature_version") != FEATURE_VERSION:
        raise ChromatographyModelUnavailable(
            "Chromatography model feature version is incompatible"
        )
    return bundle


def model_metadata() -> dict:
    bundle = load_model_bundle()
    return {
        "model_version": bundle["model_version"],
        "feature_version": bundle["feature_version"],
        "metrics": bundle["metrics"],
        "source": bundle["source"],
        "supported_systems": SYSTEMS,
    }


def _confidence(similarity: float) -> str:
    if similarity >= 0.72:
        return "high"
    if similarity >= 0.45:
        return "medium"
    return "low"


def predict_curve(smiles: str, family: str, strong_fractions: Iterable[float]) -> dict:
    if family not in SYSTEMS:
        raise ValueError(f"Unsupported eluent family: {family}")
    fractions = np.asarray(list(strong_fractions), dtype=np.float32)
    if fractions.size == 0 or np.any((fractions < 0) | (fractions > 1)):
        raise ValueError("Strong-solvent fractions must be between 0 and 1")

    bundle = load_model_bundle()
    features = molecule_features(smiles)
    model = bundle["models"][family]
    x = np.column_stack(
        [
            np.repeat(features.vector[None, :], fractions.size, axis=0),
            fractions,
        ]
    )
    tree_predictions = np.asarray([tree.predict(x) for tree in model.estimators_])
    mean = np.clip(tree_predictions.mean(axis=0), 0.005, 0.995)
    mean = np.maximum.accumulate(mean)

    holdout_mae = float(bundle["metrics"][family]["mae"])
    tree_std = tree_predictions.std(axis=0)
    uncertainty = np.clip(np.sqrt(tree_std**2 + holdout_mae**2), 0.02, 0.35)

    references = bundle["training_fingerprints"][family]
    similarity = tanimoto_similarity(features.applicability_fingerprint, references)
    return {
        "canonical_smiles": features.canonical_smiles,
        "descriptors": features.summary,
        "rf": mean.tolist(),
        "uncertainty": uncertainty.tolist(),
        "nearest_training_similarity": similarity,
        "confidence": _confidence(similarity),
    }
