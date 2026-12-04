"use client";

import { useCallback, useEffect, useState } from "react";

type Engine = {
  id: string;
  name: string;
  category: string;
  required: boolean;
  available: boolean;
  state: "ready" | "not_installed" | "not_configured" | "error";
  version: string | null;
  path: string | null;
  detail: string;
};

type EngineResponse = {
  checked_at: string;
  summary: {
    available: number;
    total: number;
    core_ready: boolean;
    quantum_ready: boolean;
  };
  engines: Engine[];
};

const ENGINE_URL = "http://127.0.0.1:8080/system/engines";

const stateLabels: Record<Engine["state"], string> = {
  ready: "Ready",
  not_installed: "Not installed",
  not_configured: "Local mode",
  error: "Needs attention",
};

async function requestEngineStatus(): Promise<EngineResponse> {
  const response = await fetch(ENGINE_URL, { cache: "no-store" });
  if (!response.ok) throw new Error(`Nox returned ${response.status}`);
  return (await response.json()) as EngineResponse;
}

export default function SystemStatusSection() {
  const [data, setData] = useState<EngineResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await requestEngineStatus());
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "The local engine status could not be read.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void requestEngineStatus()
      .then((response) => {
        if (active) setData(response);
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setError(
          reason instanceof Error
            ? reason.message
            : "The local engine status could not be read.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="systemPage">
      <div className="systemHead">
        <div>
          <p className="eyebrow">LOCAL ENGINE ROOM</p>
          <h1>Scientific engine status</h1>
          <p>
            See exactly which chemistry engines Nox can use before starting a
            calculation.
          </p>
        </div>
        <button
          className="secondary"
          onClick={() => void refresh()}
          disabled={loading}
        >
          {loading ? "Checking…" : "Refresh status"}
        </button>
      </div>

      {error && (
        <div className="systemError" role="alert">
          <strong>Nox API is unavailable.</strong>
          <span>{error}</span>
        </div>
      )}

      {data && (
        <>
          <div
            className={
              data.summary.core_ready
                ? "systemSummary ready"
                : "systemSummary warn"
            }
          >
            <div>
              <span>CORE WORKSPACE</span>
              <strong>
                {data.summary.core_ready ? "Ready" : "Needs attention"}
              </strong>
            </div>
            <div>
              <span>AVAILABLE ENGINES</span>
              <strong>
                {data.summary.available} / {data.summary.total}
              </strong>
            </div>
            <div>
              <span>QUANTUM WORKFLOW</span>
              <strong>
                {data.summary.quantum_ready ? "xTB ready" : "xTB required"}
              </strong>
            </div>
          </div>

          <div className="engineGrid">
            {data.engines.map((engine) => (
              <article
                className={`engineCard ${engine.state}`}
                key={engine.id}
              >
                <div className="engineCardTop">
                  <span>{engine.category}</span>
                  <b>{stateLabels[engine.state]}</b>
                </div>
                <h2>{engine.name}</h2>
                <p>{engine.detail}</p>
                <dl>
                  <div>
                    <dt>Version</dt>
                    <dd>{engine.version || "—"}</dd>
                  </div>
                  <div>
                    <dt>Role</dt>
                    <dd>{engine.required ? "Core" : "Optional"}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>

          <p className="systemChecked">
            Last checked {new Date(data.checked_at).toLocaleString()}. Status is
            read directly from the active local Nox runtime.
          </p>
        </>
      )}
    </section>
  );
}
