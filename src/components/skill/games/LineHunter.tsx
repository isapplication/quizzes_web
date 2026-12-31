"use client";

import type { LineHunterFeedback, LineHunterLevel, LineHunterWork } from "@/lib/skill3d/levels";
import type { Say } from "@/lib/say";
import { equation, signed } from "@/lib/skillGames/solution";
import { type SkillKit, sentences } from "../kit";
import { SkSlider } from "../parts";

const STEEPEST = 4;
const EDGE = 5;

const hintText = (hint: LineHunterFeedback["hint"], say: Say) => {
  switch (hint?.kind) {
    case "slope": return hint.raise ? say("Hint: from one gem to the next, count how far up and how far across. Raise the slope.") : say("Hint: from one gem to the next, count how far up and how far across. Lower the slope.");
    case "start": return hint.raise ? say("Hint: the slope is right. Move the start up.") : say("Hint: the slope is right. Move the start down.");
    case "slope-between": return say("Hint: the slope is between {from} and {to}.", { from: signed(hint.from), to: signed(hint.to) });
    case "start-between": return say("Hint: the slope is right. The start height is between {from} and {to}.", { from: signed(hint.from), to: signed(hint.to) });
    default: return null;
  }
};

export const lineHunter: SkillKit<LineHunterLevel, LineHunterWork, LineHunterFeedback> = {
  openScene: async () => (await import("@/lib/skill3d/scenes/lineHunter")).openLineHunter,
  begin: (_, tries) => tries.at(-1)?.work ?? { slope: 0, start: 0 },
  checkLabel: (say) => say("Draw the line"),
  toSend: ({ slope, start }) => ({ slope, start }),
  told(check, work, { gems }, say) {
    if (check.solved) return say("All the gems are on one line: {line}.", { line: equation(work) });
    return sentences(say("Gems on your line: {n} of {total}.", { n: check.feedback.hits.filter(Boolean).length, total: gems.length }), hintText(check.feedback.hint, say));
  },
  Controls: ({ work, change, isLocked, say }) => (
    <>
      <SkSlider name={say("Slope")} value={work.slope} least={-STEEPEST} most={STEEPEST} step={0.5} isLocked={isLocked} say={say} shown={signed(work.slope)} onSet={(slope) => change({ ...work, slope })} />
      <SkSlider name={say("Start height")} value={work.start} least={-EDGE} most={EDGE} isLocked={isLocked} say={say} shown={signed(work.start)} onSet={(start) => change({ ...work, start })} />
      <p className="sk-sum" dir="ltr"><span>{equation(work)}</span></p>
    </>
  ),
  Picture({ level: { gems }, work, tries, say }) {
    const at = (x: number, y: number): [number, number] => [100 + x * 17, 100 - y * 17];
    const last = tries.at(-1);
    const line = ({ slope, start }: LineHunterWork) => { const [x1, y1] = at(-EDGE, start - EDGE * slope), [x2, y2] = at(EDGE, start + EDGE * slope); return { x1, y1, x2, y2 }; };
    const steps = Array.from({ length: 2 * EDGE + 1 }, (_, i) => i - EDGE);
    return (
      <svg viewBox="0 0 200 200" className="sk-svg" role="img"
           aria-label={say("Gems at {places}. Your line: {line}.", { places: gems.map(([x, y]) => `(${signed(x)}, ${signed(y)})`).join(", "), line: equation(work) })}>
        <svg x="13" y="13" width="174" height="174" viewBox="13 13 174 174">
          {steps.map((i) => <g key={i} className={i === 0 ? "sk-axis" : "sk-thin"}><line x1={at(i, 0)[0]} x2={at(i, 0)[0]} y1="15" y2="185" /><line y1={at(0, i)[1]} y2={at(0, i)[1]} x1="15" x2="185" /></g>)}
          {last && <line className="sk-before" {...line(last.work)} />}
          <line className="sk-goal" {...line(work)} />
          {gems.map(([x, y], i) => { const [cx, cy] = at(x, y); return <path key={i} className={"sk-gem" + (last?.feedback.hits?.[i] ? " is-hit" : "")} d={`M${cx} ${cy - 7} l6 7 -6 7 -6 -7 Z`} />; })}
        </svg>
        {[-EDGE, EDGE].map((i) => <g key={i}><text className="is-small" x={at(i, 0)[0]} y="112" textAnchor={i < 0 ? "start" : "end"}>{signed(i)}</text><text className="is-small" x="106" y={at(0, i)[1] + (i < 0 ? -2 : 10)}>{signed(i)}</text></g>)}
      </svg>
    );
  },
};
