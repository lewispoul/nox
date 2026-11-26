"use client";
import { useMemo, useState } from "react";
import { elements, tableRows, Element } from "./data";
import SolventSection from "./SolventSection";
import ChromatographySection from "./ChromatographySection";
import SystemStatusSection from "./SystemStatusSection";
import CalculationsSection from "./CalculationsSection";
import LibrarySection from "./LibrarySection";
import SpectraSection from "./SpectraSection";
import { tools as expandedTools } from "./calculators";
type Tab =
  | "home"
  | "chromatography"
  | "periodic"
  | "calculators"
  | "solvents"
  | "lab"
  | "calculations"
  | "library"
  | "spectra"
  | "system";
type Tool = {
  id: string;
  name: string;
  category: string;
  formula: string;
  unit: string;
  fields: { key: string; label: string; value: number }[];
  calc: (v: Record<string, number>) => number;
};
const tools: Tool[] = [
  {
    id: "moles",
    name: "Mass ↔ moles",
    category: "Stoichiometry",
    formula: "n = m / M",
    unit: "mol",
    fields: [
      { key: "m", label: "Mass (g)", value: 10 },
      { key: "M", label: "Molar mass (g/mol)", value: 180.16 },
    ],
    calc: (v) => v.m / v.M,
  },
  {
    id: "molarity",
    name: "Molarity",
    category: "Solutions",
    formula: "c = n / V",
    unit: "mol/L",
    fields: [
      { key: "n", label: "Amount (mol)", value: 0.25 },
      { key: "V", label: "Volume (L)", value: 0.5 },
    ],
    calc: (v) => v.n / v.V,
  },
  {
    id: "dilution",
    name: "Solution dilution",
    category: "Solutions",
    formula: "C₁V₁ = C₂V₂",
    unit: "mL stock",
    fields: [
      { key: "c1", label: "Stock C₁", value: 2 },
      { key: "c2", label: "Target C₂", value: 0.1 },
      { key: "v2", label: "Final volume (mL)", value: 500 },
    ],
    calc: (v) => (v.c2 * v.v2) / v.c1,
  },
  {
    id: "yield",
    name: "Percent yield",
    category: "Reactions",
    formula: "actual / theoretical × 100",
    unit: "%",
    fields: [
      { key: "a", label: "Actual yield (g)", value: 4.2 },
      { key: "t", label: "Theoretical yield (g)", value: 5 },
    ],
    calc: (v) => (100 * v.a) / v.t,
  },
  {
    id: "gas",
    name: "Ideal gas law",
    category: "Physical chemistry",
    formula: "PV = nRT",
    unit: "L",
    fields: [
      { key: "n", label: "Amount (mol)", value: 1 },
      { key: "T", label: "Temperature (K)", value: 298.15 },
      { key: "P", label: "Pressure (atm)", value: 1 },
    ],
    calc: (v) => (v.n * 0.082057 * v.T) / v.P,
  },
  {
    id: "ph",
    name: "pH from [H⁺]",
    category: "Acid–base",
    formula: "pH = −log₁₀[H⁺]",
    unit: "pH",
    fields: [{ key: "h", label: "[H⁺] (mol/L)", value: 0.0001 }],
    calc: (v) => -Math.log10(v.h),
  },
  {
    id: "buffer",
    name: "Buffer pH",
    category: "Acid–base",
    formula: "pH = pKa + log₁₀([A⁻]/[HA])",
    unit: "pH",
    fields: [
      { key: "pka", label: "pKa", value: 4.76 },
      { key: "base", label: "[A⁻]", value: 0.1 },
      { key: "acid", label: "[HA]", value: 0.1 },
    ],
    calc: (v) => v.pka + Math.log10(v.base / v.acid),
  },
  {
    id: "beer",
    name: "Beer–Lambert law",
    category: "Analytical",
    formula: "A = εbc",
    unit: "absorbance",
    fields: [
      { key: "e", label: "ε (L mol⁻¹ cm⁻¹)", value: 12000 },
      { key: "b", label: "Path length (cm)", value: 1 },
      { key: "c", label: "Concentration (mol/L)", value: 0.00005 },
    ],
    calc: (v) => v.e * v.b * v.c,
  },
  {
    id: "gibbs",
    name: "Gibbs free energy",
    category: "Thermodynamics",
    formula: "ΔG = ΔH − TΔS",
    unit: "kJ/mol",
    fields: [
      { key: "h", label: "ΔH (kJ/mol)", value: -92 },
      { key: "T", label: "Temperature (K)", value: 298.15 },
      { key: "s", label: "ΔS (J/mol·K)", value: -198 },
    ],
    calc: (v) => v.h - (v.T * v.s) / 1000,
  },
  {
    id: "half",
    name: "Radioactive decay",
    category: "Kinetics",
    formula: "N = N₀(1/2)^(t/t½)",
    unit: "remaining",
    fields: [
      { key: "n", label: "Initial amount", value: 100 },
      { key: "t", label: "Elapsed time", value: 12 },
      { key: "h", label: "Half-life", value: 6 },
    ],
    calc: (v) => v.n * Math.pow(0.5, v.t / v.h),
  },
  {
    id: "rf",
    name: "TLC retention factor",
    category: "Lab",
    formula: "Rf = analyte distance / solvent front",
    unit: "Rf",
    fields: [
      { key: "a", label: "Spot distance (cm)", value: 3.2 },
      { key: "f", label: "Solvent front (cm)", value: 5.8 },
    ],
    calc: (v) => v.a / v.f,
  },
  {
    id: "bp",
    name: "Boiling point vs pressure",
    category: "Thermodynamics",
    formula: "Clausius–Clapeyron estimate",
    unit: "°C",
    fields: [
      { key: "tb", label: "Normal boiling point (°C)", value: 78.37 },
      { key: "dh", label: "ΔHvap (kJ/mol)", value: 38.6 },
      { key: "p", label: "Pressure (mmHg)", value: 100 },
    ],
    calc: (v) =>
      1 / (1 / (v.tb + 273.15) - (8.314 / v.dh / 1000) * Math.log(v.p / 760)) -
      273.15,
  },
];
const replacedCalculatorIds = new Set([
  "mass-to-moles",
  "molarity",
  "dilution",
  "percent-yield",
  "ideal-gas",
  "ph-from-h",
  "buffer-ph",
  "beer-lambert",
  "gibbs",
  "radioactive-decay",
  "tlc-rf",
  "boiling-pressure",
]);
const calculatorTools = [
  ...tools,
  ...expandedTools.filter(
    (candidate) => !replacedCalculatorIds.has(candidate.id),
  ),
];
const cats = [
  "All",
  ...Array.from(new Set(calculatorTools.map((tool) => tool.category))),
];
export default function Home() {
  const [tab, setTab] = useState<Tab>("home"),
    [periodicQuery, setPeriodicQuery] = useState(""),
    [selected, setSelected] = useState<Element>(elements[5]);
  const [calculatorQuery, setCalculatorQuery] = useState(""),
    [tool, setTool] = useState(calculatorTools[0]),
    [cat, setCat] = useState("All"),
    [values, setValues] = useState<Record<string, number>>(() =>
      Object.fromEntries(
        calculatorTools[0].fields.map((f) => [f.key, f.value]),
      ),
    ),
    [history, setHistory] = useState<string[]>(() => {
      if (typeof window === "undefined") return [];
      try {
        const stored = JSON.parse(localStorage.getItem("chem-history") || "[]");
        return Array.isArray(stored) ? stored : [];
      } catch {
        return [];
      }
    });
  const result = useMemo(() => {
    try {
      return tool.calc(values);
    } catch {
      return NaN;
    }
  }, [tool, values]);
  const filtered = calculatorTools.filter(
    (t) =>
      (cat === "All" || t.category === cat) &&
      t.name.toLowerCase().includes(calculatorQuery.toLowerCase()),
  );
  function save() {
    const line =
      tool.name + ": " + Number(result).toPrecision(6) + " " + tool.unit;
    const h = [line, ...history].slice(0, 8);
    setHistory(h);
    localStorage.setItem("chem-history", JSON.stringify(h));
  }
  return (
    <main>
      <header>
        <button className="brand" onClick={() => setTab("home")}>
          <span className="mark">N</span>
          <span>
            <b>Chemistry Hub</b>
            <br />
            <small>Independent Nox workspace</small>
          </span>
        </button>
        <nav>
          {(
            [
              "home",
              "chromatography",
              "periodic",
              "calculators",
              "solvents",
              "lab",
              "library",
              "calculations",
              "spectra",
              "system",
            ] as Tab[]
          ).map((x) => (
            <button
              key={x}
              className={tab === x ? "active" : ""}
              onClick={() => setTab(x)}
            >
              {x === "chromatography"
                ? "Chromatography"
                : x === "periodic"
                  ? "Periodic table"
                  : x === "calculators"
                    ? "Calculators"
                    : x === "solvents"
                      ? "Solvents"
                      : x === "lab"
                        ? "Lab tools"
                        : x === "library"
                          ? "Library"
                          : x === "calculations"
                            ? "Calculations"
                            : x === "spectra"
                              ? "Spectra"
                              : x === "system"
                                ? "System"
                                : "Overview"}
            </button>
          ))}
        </nav>
        <span className="offline">● Local & private</span>
      </header>
      {tab === "home" && (
        <section className="home">
          <div className="hero">
            <p className="eyebrow">NOX-POWERED CHEMISTRY WORKSPACE</p>
            <h1>
              One bench.
              <br />
              <em>Smarter separations.</em>
            </h1>
            <p>
              Draw a reaction, scout an eluent, explore the elements, and run
              everyday lab calculations in one private workspace.
            </p>
            <div>
              <button
                className="primary"
                onClick={() => setTab("chromatography")}
              >
                Optimize a separation →
              </button>
              <button
                className="secondary"
                onClick={() => setTab("calculators")}
              >
                Open calculators
              </button>
            </div>
          </div>{" "}
          <div className="featureGrid">
            <button
              type="button"
              className="feature chromFeature"
              onClick={() => setTab("chromatography")}
            >
              <span>01 — PREDICT</span>
              <h2>
                From reaction drawing
                <br />
                to a first TLC.
              </h2>
              <p>
                Compare normal-phase silica retention, uncertainty, and
                separation across practical binary eluents.
              </p>
              <b>Open chromatography copilot →</b>
            </button>
            <button
              type="button"
              className="feature periodicCard"
              onClick={() => setTab("periodic")}
            >
              <span>02 — REFERENCE</span>
              <h2>
                118 elements,
                <br />
                one living table.
              </h2>
              <p>
                Search by name, symbol, or number. Inspect mass, family, group,
                period, and standard state.
              </p>
              <b>Open periodic table →</b>
            </button>
            <button
              type="button"
              className="feature calcCard"
              onClick={() => setTab("calculators")}
            >
              <span>03 — CALCULATE</span>
              <h2>Lab math without the clutter.</h2>
              <p>
                Stoichiometry, solutions, acid–base, thermodynamics, kinetics,
                analytical and physical chemistry.
              </p>
              <b>Browse calculator library →</b>
            </button>
          </div>
          <div className="stats">
            <div>
              <strong>3</strong>
              <span>eluent families</span>
            </div>
            <div>
              <strong>118</strong>
              <span>elements</span>
            </div>
            <div>
              <strong>0</strong>
              <span>data sent online</span>
            </div>
          </div>
        </section>
      )}{" "}
      {tab === "chromatography" && <ChromatographySection />}{" "}
      {tab === "periodic" && (
        <section className="workspace">
          <div className="titleRow">
            <div>
              <p className="eyebrow">ELEMENT EXPLORER</p>
              <h1>Periodic table</h1>
            </div>
            <input
              className="search"
              placeholder="Search element, symbol, or number…"
              value={periodicQuery}
              onChange={(e) => setPeriodicQuery(e.target.value)}
            />
          </div>
          <div className="tableWrap">
            <div className="ptable">
              {tableRows.map((row, ri) =>
                row.map((z, gi) => {
                  const e = elements[z - 1];
                  const hit =
                    !periodicQuery ||
                    e?.name
                      .toLowerCase()
                      .includes(periodicQuery.toLowerCase()) ||
                    e?.symbol.toLowerCase() === periodicQuery.toLowerCase() ||
                    String(z) === periodicQuery;
                  return z ? (
                    <button
                      key={z}
                      className={"element " + e.category + (hit ? "" : " dim")}
                      style={{ gridColumn: gi + 1, gridRow: ri + 1 }}
                      onClick={() => setSelected(e)}
                    >
                      <small>{z}</small>
                      <strong>{e.symbol}</strong>
                      <span>{e.name}</span>
                      <i>{e.mass}</i>
                    </button>
                  ) : null;
                }),
              )}
            </div>{" "}
            <div className="fblock">
              <span>Lanthanides</span>
              {elements.slice(56, 71).map((e) => (
                <button
                  className={"element " + e.category}
                  key={e.z}
                  onClick={() => setSelected(e)}
                >
                  <small>{e.z}</small>
                  <strong>{e.symbol}</strong>
                  <span>{e.name}</span>
                </button>
              ))}
            </div>
            <div className="fblock">
              <span>Actinides</span>
              {elements.slice(88, 103).map((e) => (
                <button
                  className={"element " + e.category}
                  key={e.z}
                  onClick={() => setSelected(e)}
                >
                  <small>{e.z}</small>
                  <strong>{e.symbol}</strong>
                  <span>{e.name}</span>
                </button>
              ))}
            </div>
          </div>
          <aside className="elementPanel">
            <div className={"bigSymbol " + selected.category}>
              {selected.symbol}
            </div>
            <p>ATOMIC NUMBER {selected.z}</p>
            <h2>{selected.name}</h2>
            <dl>
              <div>
                <dt>Atomic mass</dt>
                <dd>{selected.mass} u</dd>
              </div>
              <div>
                <dt>Group / period</dt>
                <dd>
                  {selected.group || "f-block"} / {selected.period}
                </dd>
              </div>
              <div>
                <dt>Family</dt>
                <dd>{selected.category.replaceAll("-", " ")}</dd>
              </div>
              <div>
                <dt>Standard state</dt>
                <dd>{selected.state}</dd>
              </div>
            </dl>
            <p className="note">
              Values are reference data. Verify specialized or safety-critical
              work against your approved source.
            </p>
          </aside>
        </section>
      )}{" "}
      {tab === "calculators" && (
        <section className="workspace calcspace">
          <div className="catalog">
            <p className="eyebrow">CALCULATOR LIBRARY</p>
            <h1>Chemistry calculators</h1>
            <p className="catalogSummary">
              {calculatorTools.length} bench, analytical, spectroscopy and
              computational tools
            </p>
            <input
              className="search"
              placeholder="Find a calculator…"
              value={calculatorQuery}
              onChange={(e) => setCalculatorQuery(e.target.value)}
            />
            <div className="chips">
              {cats.map((c) => (
                <button
                  key={c}
                  className={cat === c ? "on" : ""}
                  onClick={() => setCat(c)}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="toolList">
              {filtered.map((t) => (
                <button
                  key={t.id}
                  className={tool.id === t.id ? "selected" : ""}
                  onClick={() => {
                    setTool(t);
                    setValues(
                      Object.fromEntries(
                        t.fields.map((field) => [field.key, field.value]),
                      ),
                    );
                  }}
                >
                  <span>{t.category}</span>
                  <b>{t.name}</b>
                  <i>→</i>
                </button>
              ))}
            </div>
          </div>
          <div className="calculator">
            <p className="eyebrow">{tool.category.toUpperCase()}</p>
            <h2>{tool.name}</h2>
            <div className="formula">{tool.formula}</div>{" "}
            <div className="fields">
              {tool.fields.map((f) => (
                <label key={f.key}>
                  <span>{f.label}</span>
                  <input
                    type="number"
                    step="any"
                    value={values[f.key] ?? ""}
                    onChange={(e) =>
                      setValues({ ...values, [f.key]: Number(e.target.value) })
                    }
                  />
                </label>
              ))}
            </div>
            <div className="result">
              <span>RESULT</span>
              <strong>
                {Number.isFinite(result)
                  ? Number(result).toLocaleString(undefined, {
                      maximumSignificantDigits: 7,
                    })
                  : "Check inputs"}
              </strong>
              <b>{tool.unit}</b>
            </div>
            <button className="primary wide" onClick={save}>
              Save result
            </button>
            <p className="note">
              This estimate assumes consistent units and idealized conditions.
              Confirm method limits before experimental use.
            </p>
          </div>
          <aside className="history">
            <p className="eyebrow">RECENT RESULTS</p>
            {history.length ? (
              history.map((h, i) => <div key={i}>{h}</div>)
            ) : (
              <p>No saved results yet.</p>
            )}
            <button
              onClick={() => {
                setHistory([]);
                localStorage.removeItem("chem-history");
              }}
            >
              Clear history
            </button>
          </aside>
        </section>
      )}{" "}
      {tab === "solvents" && <SolventSection />}{" "}
      {tab === "library" && <LibrarySection />}{" "}
      {tab === "calculations" && <CalculationsSection />}{" "}
      {tab === "spectra" && <SpectraSection />}{" "}
      {tab === "system" && <SystemStatusSection />}{" "}
      {tab === "lab" && (
        <section className="labpage">
          <p className="eyebrow">AT THE BENCH</p>
          <h1>Lab quick reference</h1>
          <div className="labgrid">
            <article>
              <span>PRESSURE</span>
              <h2>Common conversions</h2>
              <p>1 atm = 760 mmHg = 101.325 kPa</p>
              <p>1 bar = 100 kPa = 750.06 mmHg</p>
              <p>1 Torr ≈ 1 mmHg</p>
            </article>
            <article>
              <span>TEMPERATURE</span>
              <h2>Convert quickly</h2>
              <p>K = °C + 273.15</p>
              <p>°F = (°C × 9/5) + 32</p>
              <p>°C = (°F − 32) × 5/9</p>
            </article>
            <article>
              <span>CONSTANTS</span>
              <h2>Core constants</h2>
              <p>Nₐ = 6.022 140 76 × 10²³ mol⁻¹</p>
              <p>R = 8.314 462 618 J mol⁻¹ K⁻¹</p>
              <p>F = 96 485.33 C mol⁻¹</p>
            </article>
            <article className="safety">
              <span>LAB NOTE</span>
              <h2>Calculation is not a safety assessment.</h2>
              <p>
                Check the SDS, compatibility, pressure rating, scale,
                ventilation and your approved SOP before work.
              </p>
            </article>
          </div>
        </section>
      )}
      <footer>
        <span>CHEMISTRY HUB</span>
        <span>Local-first • Browser-based • Built for Windows</span>
      </footer>
    </main>
  );
}
