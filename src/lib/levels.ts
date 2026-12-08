/** XP and levels (Part item L3): the shape the API returns and the sentences the card says. */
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
export function levelLine(l: Level): string {
  if (l.top) return "Top level reached with " + l.xp.toLocaleString() + " XP.";
  if (l.answers === 0) return "Answer questions in games and assignments to earn XP.";
  return l.xpToNext + " XP to level " + (l.level + 1) + ".";
}

/** How XP is earned, said once on the card so a student is never left guessing. */
export const XP_RULE = "Every answer earns 5 XP, and up to 10 more for how right it is. A bet never costs you XP.";
