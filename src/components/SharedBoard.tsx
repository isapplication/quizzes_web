"use client";

import { useRef, useState } from "react";
import { useSay } from "@/lib/say";
import { boardPoint, BOARD, MAX_POINTS, Stroke, strokePath } from "@/lib/board";

/**
 * Part run P25: the one shared board, drawn on by several people at once. Every finished stroke from anyone goes to
 * the server right away and comes back to everyone (`strokes`), including the one who drew it, so this never keeps
 * its own copy of a finished stroke — only the one still being drawn, locally, until the pointer lifts.
 */
export function SharedBoard({ strokes, onStroke, onClear, onClose, label, clearLabel = "Clear for everyone",
                              closeLabel = "Close the board" }: {
  strokes: Stroke[];
  /** Omit to show the board without being able to draw on it (the classroom screen). */
  onStroke?: (stroke: Stroke) => void;
  onClear?: () => void;
  onClose?: () => void;
  label: string;
  clearLabel?: string;
  closeLabel?: string;
}) {
  const say = useSay();
  const [drawing, setDrawing] = useState<Stroke | null>(null);
  const box = useRef<SVGSVGElement>(null);

  function at(e: React.PointerEvent): [number, number] {
    const r = box.current!.getBoundingClientRect();
    return boardPoint(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
  }
  function down(e: React.PointerEvent) {
    if (!onStroke) return;
    box.current?.setPointerCapture(e.pointerId);
    setDrawing(at(e));
  }
  function move(e: React.PointerEvent) {
    if (!drawing) return;
    if (drawing.length / 2 >= MAX_POINTS) return;
    setDrawing([...drawing, ...at(e)]);
  }
  function up() {
    if (drawing && onStroke) onStroke(drawing);
    setDrawing(null);
  }

  return (
    <div className="shared-board">
      <div className="shared-board-bar">
        <span className="gl-who">{say.known(label)}</span>
        <span className="gl-spacer" />
        {onClear && <button type="button" className="gl-btn" onClick={onClear}>{say.known(clearLabel)}</button>}
        {onClose && <button type="button" className="gl-btn" onClick={onClose}>{say.known(closeLabel)}</button>}
      </div>
      <svg ref={box} viewBox={`0 0 ${BOARD} ${BOARD}`} className="board-surface shared-board-surface" role="img"
           aria-label={say.known(label)} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {strokes.map((s, i) => <path key={i} d={strokePath(s)} className="board-ink" />)}
        {drawing && <path d={strokePath(drawing)} className="board-ink" />}
      </svg>
    </div>
  );
}
