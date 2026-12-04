"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";

const API_URL = "http://127.0.0.1:8080/library";

type Project = { id: string; name: string };
type Spectrum = {
  id: string;
  project_id: string;
  name: string;
  spectrum_type: string;
  x_label: string;
  y_label: string;
  points: [number, number][];
};

const EXAMPLE = `Wavenumber (cm-1),Absorbance
4000,0.02
3500,0.04
3000,0.10
2950,0.75
2900,0.38
1700,0.92
1600,0.31
1200,0.56
1000,0.22
650,0.08`;

function parsePoints(content: string): [number, number][] {
  const points: [number, number][] = [];
  for (const line of content.split(/\r?\n/)) {
    const clean = line.trim();
    if (!clean || clean.startsWith("##") || clean.startsWith("#")) continue;
    const values = clean.split(/[,;\t ]+/).map(Number);
    if (
      values.length >= 2 &&
      Number.isFinite(values[0]) &&
      Number.isFinite(values[1])
    ) {
      points.push([values[0], values[1]]);
    }
  }
  if (points.length < 2)
    throw new Error("At least two numeric X,Y rows are required.");
  return points;
}

function SpectrumCanvas({ spectrum }: { spectrum: Spectrum }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || spectrum.points.length < 2) return;
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const context = canvas.getContext("2d");
    if (!context) return;
    context.scale(ratio, ratio);
    context.fillStyle = "#f7f8f3";
    context.fillRect(0, 0, width, height);

    const margin = { left: 55, right: 18, top: 18, bottom: 42 };
    const xs = spectrum.points.map((point) => point[0]);
    const ys = spectrum.points.map((point) => point[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = maxX - minX || 1;
    const spanY = maxY - minY || 1;
    const reverseX = /nmr|infrared|ir/i.test(spectrum.spectrum_type);
    const xPosition = (value: number) => {
      const fraction = (value - minX) / spanX;
      const normalized = reverseX ? 1 - fraction : fraction;
      return margin.left + normalized * (width - margin.left - margin.right);
    };
    const yPosition = (value: number) =>
      height -
      margin.bottom -
      ((value - minY) / spanY) * (height - margin.top - margin.bottom);

    context.strokeStyle = "#9aa9a1";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(margin.left, margin.top);
    context.lineTo(margin.left, height - margin.bottom);
    context.lineTo(width - margin.right, height - margin.bottom);
    context.stroke();

    context.strokeStyle = "#3156d3";
    context.lineWidth = 2;
    context.beginPath();
    spectrum.points.forEach((point, index) => {
      const x = xPosition(point[0]);
      const y = yPosition(point[1]);
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.stroke();

    context.fillStyle = "#58655e";
    context.font = "11px system-ui";
    context.textAlign = "center";
    context.fillText(spectrum.x_label, width / 2, height - 10);
    context.fillText(
      reverseX ? String(maxX) : String(minX),
      margin.left,
      height - 23,
    );
    context.fillText(
      reverseX ? String(minX) : String(maxX),
      width - margin.right,
      height - 23,
    );
    context.save();
    context.translate(14, height / 2);
    context.rotate(-Math.PI / 2);
    context.fillText(spectrum.y_label, 0, 0);
    context.restore();
  }, [spectrum]);

  return <canvas ref={canvasRef} className="spectrumCanvas" />;
}

export default function SpectraSection() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState("");
  const [spectra, setSpectra] = useState<Spectrum[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [name, setName] = useState("Example IR spectrum");
  const [spectrumType, setSpectrumType] = useState("Infrared");
  const [xLabel, setXLabel] = useState("Wavenumber (cm⁻¹)");
  const [yLabel, setYLabel] = useState("Absorbance");
  const [content, setContent] = useState(EXAMPLE);
  const [message, setMessage] = useState("");

  const selected = useMemo(
    () => spectra.find((spectrum) => spectrum.id === selectedId) || spectra[0],
    [spectra, selectedId],
  );

  async function refresh(nextProjectId = projectId) {
    if (!nextProjectId) return;
    const response = await fetch(
      `${API_URL}/spectra?project_id=${encodeURIComponent(nextProjectId)}`,
      { cache: "no-store" },
    );
    const payload = (await response.json()) as { spectra: Spectrum[] };
    setSpectra(payload.spectra);
    setSelectedId((current) =>
      payload.spectra.some((spectrum) => spectrum.id === current)
        ? current
        : payload.spectra[0]?.id || "",
    );
  }

  useEffect(() => {
    let active = true;
    void fetch(`${API_URL}/projects`, { cache: "no-store" })
      .then((response) => response.json() as Promise<{ projects: Project[] }>)
      .then(async (payload) => {
        if (!active) return;
        setProjects(payload.projects);
        const firstId = payload.projects[0]?.id || "";
        setProjectId(firstId);
        if (firstId) {
          const response = await fetch(
            `${API_URL}/spectra?project_id=${encodeURIComponent(firstId)}`,
            { cache: "no-store" },
          );
          const spectraPayload = (await response.json()) as {
            spectra: Spectrum[];
          };
          if (active) {
            setSpectra(spectraPayload.spectra);
            setSelectedId(spectraPayload.spectra[0]?.id || "");
          }
        }
      })
      .catch(() => {
        if (active) setMessage("The local spectrum library is unavailable.");
      });
    return () => {
      active = false;
    };
  }, []);

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setName(file.name.replace(/\.[^.]+$/, ""));
    setContent(await file.text());
  }

  async function saveSpectrum() {
    setMessage("");
    try {
      const points = parsePoints(content);
      const response = await fetch(`${API_URL}/spectra`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: projectId,
          name,
          spectrum_type: spectrumType,
          x_label: xLabel,
          y_label: yLabel,
          points,
        }),
      });
      if (!response.ok) throw new Error(await response.text());
      const created = (await response.json()) as Spectrum;
      await refresh(projectId);
      setSelectedId(created.id);
      setMessage(`${points.length} points saved locally.`);
    } catch (reason) {
      setMessage(
        reason instanceof Error ? reason.message : "Spectrum import failed.",
      );
    }
  }

  return (
    <section className="spectraPage">
      <div className="spectraHead">
        <div>
          <p className="eyebrow">LOCAL ANALYTICAL DATA</p>
          <h1>Spectrum desk</h1>
          <p>
            Import simple two-column CSV, TSV or JCAMP peak tables and keep them
            with a project.
          </p>
        </div>
        <select
          value={projectId}
          onChange={(event) => {
            setProjectId(event.target.value);
            void refresh(event.target.value);
          }}
        >
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
      </div>
      <div className="spectraGrid">
        <article className="spectrumImport">
          <div className="sectionTitle">
            <div>
              <span>01 — IMPORT</span>
              <h2>Two-column data</h2>
            </div>
          </div>
          <div className="spectrumFields">
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Spectrum name"
            />
            <select
              value={spectrumType}
              onChange={(event) => setSpectrumType(event.target.value)}
            >
              <option>Infrared</option>
              <option>NMR</option>
              <option>UV–Vis</option>
              <option>Mass spectrum</option>
              <option>Other</option>
            </select>
            <input
              value={xLabel}
              onChange={(event) => setXLabel(event.target.value)}
              placeholder="X axis"
            />
            <input
              value={yLabel}
              onChange={(event) => setYLabel(event.target.value)}
              placeholder="Y axis"
            />
          </div>
          <label className="fileButton">
            Choose CSV / JCAMP file
            <input
              type="file"
              accept=".csv,.tsv,.txt,.jdx,.dx"
              onChange={readFile}
            />
          </label>
          <textarea
            value={content}
            onChange={(event) => setContent(event.target.value)}
          />
          <button
            className="primary wide"
            disabled={!projectId}
            onClick={() => void saveSpectrum()}
          >
            Save spectrum →
          </button>
          {message && <p className="libraryMessage">{message}</p>}
        </article>
        <aside className="spectrumList">
          <div className="sectionTitle">
            <div>
              <span>02 — RECORDS</span>
              <h2>Saved spectra</h2>
            </div>
          </div>
          {spectra.map((spectrum) => (
            <button
              key={spectrum.id}
              className={selected?.id === spectrum.id ? "selected" : ""}
              onClick={() => setSelectedId(spectrum.id)}
            >
              <b>{spectrum.name}</b>
              <small>
                {spectrum.spectrum_type} · {spectrum.points.length} points
              </small>
            </button>
          ))}
          {!spectra.length && <p>No spectra saved in this project.</p>}
        </aside>
        <article className="spectrumPlot">
          <div className="sectionTitle">
            <div>
              <span>03 — VIEW</span>
              <h2>{selected?.name || "Select a spectrum"}</h2>
            </div>
          </div>
          {selected && <SpectrumCanvas spectrum={selected} />}
        </article>
      </div>
    </section>
  );
}
