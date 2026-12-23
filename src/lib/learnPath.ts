/**
 * Gap 32: an adaptive learn path. From a student's own level per standard (the API decides every level), put the skills in
 * the order to work on them: the weakest first, then the ones still building, then the ones with too few answers, and the
 * mastered ones last, as kept-up. Pure, so the order is tested.
 */
import { english, type Say } from "./say";
import type { Level, StandardLine } from "./trends";

export type StepKind = "FIX" | "BUILD" | "TRY" | "KEEP";

export interface Step {
  standard: string;
  kind: StepKind;
  percent: number;
  answered: number;
}

const KIND: Record<Level, StepKind> = { NEEDS_HELP: "FIX", DEVELOPING: "BUILD", NOT_ENOUGH_DATA: "TRY", MASTERED: "KEEP" };
const RANK: Record<StepKind, number> = { FIX: 0, BUILD: 1, TRY: 2, KEEP: 3 };

/** The path: by kind, then lowest percent first (fewest answers first when trying new), then by code. */
export function learnPath(standards: StandardLine[]): Step[] {
  return standards
    .map((s) => ({ standard: s.standard, kind: KIND[s.level], percent: s.percent, answered: s.answered }))
    .sort((a, b) => RANK[a.kind] - RANK[b.kind]
      || (a.kind === "TRY" ? a.answered - b.answered : a.percent - b.percent)
      || a.standard.localeCompare(b.standard));
}

/** The one thing to do now: the first skill that is not yet mastered; null when everything is mastered or nothing is known. */
export function nextStep(path: Step[]): Step | null {
  return path.find((s) => s.kind !== "KEEP") ?? null;
}

export function stepText(s: Step, say: Say = english): string {
  switch (s.kind) {
    case "FIX": return say("Needs help: {percent}% right. Start here.", { percent: s.percent });
    case "BUILD": return say("Getting there: {percent}% right.", { percent: s.percent });
    case "TRY": return say(s.answered === 1 ? "Only {n} answer so far. Answer a few more to see a level." : "Only {n} answers so far. Answer a few more to see a level.", { n: s.answered });
    default: return say("Mastered: {percent}% right. Keep it fresh.", { percent: s.percent });
  }
}

/**
 * Gap 49, mastery climb: about how many right answers in a row take a skill to the accuracy goal. The API gives the percent
 * (rounded) and the number answered, so the right count is worked back from them. 0 when the skill is already there, null
 * when the goal cannot be worked out (no answers, or a goal outside 1 to 99).
 */
export function rightInARowToGoal(answered: number, percent: number, goalPercent: number): number | null {
  if (answered <= 0 || goalPercent < 1 || goalPercent > 99) return null;
  const right = Math.round((percent / 100) * answered);
  if (right * 100 >= goalPercent * answered) return 0;
  // (right + n) / (answered + n) >= goal / 100  =>  n >= (goal * answered - 100 * right) / (100 - goal)
  return Math.ceil((goalPercent * answered - 100 * right) / (100 - goalPercent));
}

/** The climb in words: "5 right in a row reaches 80%", "At the 80% goal", or "" when there is nothing to say. */
export function climbText(answered: number, percent: number, goalPercent: number, say: Say = english): string {
  const n = rightInARowToGoal(answered, percent, goalPercent);
  if (n === null) return "";
  if (n === 0) return say("At the {goal}% goal. Keep it fresh.", { goal: goalPercent });
  return say(n === 1 ? "{n} right answer in a row reaches {goal}%." : "{n} right answers in a row reaches {goal}%.", { n, goal: goalPercent });
}

/**
 * Part run P4: the skill a "Practise this now" button starts solo practice on (the solo arcade, gap 35), or null when there
 * is nothing to practise: everything is mastered, or the path is empty.
 */
export function practiseNow(path: Step[]): { standard: string } | null {
  const next = nextStep(path);
  return next ? { standard: next.standard } : null;
}
