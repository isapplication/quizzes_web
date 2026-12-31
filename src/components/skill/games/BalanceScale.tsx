"use client";

import type { BalanceScaleFeedback, BalanceScaleLevel, BalanceScaleWork, Pan } from "@/lib/skill3d/levels";
import { type SkillKit, sentences } from "../kit";
import { Counter, SkButton } from "../parts";

const HEAVIEST_SACK = 20;

/** 2x + 3, as in class. */
export const written = ({ sacks, ones }: Pan): string =>
  [sacks > 0 && (sacks === 1 ? "x" : sacks + "x"), (ones > 0 || sacks === 0) && String(ones)].filter(Boolean).join(" + ");
const equation = ({ left, right }: { left: Pan; right: Pan }) => written(left) + " = " + written(right);

const canShare = (pan: Pan, parts: number) => pan.sacks % parts === 0 && pan.ones % parts === 0;
const shared = (pan: Pan, parts: number): Pan => ({ sacks: pan.sacks / parts, ones: pan.ones / parts });
const isSamePan = (a: Pan, b: Pan) => a.sacks === b.sacks && a.ones === b.ones;
const isEmpty = (pan: Pan) => pan.sacks + pan.ones === 0;

export const balanceScale: SkillKit<BalanceScaleLevel, BalanceScaleWork, BalanceScaleFeedback> = {
  openScene: async () => (await import("@/lib/skill3d/scenes/balanceScale")).openBalanceScale,
  begin: ({ left, right }) => ({ left, right, tips: 0, guess: 0 }),
  asksAtOnce: (after, before) => (isSamePan(after.left, before.left) && isSamePan(after.right, before.right) ? null : { look: { left: after.left, right: after.right } }),
  checkLabel: (say) => say("Check my number"),
  missing: ({ guess }, _, say) => (guess === 0 ? say("Set the weight of one sack with + first.") : null),
  toSend: ({ guess }) => ({ guess }),
  after: (work, check) => (check.free ? { ...work, tips: (check.feedback as { tips?: number }).tips ?? 0 } : work),
  told(check, work, level, say) {
    const { left, right, hint } = check.feedback;
    if (check.solved) return say("x = {n}. With that, both sides weigh {side}.", { n: work.guess, side: check.feedback.side ?? "" });
    if (check.free) {
      const { tips } = check.feedback as { tips?: number };
      return tips ? (tips > 0 ? say("The right side is heavier now. Do the same to both sides.") : say("The left side is heavier now. Do the same to both sides.")) : say("Level: {equation}.", { equation: equation(work) });
    }
    return sentences(
      say("If one sack weighed {n}, the left would be {left} and the right {right}. They must be equal.", { n: work.guess, left: left ?? "", right: right ?? "" }),
      hint?.kind === "same-from-both" && say("Hint: take the same from both sides until one sack stands alone."),
      hint?.kind === "between" && say("Hint: one sack weighs between {from} and {to}.", { from: hint.from, to: hint.to }),
    );
  },
  Controls({ level, work, change, isLocked, say }) {
    const side = (which: "left" | "right", name: string) => {
      const pan = work[which];
      const without = (what: keyof Pan) => change({ ...work, [which]: { ...pan, [what]: pan[what] - 1 } });
      return (
        <div className="sk-row" role="group" aria-label={name}>
          <span className="sk-name">{name}</span>
          <SkButton isLocked={isLocked || pan.ones === 0} onPress={() => without("ones")}>{say("Take 1")}</SkButton>
          <SkButton isLocked={isLocked || pan.sacks === 0} onPress={() => without("sacks")}>{say("Take a sack")}</SkButton>
        </div>
      );
    };
    const share = (parts: number) => (
      <SkButton isLocked={isLocked || work.tips !== 0 || (isEmpty(work.left) && isEmpty(work.right)) || !canShare(work.left, parts) || !canShare(work.right, parts)}
                onPress={() => change({ ...work, left: shared(work.left, parts), right: shared(work.right, parts) })}>{say("Share by {n}", { n: parts })}</SkButton>
    );
    return (
      <>
        {side("left", say("Left side"))}
        {side("right", say("Right side"))}
        <div className="sk-row" role="group" aria-label={say("Both sides")}>
          <span className="sk-name">{say("Both sides")}</span>
          {share(2)}
          {share(3)}
          <SkButton isLocked={isLocked || (isSamePan(work.left, level.left) && isSamePan(work.right, level.right))} onPress={() => change({ ...work, left: level.left, right: level.right })}>{say("Put everything back")}</SkButton>
        </div>
        <Counter name={say("One sack weighs")} value={work.guess} least={0} most={HEAVIEST_SACK} isLocked={isLocked} say={say} onSet={(guess) => change({ ...work, guess })} />
      </>
    );
  },
  Picture({ work: { left, right, tips }, say }) {
    const pan = (what: Pan, x: number, y: number) => (
      <g transform={`translate(${x} ${y})`}>
        <path className="sk-outline" d="M0 -46 L-44 0 H44 Z" />
        <rect className="sk-pan" x="-50" y="0" width="100" height="7" rx="3" />
        {Array.from({ length: what.sacks }, (_, i) => <g key={i} transform={`translate(${-38 + (i % 4) * 25} ${-20 - Math.floor(i / 4) * 21})`}><rect className="sk-sack" width="20" height="20" rx="6" /><text className="is-small" x="10" y="14" textAnchor="middle">x</text></g>)}
        <text x="0" y="28" textAnchor="middle">{written(what)}</text>
      </g>
    );
    const drop = tips * 14;
    return (
      <svg viewBox="0 0 300 190" className="sk-svg" role="img" aria-label={say("Left: {left}. Right: {right}.", { left: written(left), right: written(right) })}>
        <path className="sk-outline" d={`M75 ${64 - drop} L225 ${64 + drop} M150 64 V178 M120 178 H180`} />
        {pan(left, 75, 110 - drop)}
        {pan(right, 225, 110 + drop)}
      </svg>
    );
  },
};
