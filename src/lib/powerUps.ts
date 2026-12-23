import { english, type Say } from "./say";

/**
 * Power-ups in a live game (gap 6): our own four. With the host's Power-ups option on, every player holds one of each
 * for the whole game and may use at most one per question, before answering. The game server decides what each does;
 * this file only names them and says what happened.
 */

export type PowerUpName = "CROSS_OUT" | "STAR" | "SAFETY_NET" | "MORE_TIME";

export interface PowerUpInfo {
  name: PowerUpName;
  label: string;
  /** A small symbol beside the label: decorative, the label says it all. */
  icon: string;
  /** What it does, in a few words, under the label. */
  help: string;
}

export const POWER_UPS: PowerUpInfo[] = [
  { name: "CROSS_OUT", label: "Cross out", icon: "✕", help: "One wrong answer is crossed out" },
  { name: "STAR", label: "Star answer", icon: "★", help: "Right: half the points again" },
  { name: "SAFETY_NET", label: "Safety net", icon: "◡", help: "Wrong: keep your streak" },
  { name: "MORE_TIME", label: "More time", icon: "+10", help: "10 more seconds for you" },
];

const BY_NAME = new Map(POWER_UPS.map((p) => [p.name, p]));

export function powerUpInfo(name: string | null | undefined): PowerUpInfo | null {
  return (name && BY_NAME.get(name as PowerUpName)) || null;
}

/**
 * The power-ups to offer on this question: the ones it takes (as the server lists them), minus those already used in
 * this game; none once one is used on this question.
 */
export function offered(onQuestion: string[] | undefined, used: string[], usedHere: string | null): PowerUpInfo[] {
  if (usedHere || !onQuestion) return [];
  return POWER_UPS.filter((p) => onQuestion.includes(p.name) && !used.includes(p.name));
}

/** How many of the four are still to use. */
export function leftCount(used: string[]): number {
  return POWER_UPS.filter((p) => !used.includes(p.name)).length;
}

/** What the player reads once a power-up is on, before answering. */
export function onText(name: string): string {
  switch (name) {
    case "CROSS_OUT": return "Cross out is on: one wrong answer is crossed out.";
    case "STAR": return "Star answer is on: a right answer earns half its points again.";
    case "SAFETY_NET": return "Safety net is on: a wrong answer won't break your streak.";
    case "MORE_TIME": return "More time is on: you have 10 more seconds.";
    default: return "";
  }
}

/**
 * The line on the result for the power-up used on that question ({@code bonus}: the star's extra points, sent as the
 * result's boost; {@code correct}: whether the answer was right); null when nothing needs saying.
 */
export function resultText(name: string | null, bonus: number, correct: boolean, say: Say = english): string | null {
  if (name === "STAR") {
    return correct && bonus > 0 ? say("Star answer: +{bonus}", { bonus: bonus.toLocaleString() }) : say("Star answer: no points lost");
  }
  if (name === "SAFETY_NET") return correct ? null : say("Safety net: your streak is safe");
  return null;
}
