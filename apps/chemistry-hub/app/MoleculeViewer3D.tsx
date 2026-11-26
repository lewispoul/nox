"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  data: string;
  format: "sdf" | "xyz";
  label?: string;
};

export default function MoleculeViewer3D({ data, format, label }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let cleanup = () => {};

    void import("3dmol")
      .then(($3Dmol) => {
        if (!active || !containerRef.current) return;
        const viewer = $3Dmol.createViewer(containerRef.current, {
          backgroundColor: "#f7f8f3",
          antialias: true,
        });
        viewer.addModel(data, format);
        viewer.setStyle(
          {},
          {
            stick: { radius: 0.16, colorscheme: "Jmol" },
            sphere: { scale: 0.27, colorscheme: "Jmol" },
          },
        );
        viewer.zoomTo();
        viewer.render();
        const resize = () => viewer.resize();
        window.addEventListener("resize", resize);
        cleanup = () => {
          window.removeEventListener("resize", resize);
          viewer.clear();
        };
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : "The 3D viewer could not be loaded.",
          );
        }
      });

    return () => {
      active = false;
      cleanup();
    };
  }, [data, format]);

  return (
    <div className="moleculeViewerShell">
      {label && <span className="viewerLabel">{label}</span>}
      <div ref={containerRef} className="moleculeViewerCanvas" />
      {error && <div className="calculationError">{error}</div>}
      <small>Drag to rotate · scroll to zoom · right-drag to translate</small>
    </div>
  );
}
