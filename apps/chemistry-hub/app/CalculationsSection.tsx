"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ChangeEvent } from "react";
import MoleculeViewer3D from "./MoleculeViewer3D";

type Artifact = { name: string; mime: string; size: number };
type Job = {
  job_id: string;
  kind: string;
  state: "queued" | "running" | "done" | "failed";
  error: string | null;
  created_at: number;
  updated_at: number;
  scalars: Record<string, number>;
  artifacts: Artifact[];
};

type JobList = { jobs: Job[]; total: number };

const API_URL = "http://127.0.0.1:8080";
const WATER_XYZ = `3
water
O 0.000000 0.000000 0.000000
H 0.758602 0.000000 0.504284
H -0.758602 0.000000 0.504284
`;

const scalarLabels: Record<string, { label: string; unit: string }> = {
  E_total_hartree: { label: "Total energy", unit: "Eh" },
  gap_eV: { label: "HOMO–LUMO gap", unit: "eV" },
  dipole_D: { label: "Dipole", unit: "D" },
};

function splitXyzStructures(content: string): string[] {
  const lines = content.replace(/\r/g, "").split("\n");
  const structures: string[] = [];
  let index = 0;
  while (index < lines.length) {
    while (index < lines.length && !lines[index].trim()) index += 1;
    if (index >= lines.length) break;
    const atomCount = Number(lines[index].trim());
    if (!Number.isInteger(atomCount) || atomCount < 1) {
      throw new Error(`Invalid XYZ atom count near line ${index + 1}.`);
    }
    const end = index + atomCount + 2;
    if (end > lines.length) {
      throw new Error("The final XYZ structure is incomplete.");
    }
    structures.push(`${lines.slice(index, end).join("\n")}\n`);
    index = end;
  }
  return structures;
}

async function fetchJobs(): Promise<JobList> {
  const response = await fetch(`${API_URL}/jobs`, { cache: "no-store" });
  if (!response.ok) throw new Error(`Nox returned ${response.status}`);
  return (await response.json()) as JobList;
}

function formatScalar(value: number) {
  return value.toLocaleString(undefined, { maximumSignificantDigits: 10 });
}

export default function CalculationsSection() {
  const [xyz, setXyz] = useState(WATER_XYZ);
  const [gfn, setGfn] = useState(2);
  const [optimize, setOptimize] = useState(true);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [optimizedGeometry, setOptimizedGeometry] = useState<{
    jobId: string;
    xyz: string;
  } | null>(null);
  const [batchMessage, setBatchMessage] = useState("");

  const selected = useMemo(
    () => jobs.find((job) => job.job_id === selectedId) || jobs[0] || null,
    [jobs, selectedId],
  );

  const refresh = useCallback(async () => {
    try {
      const response = await fetchJobs();
      setJobs(response.jobs);
      if (!selectedId && response.jobs[0])
        setSelectedId(response.jobs[0].job_id);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Jobs could not be read.",
      );
    }
  }, [selectedId]);

  useEffect(() => {
    let active = true;
    void fetchJobs()
      .then((response) => {
        if (!active) return;
        setJobs(response.jobs);
        if (response.jobs[0]) setSelectedId(response.jobs[0].job_id);
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Jobs could not be read.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const artifact = selected?.artifacts.find(
      (candidate) => candidate.name === "xtbopt.xyz",
    );
    if (!selected || selected.state !== "done" || !artifact) return;
    const controller = new AbortController();
    void fetch(
      `${API_URL}/jobs/${selected.job_id}/artifacts/${encodeURIComponent(artifact.name)}`,
      { signal: controller.signal, cache: "no-store" },
    )
      .then((response) => {
        if (!response.ok) throw new Error("Optimized geometry is unavailable.");
        return response.text();
      })
      .then((xyzContent) =>
        setOptimizedGeometry({ jobId: selected.job_id, xyz: xyzContent }),
      )
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(
            reason instanceof Error
              ? reason.message
              : "Geometry could not be read.",
          );
        }
      });
    return () => controller.abort();
  }, [selected]);

  async function runCalculation() {
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          engine: "xtb",
          kind: "opt_properties",
          inputs: {
            xyz,
            charge: 0,
            multiplicity: 1,
            params: {
              gfn,
              opt: optimize,
              hess: false,
              uhf: false,
              chrg: 0,
              json_output: true,
              cubes: false,
            },
          },
        }),
      });
      if (!response.ok) throw new Error(await response.text());
      const created = (await response.json()) as { job_id: string };
      setSelectedId(created.job_id);

      await fetch(
        `${API_URL}/jobs/${created.job_id}/wait?timeout=120&poll_delay=0.25`,
        { cache: "no-store" },
      );
      const list = await fetchJobs();
      setJobs(list.jobs);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "The calculation could not be completed.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function runBatch(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBatchMessage("");
    setError("");
    try {
      const structures = splitXyzStructures(await file.text());
      if (!structures.length) throw new Error("No XYZ structures were found.");
      if (structures.length > 25) {
        throw new Error("A batch is limited to 25 structures.");
      }
      const response = await fetch(`${API_URL}/jobs/batch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobs: structures.map((structure) => ({
            engine: "xtb",
            kind: "opt_properties",
            inputs: {
              xyz: structure,
              charge: 0,
              multiplicity: 1,
              params: {
                gfn,
                opt: optimize,
                hess: false,
                uhf: false,
                chrg: 0,
                json_output: true,
                cubes: false,
              },
            },
          })),
        }),
      });
      if (!response.ok) throw new Error(await response.text());
      const payload = (await response.json()) as { submitted: number };
      setBatchMessage(
        `${payload.submitted} calculations submitted. Use Refresh jobs to follow them.`,
      );
      await refresh();
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Batch submission failed.",
      );
    }
  }

  return (
    <section className="calculationsPage">
      <div className="calculationsHead">
        <div>
          <p className="eyebrow">LOCAL COMPUTATIONAL CHEMISTRY</p>
          <h1>xTB calculations</h1>
          <p>
            Run a real GFN-xTB geometry optimization and keep its energies,
            charges, optimized geometry and raw output together.
          </p>
        </div>
        <button className="secondary" onClick={() => void refresh()}>
          Refresh jobs
        </button>
      </div>

      <div className="calculationWorkspace">
        <article className="calculationForm">
          <div className="sectionTitle">
            <div>
              <span>01 — INPUT</span>
              <h2>XYZ geometry</h2>
            </div>
            <small>Water is loaded as a safe reference calculation.</small>
          </div>
          <label>
            <span>Coordinates</span>
            <textarea
              value={xyz}
              onChange={(event) => setXyz(event.target.value)}
            />
          </label>
          <div className="calculationOptions">
            <label>
              <span>Method</span>
              <select
                value={gfn}
                onChange={(event) => setGfn(Number(event.target.value))}
              >
                <option value={2}>GFN2-xTB</option>
                <option value={1}>GFN1-xTB</option>
                <option value={0}>GFN0-xTB</option>
              </select>
            </label>
            <label className="checkOption">
              <input
                type="checkbox"
                checked={optimize}
                onChange={(event) => setOptimize(event.target.checked)}
              />
              <span>Optimize geometry</span>
            </label>
          </div>
          <button
            className="primary calculationRun"
            onClick={() => void runCalculation()}
            disabled={submitting || !xyz.trim()}
          >
            {submitting ? "Calculation running…" : "Run with xTB →"}
          </button>
          <div className="batchSubmit">
            <div>
              <b>Batch XYZ</b>
              <small>
                Concatenated XYZ structures · maximum 25 per submission
              </small>
            </div>
            <label className="fileButton">
              Submit file
              <input type="file" accept=".xyz,.txt" onChange={runBatch} />
            </label>
          </div>
          {batchMessage && <p className="libraryMessage">{batchMessage}</p>}
          <p className="note">
            Start with small neutral molecules. Always verify charge,
            multiplicity, protonation state and the method before scientific
            use.
          </p>
          {error && <div className="calculationError">{error}</div>}
        </article>

        <article className="jobPanel">
          <div className="sectionTitle">
            <div>
              <span>02 — JOBS</span>
              <h2>Recent calculations</h2>
            </div>
            <small>{jobs.length} in this local API session</small>
          </div>
          <div className="jobList">
            {jobs.length ? (
              jobs.map((job) => (
                <button
                  key={job.job_id}
                  className={selected?.job_id === job.job_id ? "selected" : ""}
                  onClick={() => setSelectedId(job.job_id)}
                >
                  <span className={`jobState ${job.state}`}>{job.state}</span>
                  <b>{job.kind.toUpperCase()}</b>
                  <small>{job.job_id.slice(0, 10)}</small>
                </button>
              ))
            ) : (
              <p>No calculations yet. Run the water example to begin.</p>
            )}
          </div>
        </article>

        <article className="resultPanel">
          <div className="sectionTitle">
            <div>
              <span>03 — RESULT</span>
              <h2>{selected ? "Calculation record" : "Waiting for a job"}</h2>
            </div>
          </div>
          {selected && (
            <>
              {optimizedGeometry?.jobId === selected.job_id && (
                <MoleculeViewer3D
                  data={optimizedGeometry.xyz}
                  format="xyz"
                  label="Optimized xTB geometry"
                />
              )}
              <div className="scalarGrid">
                {Object.entries(selected.scalars).map(([key, value]) => (
                  <div key={key}>
                    <span>{scalarLabels[key]?.label || key}</span>
                    <strong>{formatScalar(value)}</strong>
                    <b>{scalarLabels[key]?.unit || ""}</b>
                  </div>
                ))}
              </div>
              {selected.error && (
                <div className="calculationError">{selected.error}</div>
              )}
              <div className="artifactList">
                <h3>Recorded files</h3>
                {selected.artifacts.map((artifact) => (
                  <div key={artifact.name}>
                    <a
                      href={`${API_URL}/jobs/${selected.job_id}/artifacts/${encodeURIComponent(artifact.name)}`}
                    >
                      {artifact.name}
                    </a>
                    <small>
                      {Math.max(1, Math.round(artifact.size / 1024))} kB
                    </small>
                  </div>
                ))}
              </div>
            </>
          )}
        </article>
      </div>
    </section>
  );
}
