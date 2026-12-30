"use client";

import { useId } from "react";
import { SolidPicture } from "@/components/live/Solid";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { type Phrase, useSay } from "@/lib/say";
import { type CubeStack, type CutSlices, LETTERS, lettersOf, partsOf, type PlainSolid, type Point, SHAPES, shapeName, type Solid, SOLID_LIMITS, type SolidShape, whereText } from "@/lib/solids";

/*
 * The 3D object of a question in the editor (Turn and find): a stack of cubes, a cut cake or bar, or a solid with letters on
 * its parts. The teacher sees the same flat pictures as the students, and the server checks the object again on save.
 */

const upTo = (n: number) => Array.from({ length: n }, (_, i) => i);
const PART_WORDS: Record<string, Phrase> = { CORNER: "Corner", EDGE: "Edge", FACE: "Flat face", CURVED: "Curved surface", TIP: "Point of the cone" };
const samePlace = (a: Point, b: Point) => a.join() === b.join();

/** A new object of each kind to start from. */
function firstOf(kind: string): Solid | null {
  if (kind === "CUBES") return { kind, heights: [[1, 1], [1, 1]] };
  if (kind === "ROUND" || kind === "BAR") return { kind: "SLICES", cut: kind, coloured: [1, 0, 0, 0] };
  return Object.hasOwn(SHAPES, kind) ? { kind: "SOLID", shape: kind as SolidShape } : null;
}

const kindOf = (s: Solid | null) => (!s ? "" : s.kind === "CUBES" ? "CUBES" : s.kind === "SLICES" ? s.cut : s.shape);

export function SolidFields({ solid, onChange, onAnswers }: {
  solid: Solid | null;
  onChange: (solid: Solid | null) => void;
  /** Makes the question's answers these letters; not given where the question has no answers to choose from. */
  onAnswers?: (letters: string[]) => void;
}) {
  const say = useSay();
  const id = useId();
  const letters = solid ? lettersOf(solid) : [];
  return (
    <fieldset className="type-edits stack" aria-describedby={id + "-hint"}>
      <legend>{say("3D object (optional)")}</legend>
      <p className="hint" id={id + "-hint"} style={{ marginTop: 0 }}>{say("A solid, a stack of cubes or a cut cake beside the question. Students can turn it, or use its flat pictures.")}</p>
      <FloatingSelect id={id + "-kind"} label={say("Object beside the question")} value={kindOf(solid)} onChange={(e) => onChange(firstOf(e.target.value))}>
        <option value="">{say("No 3D object")}</option>
        <option value="CUBES">{say("A stack of cubes")}</option>
        <option value="ROUND">{say("A cake cut into equal slices")}</option>
        <option value="BAR">{say("A bar cut into equal pieces")}</option>
        {(Object.keys(SHAPES) as SolidShape[]).map((shape) => <option key={shape} value={shape}>{shapeName(shape, say)}</option>)}
      </FloatingSelect>
      {solid?.kind === "CUBES" && <StackFields stack={solid} onChange={onChange} />}
      {solid?.kind === "SLICES" && <SliceFields slices={solid} onChange={onChange} />}
      {solid?.kind === "SOLID" && <LetterFields solid={solid} onChange={onChange} />}
      {letters.length > 1 && onAnswers && (
        <button type="button" className="btn btn-light" onClick={() => onAnswers(letters)}>{say("Make the answers these letters: {letters}", { letters: letters.join(", ") })}</button>
      )}
      {solid && <SolidPicture solid={solid} />}
    </fieldset>
  );
}

/** Changing the stack takes its answer drawings away: they show the stack as it was. */
function StackFields({ stack, onChange }: { stack: CubeStack; onChange: (solid: Solid) => void }) {
  const say = useSay();
  const id = useId();
  const [deep, wide] = [stack.heights.length, stack.heights[0].length];
  const build = (rows: number, columns: number, heightAt: (row: number, column: number) => number) =>
    onChange({ kind: "CUBES", heights: upTo(rows).map((r) => upTo(columns).map((c) => heightAt(r, c))) });
  const kept = (r: number, c: number) => stack.heights[r]?.[c] ?? 1;
  const sizes = upTo(SOLID_LIMITS.side).map((n) => <option key={n} value={n + 1}>{n + 1}</option>);
  return (
    <>
      <div className="so-fields">
        <FloatingSelect id={id + "-deep"} label={say("Rows, back to front")} value={deep} onChange={(e) => build(Number(e.target.value), wide, kept)}>{sizes}</FloatingSelect>
        <FloatingSelect id={id + "-wide"} label={say("Places in a row")} value={wide} onChange={(e) => build(deep, Number(e.target.value), kept)}>{sizes}</FloatingSelect>
      </div>
      <p className="hint" style={{ margin: 0 }}>{say("How many cubes stand on each place. The top line is the back row.")}</p>
      <div className="so-grid" tabIndex={0} role="group" aria-label={say("Cubes on each place")}>
        {stack.heights.map((row, r) => (
          <div key={r}>
            {row.map((high, c) => (
              <select key={c} value={high} aria-label={say("Row {row} from the back, place {place} from the left", { row: r + 1, place: c + 1 })}
                      onChange={(e) => { const next = Number(e.target.value); build(deep, wide, (rr, cc) => (rr === r && cc === c ? next : kept(rr, cc))); }}>
                {upTo(SOLID_LIMITS.height + 1).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            ))}
          </div>
        ))}
      </div>
      {stack.drawings && <p className="hint">{say("Changing the stack removes the drawings to choose from.")}</p>}
    </>
  );
}

function SliceFields({ slices, onChange }: { slices: CutSlices; onChange: (solid: Solid) => void }) {
  const say = useSay();
  const id = useId();
  const { coloured } = slices;
  const change = (next: number[]) => onChange({ ...slices, coloured: next });
  return (
    <>
      <FloatingSelect id={id + "-count"} label={say("Equal slices")} value={coloured.length} onChange={(e) => change(upTo(Number(e.target.value)).map((i) => coloured[i] ?? 0))}>
        {upTo(SOLID_LIMITS.maxSlices - SOLID_LIMITS.minSlices + 1).map((n) => <option key={n} value={n + SOLID_LIMITS.minSlices}>{n + SOLID_LIMITS.minSlices}</option>)}
      </FloatingSelect>
      <div className="so-ticks" role="group" aria-label={say("Coloured slices")}>
        {coloured.map((on, i) => (
          <label key={i} className="check"><input type="checkbox" checked={on === 1} onChange={(e) => change(coloured.map((c, k) => (k === i ? (e.target.checked ? 1 : 0) : c)))} />
            <span>{say("Slice {n}", { n: i + 1 })}</span></label>
        ))}
      </div>
    </>
  );
}

function LetterFields({ solid, onChange }: { solid: PlainSolid; onChange: (solid: Solid) => void }) {
  const say = useSay();
  const id = useId();
  const parts = partsOf(solid.shape);
  const marks = solid.marks ?? [];
  const setMarks = (places: Point[]) => onChange({ ...solid, marks: places.length ? places.map((at, i) => ({ letter: LETTERS[i], at })) : undefined });
  const taken = [...marks.map((m) => m.at), ...(solid.star ? [solid.star] : [])];
  const free = parts.find((p) => !taken.some((at) => samePlace(at, p.at)));
  const indexOf = (at: Point) => parts.findIndex((p) => samePlace(p.at, at));
  /** The parts that nothing else is on, and the one chosen. */
  const optionsFor = (own?: Point) => parts.map((p, i) => ((own && samePlace(own, p.at)) || !taken.some((at) => samePlace(at, p.at))
    ? <option key={i} value={i}>{say(PART_WORDS[p.kind]) + ": " + whereText(p.at, say)}</option> : null));
  // A solid shown with nets to choose from has its letters under them.
  if (solid.drawings) return <p className="hint">{say("The letters are under the drawings to choose from.")}</p>;
  return (
    <>
      <ul className="so-parts">
        {marks.map((mark, i) => (
          <li key={mark.letter}>
            <strong aria-hidden="true">{mark.letter}</strong>
            <select value={indexOf(mark.at)} aria-label={say("Where letter {letter} is", { letter: mark.letter })}
                    onChange={(e) => setMarks(marks.map((m, k) => (k === i ? parts[Number(e.target.value)].at : m.at)))}>{optionsFor(mark.at)}</select>
            <button type="button" className="btn btn-light edit-icon" aria-label={say("Remove letter {letter}", { letter: mark.letter })}
                    onClick={() => setMarks(marks.filter((_, k) => k !== i).map((m) => m.at))}>×</button>
          </li>
        ))}
      </ul>
      {marks.length < SOLID_LIMITS.letters && free && (
        <button type="button" className="btn btn-light" onClick={() => setMarks([...marks.map((m) => m.at), free.at])}>{say("+ Put a letter on a part")}</button>
      )}
      <FloatingSelect id={id + "-star"} label={say("A star on one part (optional)")} value={solid.star ? indexOf(solid.star) : ""}
                      onChange={(e) => onChange({ ...solid, star: e.target.value === "" ? undefined : parts[Number(e.target.value)].at })}>
        <option value="">{say("No star")}</option>
        {optionsFor(solid.star)}
      </FloatingSelect>
    </>
  );
}
