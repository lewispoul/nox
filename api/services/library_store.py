from __future__ import annotations

import json
import time
import uuid
from typing import Iterable

from api.services.state_db import connect_state_db, initialize_state_db


class ChemistryLibraryStore:
    def __init__(self) -> None:
        initialize_state_db()

    def list_projects(self) -> list[dict]:
        with connect_state_db() as connection:
            rows = connection.execute(
                """
                SELECT p.*, COUNT(m.id) AS molecule_count
                FROM projects p
                LEFT JOIN molecules m ON m.project_id = p.id
                GROUP BY p.id
                ORDER BY p.updated_at DESC
                """
            ).fetchall()
        return [dict(row) for row in rows]

    def create_project(self, name: str, description: str = "") -> dict:
        project_id = uuid.uuid4().hex
        now = time.time()
        with connect_state_db() as connection:
            connection.execute(
                "INSERT INTO projects(id, name, description, created_at, updated_at) "
                "VALUES (?, ?, ?, ?, ?)",
                (project_id, name.strip(), description.strip(), now, now),
            )
        return self.get_project(project_id)

    def get_project(self, project_id: str) -> dict:
        with connect_state_db() as connection:
            row = connection.execute(
                "SELECT * FROM projects WHERE id = ?", (project_id,)
            ).fetchone()
        if row is None:
            raise KeyError(project_id)
        return dict(row)

    def delete_project(self, project_id: str) -> bool:
        with connect_state_db() as connection:
            result = connection.execute(
                "DELETE FROM projects WHERE id = ?", (project_id,)
            )
        return result.rowcount > 0

    def add_molecules(self, project_id: str, molecules: Iterable[dict]) -> list[dict]:
        self.get_project(project_id)
        now = time.time()
        ids = []
        with connect_state_db() as connection:
            for molecule in molecules:
                molecule_id = uuid.uuid4().hex
                ids.append(molecule_id)
                connection.execute(
                    """
                    INSERT INTO molecules(
                        id, project_id, name, source_format, structure_text,
                        canonical_smiles, formula, molecular_weight, molblock_3d,
                        created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        molecule_id,
                        project_id,
                        molecule["name"],
                        molecule["source_format"],
                        molecule["structure_text"],
                        molecule["canonical_smiles"],
                        molecule["formula"],
                        molecule["molecular_weight"],
                        molecule.get("molblock_3d", ""),
                        now,
                        now,
                    ),
                )
            connection.execute(
                "UPDATE projects SET updated_at = ? WHERE id = ?", (now, project_id)
            )
        return [self.get_molecule(molecule_id) for molecule_id in ids]

    def get_molecule(self, molecule_id: str) -> dict:
        with connect_state_db() as connection:
            row = connection.execute(
                "SELECT * FROM molecules WHERE id = ?", (molecule_id,)
            ).fetchone()
        if row is None:
            raise KeyError(molecule_id)
        return dict(row)

    def list_molecules(self, project_id: str | None = None) -> list[dict]:
        query = "SELECT * FROM molecules"
        values: tuple[str, ...] = ()
        if project_id:
            query += " WHERE project_id = ?"
            values = (project_id,)
        query += " ORDER BY updated_at DESC"
        with connect_state_db() as connection:
            rows = connection.execute(query, values).fetchall()
        return [dict(row) for row in rows]

    def delete_molecule(self, molecule_id: str) -> bool:
        with connect_state_db() as connection:
            result = connection.execute(
                "DELETE FROM molecules WHERE id = ?", (molecule_id,)
            )
        return result.rowcount > 0

    def create_spectrum(
        self,
        project_id: str,
        name: str,
        spectrum_type: str,
        x_label: str,
        y_label: str,
        points: list[list[float]],
    ) -> dict:
        self.get_project(project_id)
        spectrum_id = uuid.uuid4().hex
        now = time.time()
        with connect_state_db() as connection:
            connection.execute(
                """
                INSERT INTO spectra(
                    id, project_id, name, spectrum_type, x_label, y_label,
                    points_json, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    spectrum_id,
                    project_id,
                    name.strip(),
                    spectrum_type.strip(),
                    x_label.strip(),
                    y_label.strip(),
                    json.dumps(points),
                    now,
                    now,
                ),
            )
            connection.execute(
                "UPDATE projects SET updated_at = ? WHERE id = ?", (now, project_id)
            )
        return self.get_spectrum(spectrum_id)

    def get_spectrum(self, spectrum_id: str) -> dict:
        with connect_state_db() as connection:
            row = connection.execute(
                "SELECT * FROM spectra WHERE id = ?", (spectrum_id,)
            ).fetchone()
        if row is None:
            raise KeyError(spectrum_id)
        record = dict(row)
        record["points"] = json.loads(record.pop("points_json"))
        return record

    def list_spectra(self, project_id: str | None = None) -> list[dict]:
        query = "SELECT * FROM spectra"
        values: tuple[str, ...] = ()
        if project_id:
            query += " WHERE project_id = ?"
            values = (project_id,)
        query += " ORDER BY updated_at DESC"
        with connect_state_db() as connection:
            rows = connection.execute(query, values).fetchall()
        records = []
        for row in rows:
            record = dict(row)
            record["points"] = json.loads(record.pop("points_json"))
            records.append(record)
        return records


_library_singleton: ChemistryLibraryStore | None = None


def get_library_store() -> ChemistryLibraryStore:
    global _library_singleton
    if _library_singleton is None:
        _library_singleton = ChemistryLibraryStore()
    return _library_singleton
