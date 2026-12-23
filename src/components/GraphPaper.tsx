"use client";

import { useId, useState } from "react";
import { ApiError } from "@/lib/api";
import { graphAlt, rangeProblem, ticks, type Range } from "@/lib/graphPaper";
import { useSay } from "@/lib/say";
import { type MediaRef, uploadPicture } from "@/lib/media";

const SIZE = 600;
const MARGIN = 36;

/** Draws the grid on a canvas, with the axes through zero when zero is in range, and returns it as a PNG file. */
function draw(r: Range): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const g = canvas.getContext("2d");
  if (!g) return Promise.reject(new Error("no canvas"));
  const inner = SIZE - 2 * MARGIN;
  const px = (x: number) => MARGIN + ((x - r.xMin) / (r.xMax - r.xMin)) * inner;
  const py = (y: number) => MARGIN + ((r.yMax - y) / (r.yMax - r.yMin)) * inner;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, SIZE, SIZE);
  g.font = "14px sans-serif";
  g.textAlign = "center";
  g.fillStyle = "#222222";
  g.strokeStyle = "#cccccc";
  g.lineWidth = 1;
  for (const x of ticks(r.xMin, r.xMax)) {
    g.beginPath(); g.moveTo(px(x), MARGIN); g.lineTo(px(x), SIZE - MARGIN); g.stroke();
    g.fillText(String(x), px(x), SIZE - MARGIN + 18);
  }
  g.textAlign = "right";
  for (const y of ticks(r.yMin, r.yMax)) {
    g.beginPath(); g.moveTo(MARGIN, py(y)); g.lineTo(SIZE - MARGIN, py(y)); g.stroke();
    g.fillText(String(y), MARGIN - 6, py(y) + 5);
  }
  g.strokeStyle = "#222222";
  g.lineWidth = 2;
  const axisX = Math.min(Math.max(0, r.xMin), r.xMax);
  const axisY = Math.min(Math.max(0, r.yMin), r.yMax);
  g.beginPath(); g.moveTo(px(axisX), MARGIN); g.lineTo(px(axisX), SIZE - MARGIN); g.stroke();
  g.beginPath(); g.moveTo(MARGIN, py(axisY)); g.lineTo(SIZE - MARGIN, py(axisY)); g.stroke();
  return new Promise((resolve, reject) => canvas.toBlob(
    (b) => (b ? resolve(new File([b], "graph.png", { type: "image/png" })) : reject(new Error("no png"))), "image/png"));
}

/**
 * Gap 52: "Draw a graph" for a pin question. The teacher picks the axis ends, the grid is drawn and added as the question's
 * picture (with a description for screen readers); they then place the right circle on it as for any pin answer.
 */
export function GraphPaper({ onPicture }: { onPicture: (p: MediaRef) => void }) {
  const say = useSay();
  const id = useId();
  const [r, setR] = useState<Range>({ xMin: -5, xMax: 5, yMin: -5, yMax: 5 });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const field = (key: keyof Range, label: string) => (
    <label key={key} htmlFor={id + key}>{say.known(label)}
      <input id={id + key} type="number" value={r[key]} onChange={(e) => setR({ ...r, [key]: Number(e.target.value) })} />
    </label>
  );
  async function make() {
    const bad = rangeProblem(r);
    if (bad) { setProblem(bad); return; }
    setBusy(true);
    setProblem(null);
    try {
      const up = await uploadPicture(await draw(r));
      onPicture({ mediaId: up.mediaId, alt: graphAlt(r), url: up.url, width: up.width, height: up.height });
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Quiz could not make that graph. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="field">
      <summary>{say("Draw a graph grid for this question")}</summary>
      <div className="row" style={{ gap: 12, flexWrap: "wrap" }}>
        {field("xMin", "x from")}{field("xMax", "x to")}{field("yMin", "y from")}{field("yMax", "y to")}
      </div>
      <button type="button" className="btn btn-light" disabled={busy} onClick={() => void make()}>
        {busy ? say("Making…") : say("Use this grid as the picture")}
      </button>
      <p className="hint">{say("Then place the right circle on it. Students pin the point on the grid.")}</p>
      {problem && <p className="hint hint-danger" role="alert">{say.known(problem)}</p>}
    </details>
  );
}
