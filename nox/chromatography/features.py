from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from rdkit import Chem
from rdkit.Chem import (
    Descriptors,
    Lipinski,
    MACCSkeys,
    rdFingerprintGenerator,
    rdMolDescriptors,
)


FEATURE_VERSION = "maccs167-rdkit15-v1"
_MORGAN_GENERATOR = rdFingerprintGenerator.GetMorganGenerator(radius=2, fpSize=256)


@dataclass(frozen=True)
class MoleculeFeatures:
    canonical_smiles: str
    vector: np.ndarray
    applicability_fingerprint: np.ndarray
    summary: dict[str, float]


def _molecule(smiles: str) -> Chem.Mol:
    if not smiles or not smiles.strip():
        raise ValueError("SMILES must not be empty")
    mol = Chem.MolFromSmiles(smiles.strip())
    if mol is None:
        raise ValueError(f"Invalid SMILES: {smiles}")
    return mol


def molecule_features(smiles: str) -> MoleculeFeatures:
    mol = _molecule(smiles)
    canonical = Chem.MolToSmiles(mol, canonical=True, isomericSmiles=True)

    maccs = MACCSkeys.GenMACCSKeys(mol)
    fingerprint = np.fromiter(maccs, dtype=np.float32, count=maccs.GetNumBits())

    summary = {
        "exact_mw": float(Descriptors.ExactMolWt(mol)),
        "tpsa": float(rdMolDescriptors.CalcTPSA(mol)),
        "rotatable_bonds": float(Lipinski.NumRotatableBonds(mol)),
        "hbd": float(Lipinski.NumHDonors(mol)),
        "hba": float(Lipinski.NumHAcceptors(mol)),
        "clogp": float(Descriptors.MolLogP(mol)),
        "molar_refractivity": float(Descriptors.MolMR(mol)),
        "labute_asa": float(rdMolDescriptors.CalcLabuteASA(mol)),
        "rings": float(rdMolDescriptors.CalcNumRings(mol)),
        "aromatic_rings": float(rdMolDescriptors.CalcNumAromaticRings(mol)),
        "fraction_csp3": float(rdMolDescriptors.CalcFractionCSP3(mol)),
        "heavy_atoms": float(mol.GetNumHeavyAtoms()),
        "hetero_atoms": float(Lipinski.NumHeteroatoms(mol)),
        "formal_charge": float(Chem.GetFormalCharge(mol)),
        "valence_electrons": float(Descriptors.NumValenceElectrons(mol)),
    }
    descriptors = np.asarray(list(summary.values()), dtype=np.float32)

    applicability = _MORGAN_GENERATOR.GetFingerprint(mol)
    applicability_array = np.fromiter(
        applicability,
        dtype=np.uint8,
        count=applicability.GetNumBits(),
    )
    return MoleculeFeatures(
        canonical_smiles=canonical,
        vector=np.concatenate([fingerprint, descriptors]).astype(np.float32),
        applicability_fingerprint=applicability_array,
        summary=summary,
    )


def tanimoto_similarity(query: np.ndarray, references: np.ndarray) -> float:
    if references.size == 0:
        return 0.0
    query_bool = query.astype(bool)
    refs_bool = references.astype(bool)
    intersections = np.logical_and(refs_bool, query_bool).sum(axis=1)
    unions = np.logical_or(refs_bool, query_bool).sum(axis=1)
    similarities = np.divide(
        intersections,
        unions,
        out=np.zeros_like(intersections, dtype=float),
        where=unions != 0,
    )
    return float(np.max(similarities))
