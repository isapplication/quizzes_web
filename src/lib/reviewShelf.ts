/** Part run P18: the student's own "Due for review" shelf. The Quiz API counts; this only says it. */
import { english, type Say } from "./say";

export interface DueShelf { due: number; min: number }

/** What the shelf says, or null when there is too little due to show it. */
export function shelfLine(s: DueShelf, say: Say = english): string | null {
  if (s.due < s.min) return null;
  return say("{n} questions you met before are due for review. Answer them again to keep them fresh.", { n: s.due });
}

/** How a review comes back: a day after a wrong answer, then after longer gaps of right ones. */
export const SHELF_RULE = "A question comes back a day after a wrong answer, then after 3, 7, 14 and 30 days of right ones. Reviewing is up to you.";
