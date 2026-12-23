"use client";

import { useRef, useState } from "react";
import { useSay } from "@/lib/say";
import { boardPoint, BOARD, canAddPoint, Stroke, strokePath } from "@/lib/board";

/**
 * Gap 25: a student's whiteboard on their phone: draw with a finger or mouse, Clear, then Send to your teacher. The drawing
 * is plain strokes, never a picture. Pointer events only, so touch, pen and mouse all work.
 */
export function BoardPad({ onSend }: { onSend: (strokes: Stroke[]) => void }) {
  const say = useSay();
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [sent, setSent] = useState(false);
  const drawing = useRef(false);
  const box = useRef<SVGSVGElement>(null);

  function at(e: React.PointerEvent): [number, number] {
    const r = box.current!.getBoundingClientRect();
    return boardPoint(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
  }
  function down(e: React.PointerEvent) {
    if (!canAddPoint(strokes, true)) return;
    box.current?.setPointerCapture(e.pointerId);
    drawing.current = true;
    setSent(false);
    setStrokes((s) => [...s, at(e)]);
  }
  function move(e: React.PointerEvent) {
    if (!drawing.current) return;
    setStrokes((s) => (canAddPoint(s, false) ? [...s.slice(0, -1), [...s[s.length - 1], ...at(e)]] : s));
  }
  function up() {
    drawing.current = false;
  }

  return (
    <div className="board-pad">
      <svg ref={box} viewBox={`0 0 ${BOARD} ${BOARD}`} className="board-surface" role="img" aria-label={say("Whiteboard: draw here")}
           onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {strokes.map((s, i) => <path key={i} d={strokePath(s)} className="board-ink" />)}
      </svg>
      <div className="gl-row center">
        <button type="button" className="gl-btn" disabled={strokes.length === 0} onClick={() => { setStrokes([]); setSent(false); }}>{say("Clear")}</button>
        <button type="button" className="gl-btn gl-btn-big" disabled={strokes.length === 0}
                onClick={() => { onSend(strokes); setSent(true); }}>{sent ? say("Sent. Send again") : say("Send to my teacher")}</button>
      </div>
    </div>
  );
}
