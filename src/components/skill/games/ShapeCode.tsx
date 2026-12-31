"use client";

import { CODE_SHAPES, type ShapeCodeFeedback, type ShapeCodeLevel, type ShapeCodeWork } from "@/lib/skill3d/levels";
import type { Phrase, Say } from "@/lib/say";
import { type SkillKit, sentences } from "../kit";
import { SkButton } from "../parts";

/** Drawn in a square of 20 by 20. The shapes tell themselves apart without their colours. */
const OUTLINES: Record<string, string> = {
  triangle: "M10 2 L18.5 17 H1.5 Z",
  circle: "M10 2 a8 8 0 1 0 .01 0 Z",
  square: "M3 3 H17 V17 H3 Z",
  star: "M10 1.5 l2.6 5.6 6.1.7 -4.5 4.2 1.2 6 -5.4 -3 -5.4 3 1.2 -6 -4.5 -4.2 6.1 -.7 Z",
  diamond: "M10 1 L17.5 10 10 19 2.5 10 Z",
  cross: "M7 2 h6 v5 h5 v6 h-5 v5 h-6 v-5 h-5 v-6 h5 Z",
};

const nameOf = (shape: string, say: Say) => say(shape as Phrase);
const inWords = (row: string[], say: Say) => row.map((shape) => nameOf(shape, say)).join(", ");

const Shape = ({ name, say }: { name: string; say?: Say }) => (
  <svg viewBox="0 0 20 20" className={"sk-shape is-" + name} role={say ? "img" : undefined} aria-label={say && nameOf(name, say)} aria-hidden={say ? undefined : true}>
    <path d={OUTLINES[name]} />
  </svg>
);

export const shapeCode: SkillKit<ShapeCodeLevel, ShapeCodeWork, ShapeCodeFeedback> = {
  openScene: async () => (await import("@/lib/skill3d/scenes/shapeCode")).openShapeCode,
  begin: () => ({ row: [] }),
  refuses: (after, _, level, say) => (after.row.length > level.places ? say("The row is full. Try this code, or take one back.") : null),
  checkLabel: (say) => say("Try this code"),
  missing: ({ row }, { places }, say) => (row.length < places ? say("The row needs {n} shapes. It has {m}.", { n: places, m: row.length }) : null),
  toSend: ({ row }) => ({ row }),
  after: (work, check) => (check.solved ? work : { row: [] }),
  now: ({ row }, _, say) => (row.length ? inWords(row, say) : say("The row is empty.")),
  told(check, { row }, _, say) {
    if (check.solved) return say("The chest is open. The code was: {code}.", { code: inWords(row, say) });
    const { right, misplaced, hint } = check.feedback;
    return sentences(
      say("In the right place: {right}. Right, but in the wrong place: {misplaced}.", { right, misplaced }),
      hint?.kind === "one-at-a-time" && say("Hint: change one shape at a time and compare the clues."),
      hint?.kind === "different" && say("Hint: the code has {n} different shapes.", { n: hint.count ?? 0 }),
      hint?.kind === "not-used" && say("Hint: this shape is not in the code: {shape}.", { shape: nameOf(hint.shape ?? "", say) }),
      hint?.kind === "first" && say("Hint: the code starts with this shape: {shape}.", { shape: nameOf(hint.shape ?? "", say) }),
    );
  },
  Controls: ({ level, work: { row }, change, isLocked, say }) => (
    <>
      <div className="sk-row" role="group" aria-label={say("Shapes")}>
        {CODE_SHAPES.slice(0, level.shapes).map((shape) => (
          <SkButton key={shape} isLocked={isLocked} label={nameOf(shape, say)} className="is-tile" onPress={() => change({ row: [...row, shape] })}><Shape name={shape} /></SkButton>
        ))}
      </div>
      <SkButton isLocked={isLocked || row.length === 0} onPress={() => change({ row: row.slice(0, -1) })}>{say("Take one back")}</SkButton>
    </>
  ),
  Picture: ({ level, work: { row }, tries, isSolved, say }) => (
    <ol className="sk-tries" aria-label={say("Your tries")}>
      {tries.slice(-6).map((one, i) => (
        <li key={i}>
          <span className="sk-line">{one.work.row.map((shape, at) => <Shape key={at} name={shape} say={say} />)}</span>
          <span>{say("In the right place: {right}. Right, but in the wrong place: {misplaced}.", { right: one.feedback.right, misplaced: one.feedback.misplaced })}</span>
        </li>
      ))}
      {!isSolved && (
        <li className="is-now">
          <span className="sk-line">{Array.from({ length: level.places }, (_, at) => (row[at] ? <Shape key={at} name={row[at]} say={say} /> : <i key={at} className="sk-hole" />))}</span>
        </li>
      )}
    </ol>
  ),
};
