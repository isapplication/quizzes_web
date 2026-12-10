/** Gap 39: the monthly challenge. The Quiz API counts the answers; these only shape what the student reads. */
export interface Earned { month: string; name: string }
export interface Challenge { month: string; name: string; goal: number; answered: number; done: boolean; earned: Earned[] }

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "2026-11" as "November 2026"; the text as it came when it is not a month. */
export function monthLabel(month: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  const index = m ? Number(m[2]) - 1 : -1;
  return m && index >= 0 && index < 12 ? MONTHS[index] + " " + m[1] : month;
}

export function challengeText(c: Challenge): string {
  if (c.done) return "Done! You answered " + c.answered + " questions this month.";
  const left = c.goal - c.answered;
  return c.answered + " of " + c.goal + " questions answered. " + left + " more to finish.";
}

/** How full the bar is, 0 to 100. */
export function challengeFill(c: Pick<Challenge, "goal" | "answered">): number {
  return c.goal <= 0 ? 0 : Math.min(100, Math.round((100 * c.answered) / c.goal));
}
