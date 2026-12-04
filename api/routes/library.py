from __future__ import annotations

import io
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from rdkit import Chem
from rdkit.Chem import AllChem, Descriptors, rdMolDescriptors

from api.services.library_store import get_library_store

router = APIRouter(prefix="/library", tags=["library"])


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=1000)


class MoleculeImport(BaseModel):
    project_id: str
    format: Literal["smiles", "smi", "mol", "sdf"]
    content: str = Field(min_length=1, max_length=10_000_000)
    name: str = Field(default="", max_length=200)


class SpectrumCreate(BaseModel):
    project_id: str
    name: str = Field(min_length=1, max_length=200)
    spectrum_type: str = Field(default="Other", max_length=50)
    x_label: str = Field(default="X", max_length=80)
    y_label: str = Field(default="Intensity", max_length=80)
    points: list[tuple[float, float]] = Field(min_length=2, max_length=100_000)


def _make_3d_molblock(molecule: Chem.Mol) -> str:
    molecule_3d = Chem.AddHs(Chem.Mol(molecule))
    if molecule_3d.GetNumAtoms() > 250:
        return Chem.MolToMolBlock(molecule)
    params = AllChem.ETKDGv3()
    params.randomSeed = 0xC0D3
    if AllChem.EmbedMolecule(molecule_3d, params) == 0:
        try:
            AllChem.UFFOptimizeMolecule(molecule_3d, maxIters=250)
        except ValueError:
            pass
        return Chem.MolToMolBlock(molecule_3d)
    return Chem.MolToMolBlock(molecule)


def _record(molecule: Chem.Mol, name: str, source_format: str) -> dict:
    clean_name = name.strip() or (
        molecule.GetProp("_Name").strip() if molecule.HasProp("_Name") else "Molecule"
    )
    return {
        "name": clean_name,
        "source_format": source_format,
        "structure_text": Chem.MolToMolBlock(molecule),
        "canonical_smiles": Chem.MolToSmiles(molecule, canonical=True),
        "formula": rdMolDescriptors.CalcMolFormula(molecule),
        "molecular_weight": round(Descriptors.MolWt(molecule), 5),
        "molblock_3d": _make_3d_molblock(molecule),
    }


def _parse_smiles(content: str, default_name: str) -> list[dict]:
    records = []
    for index, raw_line in enumerate(content.splitlines(), start=1):
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        separator = "," if "," in line else None
        parts = line.split(separator, 1) if separator else line.split(maxsplit=1)
        smiles = parts[0].strip()
        name = parts[1].strip() if len(parts) > 1 else ""
        molecule = Chem.MolFromSmiles(smiles)
        if molecule is None:
            raise ValueError(f"Invalid SMILES on line {index}: {smiles}")
        records.append(
            _record(
                molecule,
                name or default_name or f"Molecule {index}",
                "smiles",
            )
        )
    return records


def _parse_import(payload: MoleculeImport) -> list[dict]:
    source_format = "smiles" if payload.format == "smi" else payload.format
    if source_format == "smiles":
        records = _parse_smiles(payload.content, payload.name)
    elif source_format == "mol":
        molecule = Chem.MolFromMolBlock(payload.content, sanitize=True, removeHs=False)
        if molecule is None:
            raise ValueError("The MOL block could not be parsed.")
        records = [_record(molecule, payload.name, "mol")]
    else:
        supplier = Chem.ForwardSDMolSupplier(
            io.BytesIO(payload.content.encode("utf-8")),
            sanitize=True,
            removeHs=False,
        )
        records = [
            _record(molecule, payload.name, "sdf")
            for molecule in supplier
            if molecule is not None
        ]
    if not records:
        raise ValueError("No valid molecule was found in the supplied data.")
    if len(records) > 200:
        raise ValueError("Import at most 200 molecules at a time.")
    return records


@router.get("/projects")
def list_projects():
    return {"projects": get_library_store().list_projects()}


@router.post("/projects")
def create_project(payload: ProjectCreate):
    return get_library_store().create_project(payload.name, payload.description)


@router.delete("/projects/{project_id}")
def delete_project(project_id: str):
    if not get_library_store().delete_project(project_id):
        raise HTTPException(404, "Project not found")
    return {"deleted": True}


@router.get("/molecules")
def list_molecules(project_id: str | None = None):
    molecules = get_library_store().list_molecules(project_id)
    return {"molecules": molecules, "total": len(molecules)}


@router.post("/molecules/import")
def import_molecules(payload: MoleculeImport):
    try:
        records = _parse_import(payload)
        molecules = get_library_store().add_molecules(payload.project_id, records)
    except KeyError as error:
        raise HTTPException(404, "Project not found") from error
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    return {"molecules": molecules, "imported": len(molecules)}


@router.delete("/molecules/{molecule_id}")
def delete_molecule(molecule_id: str):
    if not get_library_store().delete_molecule(molecule_id):
        raise HTTPException(404, "Molecule not found")
    return {"deleted": True}


@router.get("/spectra")
def list_spectra(project_id: str | None = None):
    spectra = get_library_store().list_spectra(project_id)
    return {"spectra": spectra, "total": len(spectra)}


@router.post("/spectra")
def create_spectrum(payload: SpectrumCreate):
    try:
        return get_library_store().create_spectrum(
            payload.project_id,
            payload.name,
            payload.spectrum_type,
            payload.x_label,
            payload.y_label,
            [list(point) for point in payload.points],
        )
    except KeyError as error:
        raise HTTPException(404, "Project not found") from error
