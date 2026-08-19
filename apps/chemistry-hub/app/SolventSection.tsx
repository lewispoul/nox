"use client";
import { useMemo, useState } from "react";
import { solvents, eluents } from "./solvents";
type SortKey = "polarity" | "bp" | "fp" | "vp";
export default function SolventSection() {
  const [query, setQuery] = useState(""),
    [sort, setSort] = useState<SortKey>("polarity");
  const list = useMemo(
    () =>
      solvents
        .filter((s) =>
          (s.name + s.formula).toLowerCase().includes(query.toLowerCase()),
        )
        .sort((a, b) => a[sort] - b[sort]),
    [query, sort],
  );
  const labels: { key: SortKey; label: string }[] = [
    { key: "polarity", label: "Polarity" },
    { key: "bp", label: "Boiling point" },
    { key: "fp", label: "Freezing point" },
    { key: "vp", label: "Vapor pressure" },
  ];
  return (
    <section className="solventPage">
      <div className="solventHead">
        <div>
          <p className="eyebrow">SOLVENT DESK REFERENCE</p>
          <h1>Solvents, at a glance.</h1>
          <p>
            Compare polarity, volatility and phase-change data, then choose a
            practical TLC or column starting point.
          </p>
        </div>
        <input
          className="search"
          aria-label="Search solvents"
          placeholder="Search solvent or formula…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>{" "}
      <div className="solventTabs">
        {labels.map((x) => (
          <button
            key={x.key}
            className={sort === x.key ? "on" : ""}
            onClick={() => setSort(x.key)}
          >
            Sort: {x.label}
          </button>
        ))}
      </div>
      <div className="solventGrid">
        <article className="polarityChart">
          <div className="sectionTitle">
            <div>
              <span>RELATIVE POLARITY</span>
              <h2>Least → most polar</h2>
            </div>
            <small>Reichardt relative scale, water = 1.000</small>
          </div>
          <div className="bars">
            {[...list]
              .sort((a, b) => a.polarity - b.polarity)
              .map((s) => (
                <div className="barRow" key={s.name}>
                  <b>{s.name}</b>
                  <div>
                    <i style={{ width: Math.max(1, s.polarity * 100) + "%" }} />
                  </div>
                  <strong>{s.polarity.toFixed(3)}</strong>
                </div>
              ))}
          </div>
        </article>
        <article className="eluentGuide">
          <div className="sectionTitle">
            <div>
              <span>NORMAL-PHASE SILICA</span>
              <h2>Common eluent mixes</h2>
            </div>
            <small>Ratios v/v • TLC starting points</small>
          </div>
          <div className="eluentList">
            {eluents.map((e) => (
              <div key={e[1] + e[2]}>
                <span>{e[0]}</span>
                <b>{e[1]}</b>
                <strong>{e[2]}</strong>
                <p>{e[3]}</p>
              </div>
            ))}
          </div>
          <p className="solventWarning">
            Aim for Rf 0.25–0.35 before transferring a TLC system to flash
            chromatography. Verify miscibility, hazards and compound stability
            first.
          </p>
        </article>
      </div>{" "}
      <article className="propertyTable">
        <div className="sectionTitle">
          <div>
            <span>PHYSICAL PROPERTIES</span>
            <h2>Common solvent table</h2>
          </div>
          <small>Boiling/freezing at ≈1 atm • vapor pressure at 20 °C</small>
        </div>
        <div className="tableScroll">
          <table>
            <thead>
              <tr>
                <th>Solvent</th>
                <th>Formula</th>
                <th>Rel. polarity</th>
                <th>Boiling °C</th>
                <th>Freezing °C</th>
                <th>
                  Vapor pressure
                  <br />
                  mmHg @ 20 °C
                </th>
                <th>Water</th>
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.name}>
                  <td>
                    <b>{s.name}</b>
                  </td>
                  <td>{s.formula}</td>
                  <td>{s.polarity.toFixed(3)}</td>
                  <td>{s.bp}</td>
                  <td>{s.fp}</td>
                  <td>
                    <span className={s.vp > 150 ? "volatile" : ""}>{s.vp}</span>
                  </td>
                  <td>{s.water}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="tableNotes">
          <p>
            <b>Freezing point:</b> pure-solvent values; impurities can shift the
            observed value.
          </p>
          <p>
            <b>Vapor pressure:</b> temperature-sensitive reference values.
            Higher means more volatile.
          </p>
          <p>
            <b>Safety:</b> consult the current SDS and approved SOP before
            selection or scale-up.
          </p>
        </div>
      </article>
    </section>
  );
}
