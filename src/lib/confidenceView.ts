/** Gap 43: how sure the class was, from a Confidence game's bets. The Quiz API counts; these only shape what a teacher reads. */
export interface SureRow { number: number; text: string; sureRight: number; sureWrong: number; noBet: number; misconception: boolean }
export interface Calibration { bets: number; sureRight: number; sureWrong: number; questions: SureRow[] }

/** One sentence about the whole game, or null when nobody bet (not a Confidence game). */
export function calibrationLine(c: Calibration | null | undefined): string | null {
  if (!c || c.bets === 0) return null;
  const pct = Math.round((100 * c.sureWrong) / c.bets);
  return c.bets + (c.bets === 1 ? " bet" : " bets") + ": " + c.sureRight + " won and " + c.sureWrong + " lost (" + pct + "% sure but wrong).";
}

/** The questions to teach again: where enough sure players were wrong, worst first. */
export function misconceptions(c: Calibration | null | undefined): SureRow[] {
  return (c?.questions ?? []).filter((q) => q.misconception).sort((a, b) => b.sureWrong - a.sureWrong || a.number - b.number);
}
