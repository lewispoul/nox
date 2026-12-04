"use client";

import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent } from "react";
import MoleculeViewer3D from "./MoleculeViewer3D";

const API_URL = "http://127.0.0.1:8080/library";

type Project = {
  id: string;
  name: string;
  description: string;
  molecule_count: number;
};

type Molecule = {
  id: string;
  project_id: string;
  name: string;
  source_format: string;
  canonical_smiles: string;
  formula: string;
  molecular_weight: number;
  molblock_3d: string;
};

const EXAMPLE_SMILES = "CCO Ethanol\nCC(=O)OC1=CC=CC=C1C(=O)O Aspirin";

export default function LibrarySection() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState("");
  const [molecules, setMolecules] = useState<Molecule[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [projectName, setProjectName] = useState("");
  const [format, setFormat] = useState("smiles");
  const [content, setContent] = useState(EXAMPLE_SMILES);
  const [importName, setImportName] = useState("");
  const [message, setMessage] = useState("");
  const [working, setWorking] = useState(false);

  const selected = useMemo(
    () =>
      molecules.find((molecule) => molecule.id === selectedId) || molecules[0],
    [molecules, selectedId],
  );

  async function refreshProjects(preferredId = "") {
    const response = await fetch(`${API_URL}/projects`, { cache: "no-store" });
    if (!response.ok) throw new Error("Projects could not be loaded.");
    const payload = (await response.json()) as { projects: Project[] };
    setProjects(payload.projects);
    const nextId = preferredId || projectId || payload.projects[0]?.id || "";
    setProjectId(nextId);
    return nextId;
  }

  async function refreshMolecules(nextProjectId = projectId) {
    if (!nextProjectId) {
      setMolecules([]);
      return;
    }
    const response = await fetch(
      `${API_URL}/molecules?project_id=${encodeURIComponent(nextProjectId)}`,
      { cache: "no-store" },
    );
    if (!response.ok) throw new Error("Molecules could not be loaded.");
    const payload = (await response.json()) as { molecules: Molecule[] };
    setMolecules(payload.molecules);
    setSelectedId((current) =>
      payload.molecules.some((molecule) => molecule.id === current)
        ? current
        : payload.molecules[0]?.id || "",
    );
  }

  useEffect(() => {
    let active = true;
    void fetch(`${API_URL}/projects`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Projects could not be loaded.");
        return (await response.json()) as { projects: Project[] };
      })
      .then(async (payload) => {
        if (!active) return;
        let available = payload.projects;
        if (!available.length) {
          const response = await fetch(`${API_URL}/projects`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: "My chemistry",
              description: "Local Chemistry Hub library",
            }),
          });
          if (!response.ok)
            throw new Error("The first project could not be created.");
          available = [(await response.json()) as Project];
        }
        if (!active) return;
        setProjects(available);
        setProjectId(available[0].id);
        const moleculeResponse = await fetch(
          `${API_URL}/molecules?project_id=${encodeURIComponent(available[0].id)}`,
          { cache: "no-store" },
        );
        const moleculePayload = (await moleculeResponse.json()) as {
          molecules: Molecule[];
        };
        if (active) {
          setMolecules(moleculePayload.molecules);
          setSelectedId(moleculePayload.molecules[0]?.id || "");
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setMessage(
            reason instanceof Error ? reason.message : "Library unavailable.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function createProject() {
    if (!projectName.trim()) return;
    setWorking(true);
    setMessage("");
    try {
      const response = await fetch(`${API_URL}/projects`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: projectName, description: "" }),
      });
      if (!response.ok) throw new Error(await response.text());
      const project = (await response.json()) as Project;
      setProjectName("");
      await refreshProjects(project.id);
      await refreshMolecules(project.id);
      setMessage(`Project “${project.name}” created.`);
    } catch (reason) {
      setMessage(
        reason instanceof Error ? reason.message : "Project creation failed.",
      );
    } finally {
      setWorking(false);
    }
  }

  async function importMolecules() {
    if (!projectId || !content.trim()) return;
    setWorking(true);
    setMessage("");
    try {
      const response = await fetch(`${API_URL}/molecules/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: projectId,
          format,
          content,
          name: importName,
        }),
      });
      const payload = (await response.json()) as {
        imported?: number;
        detail?: string;
      };
      if (!response.ok) throw new Error(payload.detail || "Import failed.");
      await refreshMolecules(projectId);
      await refreshProjects(projectId);
      setMessage(`${payload.imported} molecule(s) imported and saved locally.`);
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Import failed.");
    } finally {
      setWorking(false);
    }
  }

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const extension = file.name.split(".").pop()?.toLowerCase();
    if (extension === "sdf" || extension === "mol" || extension === "smi") {
      setFormat(extension === "smi" ? "smiles" : extension);
    }
    setImportName(file.name.replace(/\.[^.]+$/, ""));
    setContent(await file.text());
  }

  async function removeMolecule(moleculeId: string) {
    const response = await fetch(`${API_URL}/molecules/${moleculeId}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      setMessage("The molecule could not be removed.");
      return;
    }
    await refreshMolecules(projectId);
    await refreshProjects(projectId);
  }

  return (
    <section className="libraryPage">
      <div className="libraryHead">
        <div>
          <p className="eyebrow">DURABLE LOCAL CHEMISTRY RECORDS</p>
          <h1>Molecule library</h1>
          <p>
            Organize compounds by project, import standard chemistry files, and
            inspect a generated 3D conformer without sending structures online.
          </p>
        </div>
        <div className="projectCreator">
          <input
            value={projectName}
            onChange={(event) => setProjectName(event.target.value)}
            placeholder="New project name"
          />
          <button className="secondary" onClick={() => void createProject()}>
            Create project
          </button>
        </div>
      </div>

      <div className="libraryGrid">
        <aside className="projectRail">
          <span>PROJECTS</span>
          {projects.map((project) => (
            <button
              key={project.id}
              className={project.id === projectId ? "selected" : ""}
              onClick={() => {
                setProjectId(project.id);
                void refreshMolecules(project.id);
              }}
            >
              <b>{project.name}</b>
              <small>{project.molecule_count} molecules</small>
            </button>
          ))}
        </aside>

        <article className="importPanel">
          <div className="sectionTitle">
            <div>
              <span>01 — IMPORT</span>
              <h2>SDF, MOL or SMILES</h2>
            </div>
          </div>
          <div className="importControls">
            <select
              value={format}
              onChange={(event) => setFormat(event.target.value)}
            >
              <option value="smiles">SMILES</option>
              <option value="mol">MOL</option>
              <option value="sdf">SDF</option>
            </select>
            <input
              value={importName}
              onChange={(event) => setImportName(event.target.value)}
              placeholder="Optional name"
            />
            <label className="fileButton">
              Choose file
              <input
                type="file"
                accept=".sdf,.mol,.smi,.smiles,.txt"
                onChange={readFile}
              />
            </label>
          </div>
          <textarea
            value={content}
            onChange={(event) => setContent(event.target.value)}
          />
          <button
            className="primary wide"
            disabled={working || !projectId || !content.trim()}
            onClick={() => void importMolecules()}
          >
            {working ? "Saving…" : "Import into project →"}
          </button>
          {message && <p className="libraryMessage">{message}</p>}
        </article>

        <article className="moleculeCatalog">
          <div className="sectionTitle">
            <div>
              <span>02 — RECORDS</span>
              <h2>Saved molecules</h2>
            </div>
            <small>{molecules.length} in project</small>
          </div>
          <div className="moleculeList">
            {molecules.map((molecule) => (
              <button
                key={molecule.id}
                className={selected?.id === molecule.id ? "selected" : ""}
                onClick={() => setSelectedId(molecule.id)}
              >
                <span>
                  <b>{molecule.name}</b>
                  <small>{molecule.canonical_smiles}</small>
                </span>
                <i>{molecule.formula}</i>
              </button>
            ))}
            {!molecules.length && (
              <p>Import a structure to begin this project.</p>
            )}
          </div>
        </article>

        <article className="moleculeDetail">
          <div className="sectionTitle">
            <div>
              <span>03 — INSPECT</span>
              <h2>{selected?.name || "Select a molecule"}</h2>
            </div>
            {selected && (
              <button
                className="textButton"
                onClick={() => void removeMolecule(selected.id)}
              >
                Remove
              </button>
            )}
          </div>
          {selected && (
            <>
              <MoleculeViewer3D data={selected.molblock_3d} format="sdf" />
              <dl className="moleculeFacts">
                <div>
                  <dt>Formula</dt>
                  <dd>{selected.formula}</dd>
                </div>
                <div>
                  <dt>Molar mass</dt>
                  <dd>{selected.molecular_weight} g/mol</dd>
                </div>
                <div>
                  <dt>Source</dt>
                  <dd>{selected.source_format.toUpperCase()}</dd>
                </div>
              </dl>
              <code className="smilesRecord">{selected.canonical_smiles}</code>
            </>
          )}
        </article>
      </div>
    </section>
  );
}
