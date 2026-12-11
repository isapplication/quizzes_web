/** Part run P18: the student's own "Due for review" shelf. The Quiz API counts; this only says it. */
export interface DueShelf { due: number; min: number }

/** What the shelf says, or null when there is too little due to show it. */
export function shelfLine(s: DueShelf): string | null {
  if (s.due < s.min) return null;
  return s.due + " questions you met before are due for review. Answer them again to keep them fresh.";
}

/** How a review comes back: a day after a wrong answer, then after longer gaps of right ones. */
export const SHELF_RULE = "A question comes back a day after a wrong answer, then after 3, 7, 14 and 30 days of right ones. Reviewing is up to you.";
