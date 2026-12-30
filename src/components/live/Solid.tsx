"use client";

import { type ReactNode, useMemo, useState } from "react";
import { Stage3D } from "@/components/live/Stage3D";
import { useSay } from "@/lib/say";
import {
  boxOf, type CubeStack, type CutSlices, type Drawing, drawingWords, FROM_ABOVE, FROM_BELOW, flatSolid, flatStack, type Piece, piecePath, type PlainSolid, type Point, type Solid,
  solidOf, solidTitle, solidWords, stackViews,
} from "@/lib/solids";
import "@/theme/question-solid.css";

/*
 * Turn and find: the 3D object beside a question (lib/solids.ts), with its flat pictures under it and its words below.
 * A letter on it can be tapped, which picks the answer of that name; the answer buttons are always there too, so nothing
 * is only for a finger or a mouse. The server marks the answer: nothing here knows which one is right.
 */

/** three.js comes with it, so it is fetched only when an object is on the screen. */
const loadSolid3D = () => import("@/lib/stage3d/solidScene").then((m) => m.openSolid3D);

interface Tapping { chosen: string | null; onTap?: (letter: string) => void }

// ---------------------------------------------------------------- flat pictures

function Pieces({ pieces }: { pieces: Piece[] }) {
  return <>{pieces.map((p, i) => <path key={i} className="so-piece" d={piecePath(p)} />)}</>;
}

const viewOf = ([x, y, w, h]: [number, number, number, number], room: number) => `${x - room} ${y - room} ${w + room * 2} ${h + room * 2}`;

function Badge({ letter, x, y, tapping }: { letter: string; x: number; y: number; tapping: Tapping }) {
  return (
    <g className={"so-badge" + (tapping.chosen === letter ? " is-chosen" : "")} transform={`translate(${x} ${y})`} onClick={tapping.onTap && letter !== "★" ? () => tapping.onTap!(letter) : undefined}>
      <circle r={0.17} />
      <text y={0.085}>{letter}</text>
    </g>
  );
}

function SolidFrom({ solid, from, tapping }: { solid: PlainSolid; from: Point; tapping: Tapping }) {
  const flat = flatSolid(solid.shape, from);
  const signs = [...(solid.marks ?? []), ...(solid.star ? [{ letter: "★", at: solid.star }] : [])];
  return (
    <svg viewBox="-1.55 -1.55 3.1 3.1">
      {flat.faces.map((face, i) => <path key={i} className={"so-skin" + (face.bent ? " is-bent" : "")} style={{ ["--tone" as string]: face.tone }} d={face.path} />)}
      <path className="so-line" d={flat.lines.join("")} />
      {signs.map(({ letter, at }) => {
        const { x, y, seen } = flat.at(at);
        return seen ? <Badge key={letter} letter={letter} x={x} y={y} tapping={tapping} /> : null;
      })}
    </svg>
  );
}

function StackFrom({ heights, behind }: { heights: number[][]; behind: boolean }) {
  const { faces, box } = flatStack(heights, behind);
  return <svg viewBox={viewOf(box, 0.1)}>{faces.map((face, i) => <path key={i} className={"so-face side-" + face.side} d={face.path} />)}</svg>;
}

function Stack({ stack }: { stack: CubeStack }) {
  const say = useSay();
  const names = { TOP: say("From above"), FRONT: say("From the front"), RIGHT: say("From the right") };
  return (
    <>
      <figure className="so-big"><StackFrom heights={stack.heights} behind={false} /><figcaption>{say("From the front right corner")}</figcaption></figure>
      <figure className="so-big"><StackFrom heights={stack.heights} behind /><figcaption>{say("From the back left corner")}</figcaption></figure>
      <div className="so-sides">
        {stackViews(stack).map((v) => (
          <figure key={v.side} className="so-side">
            <svg viewBox={viewOf(boxOf(v.pieces), 0.1)}><Pieces pieces={v.pieces} /></svg>
            <figcaption>{names[v.side]}</figcaption>
          </figure>
        ))}
      </div>
    </>
  );
}

/** The first slice starts at the top of the cake and they go round with the clock, as in 3D. */
function sliceShape(cut: CutSlices["cut"], i: number, count: number): { path: string; dot: [number, number] } {
  if (cut === "BAR") {
    const wide = 2.8 / count;
    const left = -1.4 + i * wide;
    return { path: piecePath(["BOX", left, -0.5, wide, 1]), dot: [left + wide / 2, 0] };
  }
  const at = (turn: number, far: number): [number, number] => [Math.sin(turn * 2 * Math.PI) * far, -Math.cos(turn * 2 * Math.PI) * far];
  const [fromX, fromY] = at(i / count, 1.4);
  const [toX, toY] = at((i + 1) / count, 1.4);
  return { path: `M0 0L${fromX} ${fromY}A1.4 1.4 0 0 1 ${toX} ${toY}Z`, dot: at((i + 0.5) / count, 0.95) };
}

function Slices({ slices }: { slices: CutSlices }) {
  const count = slices.coloured.length;
  return (
    <figure className="so-big">
      <svg viewBox="-1.5 -1.5 3 3">
        {slices.coloured.map((isColoured, i) => {
          const { path, dot } = sliceShape(slices.cut, i, count);
          return (
            <g key={i}>
              <path className={"so-slice" + (isColoured ? " is-coloured" : "")} d={path} />
              {isColoured === 1 && <circle className="so-dot" cx={dot[0]} cy={dot[1]} r={0.08} />}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

function FlatPicture({ solid, small = false, tapping }: { solid: Solid; small?: boolean; tapping: Tapping }) {
  const say = useSay();
  return (
    <div className={"so-flat" + (small ? " is-small" : "") + (tapping.onTap ? " is-tappable" : "")} role="img" aria-label={solidTitle(solid, say)}>
      {solid.kind === "CUBES" && <Stack stack={solid} />}
      {solid.kind === "SLICES" && <Slices slices={solid} />}
      {solid.kind === "SOLID" && (
        <>
          <figure className="so-big"><SolidFrom solid={solid} from={FROM_ABOVE} tapping={tapping} /><figcaption>{say("From the front, above")}</figcaption></figure>
          <figure className="so-big"><SolidFrom solid={solid} from={FROM_BELOW} tapping={tapping} /><figcaption>{say("From the back, below")}</figcaption></figure>
        </>
      )}
    </div>
  );
}

/** Nets or views to choose from, all drawn to one size of square. */
function Drawings({ drawings, tapping }: { drawings: Drawing[]; tapping: Tapping }) {
  const say = useSay();
  return (
    <ul className="so-drawings">
      {drawings.map(({ letter, pieces }) => (
        <li key={letter} className={"so-drawing" + (tapping.onTap ? " is-tappable" : "") + (tapping.chosen === letter ? " is-chosen" : "")} onClick={tapping.onTap ? () => tapping.onTap!(letter) : undefined}>
          <svg viewBox={viewOf(boxOf(pieces), 0.1)} role="img" aria-label={drawingWords(pieces, say)}><Pieces pieces={pieces} /></svg>
          <b>{letter}</b>
        </li>
      ))}
    </ul>
  );
}

const drawingsOf = (solid: Solid) => (solid.kind === "SLICES" ? undefined : solid.drawings);

function InWords({ solid }: { solid: Solid }) {
  const say = useSay();
  const lines = solidWords(solid, say);
  if (lines.length === 0) return null;
  return <details className="so-words"><summary>{say("In words")}</summary><ul>{lines.map((line) => <li key={line}>{line}</li>)}</ul></details>;
}

const NOT_TAPPED: Tapping = { chosen: null };

function Card({ solid, picture, tapping, children }: { solid: Solid; picture: ReactNode; tapping: Tapping; children?: ReactNode }) {
  const drawings = drawingsOf(solid);
  return (
    <div className={"so-card" + (drawings ? " has-drawings" : "")}>
      <div>{picture}</div>
      {drawings && <Drawings drawings={drawings} tapping={tapping} />}
      <div className="so-under">{children}<InWords solid={solid} /></div>
    </div>
  );
}

// ---------------------------------------------------------------- what the screens use

/** The flat pictures alone, for lists, drafts and paper. Nothing when the question has no object. */
export function SolidPicture({ solid: raw }: { solid: unknown }) {
  const solid = useMemo(() => solidOf(raw), [raw]);
  return solid && <div className="so"><Card solid={solid} picture={<FlatPicture solid={solid} small tapping={NOT_TAPPED} />} tapping={NOT_TAPPED} /></div>;
}

/**
 * The object beside a question that is being asked or was just answered; nothing when it has none. Give it the question's
 * index as its key. {@code letters}: the answers that can be tapped on it, sent with {@code onAnswer} after a second press,
 * so that a finger that only wanted to turn it answers nothing. {@code host}: the class screen.
 */
export function QuestionSolid({ solid: raw, letters, onAnswer, host = false }: { solid: unknown; letters?: string[]; onAnswer?: (letter: string) => void; host?: boolean }) {
  const say = useSay();
  const solid = useMemo(() => solidOf(raw), [raw]);
  const [turns, setTurns] = useState(0);
  const [upsideDown, setUpsideDown] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const state = useMemo(() => (solid ? { solid, upsideDown, chosen } : null), [solid, upsideDown, chosen]);
  if (!solid || !state) return null;

  const marks = solid.kind === "SOLID" ? solid.marks ?? [] : [];
  const tap = (letter: string) => { if (letters?.includes(letter)) setChosen(letter); };
  const tapping: Tapping = { chosen, onTap: onAnswer ? tap : undefined };
  const canTurnOver = solid.kind === "SOLID";
  return (
    <div className={"so" + (host ? " is-host" : "")}>
      <Card solid={solid} tapping={tapping}
            picture={<Stage3D flat={<FlatPicture solid={solid} tapping={tapping} />} load={loadSolid3D} state={state} label={solidTitle(solid, say)} flatOnly={solid.flatOnly}
                              turns={turns} onTurns={setTurns} onTap={onAnswer ? (mark) => { if (marks[mark]) tap(marks[mark].letter); } : undefined} />}>
        <div className="so-row">
          {canTurnOver && (
            <button type="button" className="btn btn-light so-over" aria-pressed={upsideDown} onClick={() => setUpsideDown(!upsideDown)}>{say("Turn upside down")}</button>
          )}
          {onAnswer && chosen && <button type="button" className="btn btn-primary" onClick={() => onAnswer(chosen)}>{say("Answer {letter}", { letter: chosen })}</button>}
        </div>
        {solid.kind === "CUBES" && solid.asks && <p className="so-note">{say("In 3D the arrow points at the front.")}</p>}
        {solid.kind === "SLICES" && <p className="so-note">{say("A coloured slice has a dot on it.")}</p>}
      </Card>
    </div>
  );
}
