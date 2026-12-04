"use client";

import type { ComponentType } from "react";
import { useEffect, useMemo, useState } from "react";
import type { Ketcher, StructServiceProvider } from "ketcher-core";
import "ketcher-react/dist/index.css";

type CompoundRole = "reactant" | "product" | "impurity" | "unknown";
type ModelStatus = "checking" | "online" | "offline";

type Compound = {
  name: string;
  smiles: string;
  role: CompoundRole;
};

type Observation = {
  compound_name: string;
  family: "hexane_ethyl_acetate" | "dcm_methanol" | "hexane_diethyl_ether";
  strong_fraction: number;
  rf: number;
};

type Prediction = {
  name: string;
  role: CompoundRole;
  smiles: string;
  rf: number;
  rf_uncertainty: number;
  column_volumes: number;
  confidence: "high" | "medium" | "low";
  nearest_training_similarity: number;
  calibrated: boolean;
  descriptors: Record<string, number>;
};

type Recommendation = {
  rank: number;
  score: number;
  family: Observation["family"];
  eluent: string;
  ratio_weak_to_strong: string;
  strong_fraction: number;
  target_rf: number;
  nearest_delta_cv: number;
  predictions: Prediction[];
  safety_note: string;
  provisional_flash_gradient: {
    start_strong_percent: number;
    end_strong_percent: number;
    gradient_column_volumes: number;
    status: string;
  };
};

type ChromatographyResult = {
  stationary_phase: string;
  target_compound: string;
  target_rf_window: [number, number];
  recommendations: Recommendation[];
  best_per_eluent_family: Recommendation[];
  calibration_points_used: number;
  model: {
    model_version: string;
    metrics: Record<
      string,
      { mae: number; r2: number; holdout_compounds: number }
    >;
  };
  limitations: string[];
};

type KetcherEditorProps = {
  staticResourcesUrl: string;
  structServiceProvider: StructServiceProvider;
  onInit: (instance: Ketcher) => void;
  disableMacromoleculesEditor?: boolean;
};

const API_URL = "http://127.0.0.1:8080/predict/chromatography/v1";
const EXAMPLE_REACTION = "CC(=O)c1ccccc1>>CC(O)c1ccccc1";
const DEFAULT_COMPOUNDS: Compound[] = [
  { name: "Starting material", smiles: "CC(=O)c1ccccc1", role: "reactant" },
  { name: "Target product", smiles: "CC(O)c1ccccc1", role: "product" },
];

const FAMILY_LABELS: Record<Observation["family"], string> = {
  hexane_ethyl_acetate: "Hexane / ethyl acetate",
  dcm_methanol: "DCM / methanol",
  hexane_diethyl_ether: "Hexane / diethyl ether",
};

function fragments(value: string): string[] {
  return value
    .split(".")
    .map((item) => item.trim())
    .filter(Boolean);
}

function compoundsFromReaction(smiles: string): Compound[] {
  const sections = smiles.trim().split(">");
  if (sections.length !== 3) {
    return fragments(smiles).map((item, index) => ({
      name: `Compound ${index + 1}`,
      smiles: item,
      role: "unknown",
    }));
  }

  const [reactants, reagents, products] = sections.map(fragments);
  return [
    ...reactants.map((item, index) => ({
      name: `Reactant ${index + 1}`,
      smiles: item,
      role: "reactant" as const,
    })),
    ...reagents.map((item, index) => ({
      name: `Other ${index + 1}`,
      smiles: item,
      role: "unknown" as const,
    })),
    ...products.map((item, index) => ({
      name: `Product ${index + 1}`,
      smiles: item,
      role: "product" as const,
    })),
  ];
}

function KetcherCanvas({ onReady }: { onReady: (instance: Ketcher) => void }) {
  const [EditorComponent, setEditorComponent] =
    useState<ComponentType<KetcherEditorProps> | null>(null);
  const [provider, setProvider] = useState<StructServiceProvider | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    Promise.all([import("ketcher-react"), import("ketcher-standalone")])
      .then(([reactModule, standaloneModule]) => {
        if (!mounted) return;
        setEditorComponent(
          () => reactModule.Editor as ComponentType<KetcherEditorProps>,
        );
        setProvider(new standaloneModule.StandaloneStructServiceProvider());
      })
      .catch((reason: unknown) => {
        if (mounted) {
          setError(
            reason instanceof Error
              ? reason.message
              : "The structure editor could not load.",
          );
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (error) return <div className="editorFallback">{error}</div>;
  if (!EditorComponent || !provider) {
    return (
      <div className="editorFallback">Loading the local reaction editor…</div>
    );
  }

  return (
    <EditorComponent
      staticResourcesUrl="/"
      structServiceProvider={provider}
      onInit={onReady}
      disableMacromoleculesEditor
    />
  );
}

function confidenceLabel(predictions: Prediction[]) {
  if (predictions.some((item) => item.confidence === "low")) return "Low";
  if (predictions.some((item) => item.confidence === "medium")) return "Medium";
  return "High";
}

export default function ChromatographySection() {
  const [modelStatus, setModelStatus] = useState<ModelStatus>("checking");
  const [modelNote, setModelNote] = useState("Checking the local Nox model…");
  const [ketcher, setKetcher] = useState<Ketcher | null>(null);
  const [reactionSmiles, setReactionSmiles] = useState(EXAMPLE_REACTION);
  const [compounds, setCompounds] = useState<Compound[]>(DEFAULT_COMPOUNDS);
  const [targetIndex, setTargetIndex] = useState(1);
  const [targetLow, setTargetLow] = useState(0.15);
  const [targetHigh, setTargetHigh] = useState(0.35);
  const [observations, setObservations] = useState<Observation[]>([]);
  const [draftObservation, setDraftObservation] = useState({
    compound_name: DEFAULT_COMPOUNDS[1].name,
    family: "hexane_ethyl_acetate" as Observation["family"],
    strong_percent: 20,
    rf: 0.3,
  });
  const [result, setResult] = useState<ChromatographyResult | null>(null);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${API_URL}/model`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("The model is unavailable.");
        const metadata = (await response.json()) as { model_version?: string };
        setModelStatus("online");
        setModelNote(
          `${metadata.model_version ?? "Nox TLC model"} ready on this computer`,
        );
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setModelStatus("offline");
        setModelNote(
          reason instanceof Error
            ? `${reason.message} Open Chemistry Hub with its launcher to start Nox.`
            : "Open Chemistry Hub with its launcher to start Nox.",
        );
      });
    return () => controller.abort();
  }, []);

  const best = result?.recommendations[0];
  const validObservationNames = useMemo(
    () => new Set(compounds.map((compound) => compound.name)),
    [compounds],
  );

  function updateCompound(index: number, patch: Partial<Compound>) {
    setCompounds((current) =>
      current.map((compound, compoundIndex) =>
        compoundIndex === index ? { ...compound, ...patch } : compound,
      ),
    );
    setResult(null);
  }

  function removeCompound(index: number) {
    setCompounds((current) =>
      current.filter((_, compoundIndex) => compoundIndex !== index),
    );
    setTargetIndex((current) => {
      if (current === index) return 0;
      return current > index ? current - 1 : current;
    });
    setResult(null);
  }

  async function loadExample() {
    setMessage("");
    setReactionSmiles(EXAMPLE_REACTION);
    setCompounds(DEFAULT_COMPOUNDS);
    setTargetIndex(1);
    setResult(null);
    if (ketcher) {
      try {
        await ketcher.setMolecule(EXAMPLE_REACTION);
      } catch (reason) {
        setMessage(
          reason instanceof Error
            ? reason.message
            : "Could not load the example drawing.",
        );
      }
    }
  }

  async function importDrawing() {
    if (!ketcher) {
      setMessage("The reaction editor is still loading.");
      return;
    }
    try {
      const smiles = await ketcher.getSmiles();
      const parsed = compoundsFromReaction(smiles);
      if (parsed.length < 2) {
        throw new Error(
          "Draw at least two compounds or a reaction before importing.",
        );
      }
      if (parsed.length > 8) {
        throw new Error("The model accepts at most eight compounds at once.");
      }
      setReactionSmiles(smiles);
      setCompounds(parsed);
      const firstProduct = parsed.findIndex(
        (compound) => compound.role === "product",
      );
      setTargetIndex(firstProduct >= 0 ? firstProduct : 0);
      setDraftObservation((current) => ({
        ...current,
        compound_name: parsed[0].name,
      }));
      setResult(null);
      setMessage(
        "Structures imported. Check salts, counterions, names, and the target before prediction.",
      );
    } catch (reason) {
      setMessage(
        reason instanceof Error
          ? reason.message
          : "Could not read the drawing.",
      );
    }
  }

  async function analyze() {
    setMessage("");
    setResult(null);
    if (compounds.length < 2 || compounds.length > 8) {
      setMessage("Provide between two and eight compounds.");
      return;
    }
    if (
      new Set(compounds.map((compound) => compound.name.trim())).size !==
      compounds.length
    ) {
      setMessage("Each compound needs a unique name.");
      return;
    }
    if (
      compounds.some(
        (compound) => !compound.name.trim() || !compound.smiles.trim(),
      )
    ) {
      setMessage("Every compound needs a name and a SMILES structure.");
      return;
    }

    setWorking(true);
    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          compounds,
          target_index: targetIndex,
          target_rf_low: targetLow,
          target_rf_high: targetHigh,
          observations: observations.filter((item) =>
            validObservationNames.has(item.compound_name),
          ),
        }),
      });
      const payload = (await response.json()) as {
        detail?: string;
      } & Partial<ChromatographyResult>;
      if (!response.ok) {
        throw new Error(
          payload.detail ?? `Prediction failed (${response.status}).`,
        );
      }
      setResult(payload as ChromatographyResult);
      setModelStatus("online");
      setModelNote("Nox model responded successfully on this computer");
    } catch (reason) {
      setModelStatus("offline");
      setMessage(
        reason instanceof Error
          ? reason.message
          : "The local Nox prediction service did not respond.",
      );
    } finally {
      setWorking(false);
    }
  }

  function addObservation() {
    if (!validObservationNames.has(draftObservation.compound_name)) {
      setMessage("Select a compound that is still in the list.");
      return;
    }
    if (draftObservation.rf <= 0 || draftObservation.rf >= 1) {
      setMessage("Measured Rf must be between 0 and 1.");
      return;
    }
    setObservations((current) => [
      ...current,
      {
        compound_name: draftObservation.compound_name,
        family: draftObservation.family,
        strong_fraction: draftObservation.strong_percent / 100,
        rf: draftObservation.rf,
      },
    ]);
    setResult(null);
    setMessage(
      "TLC point added. Run the prediction again to recalibrate that compound and family.",
    );
  }

  return (
    <section className="chromPage">
      <div className="chromHero">
        <div>
          <p className="eyebrow">NOX · NORMAL-PHASE SILICA</p>
          <h1>Chromatography copilot</h1>
          <p>
            Draw a reaction, identify the target, and compare predicted
            retention across three practical eluent families. The ranking
            balances target Rf, separation, uncertainty, and solvent
            practicality.
          </p>
        </div>
        <div className={`modelBadge ${modelStatus}`}>
          <span>
            {modelStatus === "online"
              ? "●"
              : modelStatus === "offline"
                ? "○"
                : "◌"}
          </span>
          <div>
            <b>
              {modelStatus === "online"
                ? "Model ready"
                : modelStatus === "offline"
                  ? "Nox offline"
                  : "Checking Nox"}
            </b>
            <small>{modelNote}</small>
          </div>
        </div>
      </div>

      <div className="chromGrid">
        <article className="dashboardCard sketchCard">
          <div className="cardHeading">
            <div>
              <span>01</span>
              <h2>Draw the reaction</h2>
            </div>
            <small>Powered locally by the open-source Ketcher editor</small>
          </div>
          <div className="ketcherFrame">
            <KetcherCanvas onReady={setKetcher} />
          </div>
          <div className="actionRow">
            <button className="primary" onClick={importDrawing}>
              Import compounds from drawing
            </button>
            <button className="secondary" onClick={loadExample}>
              Load example
            </button>
          </div>
          <div className="reactionString">
            <span>REACTION SMILES</span>
            <code>{reactionSmiles}</code>
          </div>
        </article>

        <aside className="dashboardCard scopeCard">
          <div className="cardHeading">
            <div>
              <span>MODEL</span>
              <h2>What it predicts</h2>
            </div>
          </div>
          <dl>
            <div>
              <dt>Stationary phase</dt>
              <dd>Normal-phase silica</dd>
            </div>
            <div>
              <dt>Mobile phases</dt>
              <dd>3 binary families</dd>
            </div>
            <div>
              <dt>Training data</dt>
              <dd>4,944 TLC records</dd>
            </div>
            <div>
              <dt>Unique structures</dt>
              <dd>348 in source data</dd>
            </div>
          </dl>
          <p className="scopeNote">
            “Affinity” is represented by predicted Rf and column volumes, with
            model uncertainty and similarity to training chemistry. It does not
            calculate a thermodynamic adsorption constant.
          </p>
        </aside>

        <article className="dashboardCard compoundCard">
          <div className="cardHeading">
            <div>
              <span>02</span>
              <h2>Check compounds and target</h2>
            </div>
            <button
              className="smallButton"
              onClick={() =>
                setCompounds((current) => [
                  ...current,
                  {
                    name: `Compound ${current.length + 1}`,
                    smiles: "",
                    role: "unknown",
                  },
                ])
              }
              disabled={compounds.length >= 8}
            >
              + Add manually
            </button>
          </div>
          <div className="compoundRows">
            {compounds.map((compound, index) => (
              <div className="compoundRow" key={`${index}-${compound.role}`}>
                <label
                  className="targetRadio"
                  title="Select purification target"
                >
                  <input
                    type="radio"
                    name="target"
                    checked={targetIndex === index}
                    onChange={() => setTargetIndex(index)}
                  />
                  <span>Target</span>
                </label>
                <input
                  aria-label={`Compound ${index + 1} name`}
                  value={compound.name}
                  onChange={(event) =>
                    updateCompound(index, { name: event.target.value })
                  }
                />
                <input
                  className="smilesInput"
                  aria-label={`${compound.name} SMILES`}
                  value={compound.smiles}
                  onChange={(event) =>
                    updateCompound(index, { smiles: event.target.value })
                  }
                />
                <select
                  aria-label={`${compound.name} role`}
                  value={compound.role}
                  onChange={(event) =>
                    updateCompound(index, {
                      role: event.target.value as CompoundRole,
                    })
                  }
                >
                  <option value="reactant">Reactant</option>
                  <option value="product">Product</option>
                  <option value="impurity">Impurity</option>
                  <option value="unknown">Unknown</option>
                </select>
                <button
                  className="removeButton"
                  onClick={() => removeCompound(index)}
                  disabled={compounds.length <= 2}
                  aria-label={`Remove ${compound.name}`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <p className="inlineNote">
            Disconnected salts may be imported as separate entries. Review
            protonation states, counterions, and all expected impurities before
            using the ranking.
          </p>
        </article>

        <aside className="dashboardCard targetCard">
          <div className="cardHeading">
            <div>
              <span>03</span>
              <h2>Set the target window</h2>
            </div>
          </div>
          <div className="rfWindow">
            <label>
              <span>Minimum target Rf</span>
              <input
                type="number"
                min="0.05"
                max="0.7"
                step="0.01"
                value={targetLow}
                onChange={(event) => setTargetLow(Number(event.target.value))}
              />
            </label>
            <label>
              <span>Maximum target Rf</span>
              <input
                type="number"
                min="0.1"
                max="0.8"
                step="0.01"
                value={targetHigh}
                onChange={(event) => setTargetHigh(Number(event.target.value))}
              />
            </label>
          </div>
          <button
            className="primary wide analyzeButton"
            disabled={working || modelStatus === "checking"}
            onClick={analyze}
          >
            {working ? "Comparing eluents…" : "Optimize separation →"}
          </button>
          <small>
            Default 0.15–0.35 is a practical scouting window for flash
            chromatography.
          </small>
        </aside>
      </div>

      {message && (
        <div className="chromMessage" role="status">
          {message}
        </div>
      )}

      {best && result && (
        <section className="resultsSection">
          <div className="resultsHeading">
            <div>
              <p className="eyebrow">RANKED RESULT</p>
              <h2>Recommended first TLC</h2>
            </div>
            <span>
              {result.calibration_points_used
                ? `${result.calibration_points_used} measured TLC point(s) applied`
                : "Uncalibrated model estimate"}
            </span>
          </div>
          <div className="bestResult">
            <div className="bestSummary">
              <span className="rankPill">#1 · SCORE {best.score}</span>
              <h3>{best.eluent}</h3>
              <strong>{best.ratio_weak_to_strong}</strong>
              <p>
                Predicted target Rf <b>{best.target_rf.toFixed(2)}</b> · nearest
                separation <b>{best.nearest_delta_cv.toFixed(2)} CV</b> ·
                confidence <b>{confidenceLabel(best.predictions)}</b>
              </p>
              <div className="gradientPlan">
                <span>PROVISIONAL FLASH SCOUT</span>
                <b>
                  {best.provisional_flash_gradient.start_strong_percent}% →{" "}
                  {best.provisional_flash_gradient.end_strong_percent}% strong
                  solvent
                </b>
                <small>
                  over {best.provisional_flash_gradient.gradient_column_volumes}{" "}
                  column volumes; confirm by TLC first
                </small>
              </div>
            </div>
            <div className="tlcPanel">
              <div className="tlcPlate">
                <i className="solventFront" />
                <i className="baseline" />
                {best.predictions.map((prediction, index) => (
                  <div className="tlcLane" key={prediction.name}>
                    <span
                      className={`tlcSpot spot${index % 5}`}
                      style={{ bottom: `${9 + prediction.rf * 78}%` }}
                    />
                    <b>{prediction.name}</b>
                    <small>
                      Rf {prediction.rf.toFixed(2)} ±{" "}
                      {prediction.rf_uncertainty.toFixed(2)}
                    </small>
                  </div>
                ))}
              </div>
              <p>
                Virtual TLC plate · positions are predictions, not observations
              </p>
            </div>
          </div>

          <div className="resultGrid">
            <article className="dashboardCard rankingCard">
              <div className="cardHeading">
                <div>
                  <span>TOP 5</span>
                  <h2>Eluent ranking</h2>
                </div>
              </div>
              <div className="rankingTable">
                <div className="rankingHeader">
                  <span>Rank</span>
                  <span>Eluent</span>
                  <span>Ratio</span>
                  <span>Target Rf</span>
                  <span>ΔCV</span>
                  <span>Score</span>
                </div>
                {result.recommendations.map((recommendation) => (
                  <div
                    className="rankingRow"
                    key={`${recommendation.family}-${recommendation.ratio_weak_to_strong}`}
                  >
                    <b>#{recommendation.rank}</b>
                    <span>{recommendation.eluent}</span>
                    <span>{recommendation.ratio_weak_to_strong}</span>
                    <span>{recommendation.target_rf.toFixed(2)}</span>
                    <span>{recommendation.nearest_delta_cv.toFixed(2)}</span>
                    <strong>{recommendation.score.toFixed(1)}</strong>
                  </div>
                ))}
              </div>
            </article>

            <aside className="dashboardCard safetyCard">
              <div className="cardHeading">
                <div>
                  <span>SAFETY</span>
                  <h2>Before the bench</h2>
                </div>
              </div>
              <p>{best.safety_note}</p>
              <p>
                Check the current SDS, waste stream, hood requirements,
                incompatibilities, and your approved chromatography SOP.
              </p>
            </aside>
          </div>

          <article className="dashboardCard calibrationCard">
            <div className="cardHeading">
              <div>
                <span>OPTIONAL</span>
                <h2>Calibrate with one real TLC point</h2>
              </div>
              <small>
                This is the fastest way to adapt the curve to your silica,
                chamber, and sample.
              </small>
            </div>
            <div className="calibrationForm">
              <label>
                <span>Compound</span>
                <select
                  value={draftObservation.compound_name}
                  onChange={(event) =>
                    setDraftObservation({
                      ...draftObservation,
                      compound_name: event.target.value,
                    })
                  }
                >
                  {compounds.map((compound) => (
                    <option key={compound.name}>{compound.name}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>Eluent family</span>
                <select
                  value={draftObservation.family}
                  onChange={(event) =>
                    setDraftObservation({
                      ...draftObservation,
                      family: event.target.value as Observation["family"],
                    })
                  }
                >
                  {Object.entries(FAMILY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Strong solvent (%)</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={draftObservation.strong_percent}
                  onChange={(event) =>
                    setDraftObservation({
                      ...draftObservation,
                      strong_percent: Number(event.target.value),
                    })
                  }
                />
              </label>
              <label>
                <span>Measured Rf</span>
                <input
                  type="number"
                  min="0.01"
                  max="0.99"
                  step="0.01"
                  value={draftObservation.rf}
                  onChange={(event) =>
                    setDraftObservation({
                      ...draftObservation,
                      rf: Number(event.target.value),
                    })
                  }
                />
              </label>
              <button className="secondary" onClick={addObservation}>
                Add TLC point
              </button>
            </div>
            {observations.length > 0 && (
              <div className="observationList">
                {observations.map((item, index) => (
                  <span key={`${item.compound_name}-${index}`}>
                    {item.compound_name} · {FAMILY_LABELS[item.family]} ·{" "}
                    {(item.strong_fraction * 100).toFixed(0)}% · Rf{" "}
                    {item.rf.toFixed(2)}{" "}
                    <button
                      onClick={() =>
                        setObservations((current) =>
                          current.filter(
                            (_, currentIndex) => currentIndex !== index,
                          ),
                        )
                      }
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </article>

          <div className="limitations">
            <b>Model limits</b>
            {result.limitations.map((item) => (
              <p key={item}>• {item}</p>
            ))}
          </div>
        </section>
      )}
    </section>
  );
}
