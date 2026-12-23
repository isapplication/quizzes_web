"use client";

import { useSay } from "@/lib/say";
import { BOARD, Stroke, strokePath } from "@/lib/board";

export interface Drawn {
  id: string;
  name: string;
  strokes: Stroke[];
}

/** Gap 25: every student's drawing on the open slide, one tile each, on the classroom screen. Names follow hide-names. */
export function BoardTiles({ boards, nameOf }: { boards: Drawn[]; nameOf: (id: string, name: string) => string }) {
  const say = useSay();
  if (boards.length === 0) return null;
  return (
    <section className="board-tiles" aria-label={say("Student whiteboards")}>
      {boards.map((b) => (
        <figure key={b.id} className="board-tile">
          <svg viewBox={`0 0 ${BOARD} ${BOARD}`} role="img" aria-label={say("Drawing by {name}", { name: nameOf(b.id, b.name) })}>
            {b.strokes.map((s, i) => <path key={i} d={strokePath(s)} className="board-ink" />)}
          </svg>
          <figcaption>{nameOf(b.id, b.name)}</figcaption>
        </figure>
      ))}
    </section>
  );
}
