"use client";

import { useRef, useState } from "react";
import { BOARD, boardPoint, type Stroke, strokePath } from "@/lib/board";
import { useSay } from "@/lib/say";
import { canAddWorkPoint, penWidth, toPicture, WORK_PICTURE } from "@/lib/workDrawing";

/** Draws the strokes on a white square and gives it back as a PNG. */
function picture(strokes: Stroke[]): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = WORK_PICTURE;
  canvas.height = WORK_PICTURE;
  const g = canvas.getContext("2d");
  if (!g) return Promise.resolve(null);
  g.fillStyle = "#fff";
  g.fillRect(0, 0, WORK_PICTURE, WORK_PICTURE);
  g.strokeStyle = "#222";
  g.fillStyle = "#222";
  g.lineWidth = penWidth(WORK_PICTURE);
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const s of strokes) {
    const pts = toPicture(s, WORK_PICTURE);
    if (pts.length === 0) continue;
    if (pts.length === 1) {
      g.beginPath();
      g.arc(pts[0][0], pts[0][1], g.lineWidth / 2, 0, Math.PI * 2);
      g.fill();
      continue;
    }
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (const [x, y] of pts.slice(1)) g.lineTo(x, y);
    g.stroke();
  }
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

/**
 * Part run P10: a drawing pad for Show your work. The student draws with a finger, pen or mouse; Undo and Clear; Use this
 * drawing turns it into a picture for them to check and send, like a photo.
 */
export function WorkDrawPad({ onDone, onCancel }: { onDone: (png: Blob) => void; onCancel: () => void }) {
  const say = useSay();
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const drawing = useRef(false);
  const box = useRef<SVGSVGElement>(null);

  function at(e: React.PointerEvent): [number, number] {
    const r = box.current!.getBoundingClientRect();
    return boardPoint(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
  }
  function down(e: React.PointerEvent) {
    if (!canAddWorkPoint(strokes, true)) { setProblem("The pad is full. Clear it, or use this drawing."); return; }
    box.current?.setPointerCapture(e.pointerId);
    drawing.current = true;
    setStrokes((s) => [...s, at(e)]);
  }
  function move(e: React.PointerEvent) {
    if (!drawing.current) return;
    setStrokes((s) => (canAddWorkPoint(s, false) ? [...s.slice(0, -1), [...s[s.length - 1], ...at(e)]] : s));
  }
  function up() {
    drawing.current = false;
  }
  async function done() {
    const png = await picture(strokes);
    if (!png) { setProblem("This browser could not make a picture of the drawing. Add a photo instead."); return; }
    onDone(png);
  }

  return (
    <div className="board-pad work-draw">
      <svg ref={box} viewBox={`0 0 ${BOARD} ${BOARD}`} className="board-surface" role="img"
           aria-label={say("Drawing pad: draw your working here with a finger, pen or mouse")}
           onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {strokes.map((s, i) => <path key={i} d={strokePath(s)} className="board-ink" />)}
      </svg>
      <div className="row">
        <button type="button" className="btn btn-light" disabled={strokes.length === 0} onClick={() => setStrokes((s) => s.slice(0, -1))}>{say("Undo")}</button>
        <button type="button" className="btn btn-light" disabled={strokes.length === 0} onClick={() => { setStrokes([]); setProblem(null); }}>{say("Clear")}</button>
        <button type="button" className="btn btn-primary" disabled={strokes.length === 0} onClick={() => void done()}>{say("Use this drawing")}</button>
        <button type="button" className="btn btn-light" onClick={onCancel}>{say("Cancel")}</button>
      </div>
      {problem && <p className="field-error" role="alert">{problem}</p>}
    </div>
  );
}
