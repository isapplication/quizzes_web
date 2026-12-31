"use client";

import type { AtomBuilderFeedback, AtomBuilderLevel, AtomBuilderWork, AtomPart } from "@/lib/skill3d/levels";
import type { Say } from "@/lib/say";
import { type SkillKit, sentences } from "../kit";
import { Counter } from "../parts";

/** The server's limits (AtomBuilderRules). */
const MOST: Record<AtomPart, number> = { protons: 12, neutrons: 14, electrons: 12 };
const PARTS: AtomPart[] = ["protons", "neutrons", "electrons"];
const SHELLS = [2, 8, 8];

const partName = (part: AtomPart, say: Say) => ({ protons: say("Protons"), neutrons: say("Neutrons"), electrons: say("Electrons") })[part];

function hintText({ wrong, hint }: AtomBuilderFeedback, say: Say) {
  if (!wrong || !hint) return null;
  const rule = {
    protons: say("Hint: the number of protons is the atomic number."),
    neutrons: say("Hint: the number after the name counts protons and neutrons together."),
    electrons: say("Hint: with no charge, electrons and protons are equal. Each missing electron adds 1+."),
  }[wrong];
  return hint.kind === "rule" ? rule : sentences(rule, hint.more ? say("You need more of these: {part}.", { part: partName(wrong, say) }) : say("You need fewer of these: {part}.", { part: partName(wrong, say) }));
}

/** 0 as "0", 2 as "2+", -1 as "1−". */
export const chargeText = (charge: number) => (charge === 0 ? "0" : Math.abs(charge) + (charge > 0 ? "+" : "−"));

/** How many electrons go round in each shell. */
export function shellsOf(electrons: number): number[] {
  const shells: number[] = [];
  for (const holds of SHELLS) {
    if (electrons <= 0) break;
    shells.push(Math.min(holds, electrons));
    electrons -= holds;
  }
  return shells;
}

export const atomBuilder: SkillKit<AtomBuilderLevel, AtomBuilderWork, AtomBuilderFeedback> = {
  openScene: async () => (await import("@/lib/skill3d/scenes/atomBuilder")).openAtomBuilder,
  begin: (_, tries) => tries.at(-1)?.work ?? { protons: 0, neutrons: 0, electrons: 0 },
  refuses(after, _, __, say) {
    const over = PARTS.find((part) => after[part] > MOST[part]);
    return over ? say("The most here is {n}.", { n: MOST[over] }) : null;
  },
  checkLabel: (say) => say("Check the atom"),
  missing: (work, _, say) => (PARTS.every((part) => work[part] === 0) ? say("The model is empty. Add some protons first.") : null),
  toSend: ({ protons, neutrons, electrons }) => ({ protons, neutrons, electrons }),
  told(check, { protons, neutrons, electrons }, { mass, charge }, say) {
    if (check.solved) return say("That is right. Protons {protons} + neutrons {neutrons} = {mass}, and {electrons} electrons give the charge {charge}.", { protons, neutrons, mass, electrons, charge: chargeText(charge) });
    const what = check.feedback.wrong === "protons" ? say("This is not the right element yet. Look at the protons.")
      : check.feedback.wrong === "neutrons" ? say("Right element, but the wrong mass. Look at the neutrons.")
        : say("Right element and mass, but the wrong charge. Look at the electrons.");
    return sentences(what, hintText(check.feedback, say));
  },
  Controls: ({ work, change, isLocked, say }) => (
    <div className="sk-counters">
      {PARTS.map((part) => <Counter key={part} name={partName(part, say)} value={work[part]} least={0} most={MOST[part]} isLocked={isLocked} say={say} onSet={(n) => change({ ...work, [part]: n })} />)}
    </div>
  ),
  Picture: ({ work: { protons, neutrons, electrons }, say }) => (
    <svg viewBox="0 0 200 200" className="sk-svg" role="img" aria-label={say("Your atom: {protons} protons, {neutrons} neutrons, {electrons} electrons.", { protons, neutrons, electrons })}>
      <circle className="sk-core" cx="100" cy="100" r="34" />
      <text x="100" y="96" textAnchor="middle">{protons}+</text>
      <text x="100" y="115" textAnchor="middle" className="is-small">{neutrons} n</text>
      {shellsOf(electrons).map((count, shell) => {
        const r = 52 + shell * 20;
        return (
          <g key={shell}>
            <circle className="sk-ring" cx="100" cy="100" r={r} />
            {Array.from({ length: count }, (_, i) => { const turn = (i / count) * 2 * Math.PI - Math.PI / 2; return <circle key={i} className="sk-electron" cx={100 + r * Math.cos(turn)} cy={100 + r * Math.sin(turn)} r="5" />; })}
          </g>
        );
      })}
    </svg>
  ),
};
