from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import ExtraTreesRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import GroupShuffleSplit

REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
if str(REPOSITORY_ROOT) not in sys.path:
    sys.path.insert(0, str(REPOSITORY_ROOT))

from nox.chromatography.features import FEATURE_VERSION, molecule_features  # noqa: E402


FAMILIES = {
    "hexane_ethyl_acetate": ("H", "EA", ["DCM", "MeOH", "Et2O"]),
    "dcm_methanol": ("DCM", "MeOH", ["H", "EA", "Et2O"]),
    "hexane_diethyl_ether": ("H", "Et2O", ["EA", "DCM", "MeOH"]),
}


def arguments():
    parser = argparse.ArgumentParser(description="Train the Nox TLC Rf scouting model")
    parser.add_argument("dataset", type=Path)
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("nox/chromatography/models/tlc_rf_extra_trees.joblib"),
    )
    parser.add_argument("--metadata", type=Path, default=None)
    parser.add_argument(
        "--source-commit", default="b5cdde0e6af071e522338741b03139b7a8115782"
    )
    return parser.parse_args()


def family_rows(data: pd.DataFrame, weak: str, strong: str, excluded: list[str]):
    mask = (data[weak] + data[strong] > 0.999) & (
        data[excluded].abs().sum(axis=1) < 1e-8
    )
    subset = data.loc[mask].copy()
    subset["strong_fraction"] = subset[strong] / (subset[weak] + subset[strong])
    return subset


def main():
    args = arguments()
    data = pd.read_excel(args.dataset)
    required = {"COMPOUND_SMILES", "Rf", "H", "EA", "DCM", "MeOH", "Et2O"}
    missing = required.difference(data.columns)
    if missing:
        raise SystemExit(f"Dataset is missing columns: {sorted(missing)}")

    feature_cache = {}
    invalid = []
    for smiles in data["COMPOUND_SMILES"].dropna().unique():
        try:
            feature_cache[smiles] = molecule_features(str(smiles))
        except ValueError:
            invalid.append(str(smiles))
    if invalid:
        data = data[~data["COMPOUND_SMILES"].isin(invalid)]

    canonical = data["COMPOUND_SMILES"].map(
        lambda smiles: feature_cache[smiles].canonical_smiles
    )
    unique_groups = np.asarray(sorted(canonical.unique()))
    splitter = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=20260818)
    train_group_indices, test_group_indices = next(
        splitter.split(unique_groups, groups=unique_groups)
    )
    train_groups = set(unique_groups[train_group_indices])
    test_groups = set(unique_groups[test_group_indices])

    models = {}
    metrics = {}
    training_fingerprints = {}
    for family, (weak, strong, excluded) in FAMILIES.items():
        subset = family_rows(data, weak, strong, excluded)
        rows = []
        targets = []
        groups = []
        fingerprints = []
        for row in subset.itertuples(index=False):
            smiles = getattr(row, "COMPOUND_SMILES")
            features = feature_cache[smiles]
            rows.append(np.append(features.vector, getattr(row, "strong_fraction")))
            targets.append(float(np.clip(getattr(row, "Rf"), 0.0, 1.0)))
            groups.append(features.canonical_smiles)
            fingerprints.append(features.applicability_fingerprint)

        x = np.asarray(rows, dtype=np.float32)
        y = np.asarray(targets, dtype=np.float32)
        groups_array = np.asarray(groups)
        train_mask = np.asarray([group in train_groups for group in groups_array])
        test_mask = np.asarray([group in test_groups for group in groups_array])

        evaluation_model = ExtraTreesRegressor(
            n_estimators=350,
            min_samples_leaf=2,
            max_features=0.7,
            n_jobs=-1,
            random_state=20260818,
        )
        evaluation_model.fit(x[train_mask], y[train_mask])
        prediction = np.clip(evaluation_model.predict(x[test_mask]), 0.0, 1.0)
        metrics[family] = {
            "rows": int(len(subset)),
            "unique_compounds": int(len(set(groups))),
            "holdout_compounds": int(len(set(groups_array[test_mask]))),
            "mae": round(float(mean_absolute_error(y[test_mask], prediction)), 5),
            "rmse": round(
                float(mean_squared_error(y[test_mask], prediction) ** 0.5), 5
            ),
            "r2": round(float(r2_score(y[test_mask], prediction)), 5),
        }

        final_model = ExtraTreesRegressor(
            n_estimators=450,
            min_samples_leaf=2,
            max_features=0.7,
            n_jobs=-1,
            random_state=20260818,
        )
        final_model.fit(x, y)
        models[family] = final_model
        training_fingerprints[family] = np.unique(
            np.asarray(fingerprints, dtype=np.uint8), axis=0
        )

    source = {
        "dataset": "TLC_dataset.xlsx",
        "repository": "https://github.com/woshixuhao/Discovery_of_column_chromatography",
        "source_commit": args.source_commit,
        "license": "Apache-2.0",
        "paper": "https://doi.org/10.1016/j.chempr.2022.08.008",
        "validation": "20% grouped holdout by canonical molecule; final runtime model refit on all rows",
    }
    bundle = {
        "model_version": "nox-tlc-rf-1.0.0",
        "feature_version": FEATURE_VERSION,
        "models": models,
        "metrics": metrics,
        "training_fingerprints": training_fingerprints,
        "source": source,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(bundle, args.output, compress=3)

    metadata_path = args.metadata or args.output.with_suffix(".metadata.json")
    metadata_path.write_text(
        json.dumps(
            {
                "model_version": bundle["model_version"],
                "feature_version": FEATURE_VERSION,
                "metrics": metrics,
                "source": source,
            },
            indent=2,
            sort_keys=True,
        ),
        encoding="utf-8",
    )
    print(json.dumps(metrics, indent=2, sort_keys=True))
    print(f"model={args.output} size={args.output.stat().st_size}")


if __name__ == "__main__":
    main()
