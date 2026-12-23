/** XP and levels (Part item L3): the shape the API returns and the sentences the card says. */
import { english, type Say } from "./say";

export interface Level {
  xp: number;
  level: number;
  xpIntoLevel: number;
  /** XP the whole level takes; null at the top level. */
  xpForLevel: number | null;
  xpToNext: number | null;
  percentToNext: number;
  rewardType: "xp" | "stickers";
  stickers: string[];
  answers: number;
  top: boolean;
}

/** One sentence on how far the student is, in words (the bar repeats it for the eye). */
export function levelLine(l: Level, say: Say = english): string {
  if (l.top) return say("Top level reached with {xp} XP.", { xp: l.xp.toLocaleString(say.tag) });
  if (l.answers === 0) return say("Answer questions in games and assignments to earn XP.");
  return say("{xp} XP to level {n}.", { xp: l.xpToNext ?? 0, n: l.level + 1 });
}

/** How XP is earned, said once on the card so a student is never left guessing. */
export const XP_RULE = "Every answer earns 5 XP, and up to 10 more for how right it is. A bet never costs you XP.";
