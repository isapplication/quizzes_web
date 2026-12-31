"use client";

import type { FractionPourFeedback, FractionPourLevel, FractionPourWork } from "@/lib/skill3d/levels";
import { type SkillKit, sentences } from "../kit";
import { SkButton } from "../parts";

/** "3/4" as [3, 4]; "2" as [2, 1]. */
export const fractionOf = (text: string): [number, number] => {
  const [over, under] = text.split("/").map(Number);
  return [over, under ?? 1];
};
const size = (text: string) => { const [over, under] = fractionOf(text); return over / under; };
/** The jar's height in the picture is a little more than the fullest it can be asked to hold. */
const jarHolds = (level: FractionPourLevel) => Math.max(1, Math.ceil(size(level.target) + 0.01));
const sumOf = (cups: string[]) => cups.reduce((sum, cup) => sum + size(cup), 0);
/** Adding up fractions as decimals leaves tiny differences. */
const isOver = (cups: string[], target: string) => sumOf(cups) > size(target) + 1e-9;

export const fractionPour: SkillKit<FractionPourLevel, FractionPourWork, FractionPourFeedback> = {
  openScene: async () => (await import("@/lib/skill3d/scenes/fractionPour")).openFractionPour,
  begin: (_, tries) => ({ cups: tries.at(-1)?.work.cups ?? [] }),
  refuses(after, before, level, say) {
    if (after.cups.length <= before.cups.length) return null;
    if (isOver(before.cups, level.target)) return say("There is too much juice. Pour the last one out first.");
    return after.cups.length > level.most ? say("You have used all your cups. Pour one out to try another way.") : null;
  },
  asksAtOnce: (after, before) => (after.cups.length > before.cups.length ? { cups: after.cups } : null),
  checkLabel: () => null,
  toSend: ({ cups }) => ({ cups }),
  now: ({ cups }, _, say) => (cups.length ? say("Poured out. Try another cup.") : say("The jar is empty again.")),
  told(check, { cups }, { target }, say) {
    if (check.solved) return say("Exactly {target}: {cups}.", { target, cups: cups.join(" + ") });
    const { result, cupsLeft, hint } = check.feedback;
    if (result === "more") return say("The juice is below the line. Cups you can still pour: {n}.", { n: cupsLeft ?? 0 });
    return sentences(
      result === "over" ? say("Too much: the juice is above the line.") : say("No cups left, and the juice is still below the line."),
      say("Pour the last one out and try another way."),
      hint && say("Hint: think of the line and every cup in pieces of 1/{n}.", { n: hint.count }),
    );
  },
  Controls: ({ level, work: { cups }, change, isLocked, say }) => (
    <>
      <p className="sk-sum" dir="ltr"><span>{cups.join(" + ") || "0"}</span></p>
      <div className="sk-row" role="group" aria-label={say("Cups")}>
        {level.cups.map((cup) => (
          <SkButton key={cup} isLocked={isLocked} label={say("Pour {cup}", { cup })} className="is-tile" onPress={() => change({ cups: [...cups, cup] })}>{cup}</SkButton>
        ))}
      </div>
      <SkButton isLocked={isLocked || cups.length === 0} onPress={() => change({ cups: cups.slice(0, -1) })}>{say("Pour the last one out")}</SkButton>
    </>
  ),
  Picture({ level, work: { cups }, say }) {
    const holds = jarHolds(level);
    const height = (amount: number) => Math.min(1.04, amount / holds) * 150;
    const line = 170 - height(size(level.target));
    return (
      <svg viewBox="0 0 220 190" className="sk-svg" role="img" aria-label={say("A jar with a line at {target}. Poured so far: {cups}.", { target: level.target, cups: cups.join(" + ") || "0" })}>
        <rect className="sk-juice" x="62" y={170 - height(sumOf(cups))} width="96" height={height(sumOf(cups))} />
        {cups.map((_, i) => <line key={i} className="sk-thin" x1="62" x2="158" y1={170 - height(sumOf(cups.slice(0, i + 1)))} y2={170 - height(sumOf(cups.slice(0, i + 1)))} />)}
        <path className="sk-outline" d="M60 12 V172 H160 V12" />
        <line className="sk-goal" x1="50" x2="170" y1={line} y2={line} />
        <text x="176" y={line + 6}>{level.target}</text>
      </svg>
    );
  },
};
