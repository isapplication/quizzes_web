/**
 * Gap 32: an adaptive learn path. From a student's own level per standard (the API decides every level), put the skills in
 * the order to work on them: the weakest first, then the ones still building, then the ones with too few answers, and the
 * mastered ones last, as kept-up. Pure, so the order is tested.
 */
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

export function stepText(s: Step): string {
  switch (s.kind) {
    case "FIX": return "Needs help: " + s.percent + "% right. Start here.";
    case "BUILD": return "Getting there: " + s.percent + "% right.";
    case "TRY": return "Only " + s.answered + (s.answered === 1 ? " answer" : " answers") + " so far. Answer a few more to see a level.";
    default: return "Mastered: " + s.percent + "% right. Keep it fresh.";
  }
}
