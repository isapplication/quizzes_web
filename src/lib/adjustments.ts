/** One student's quiet adjustment in live games (wave 1, F4b), as the API returns it. */
export interface Adjustment {
  extraTimePct: number;
  fewerChoices: boolean;
  readAloud: boolean;
  hideTimer: boolean;
  schoolOn: boolean;
}

export const EXTRA_TIME_CHOICES = [0, 25, 50, 100] as const;

/** A short summary for the card's heading line: "None", or what is on. */
export function adjustmentSummary(a: Pick<Adjustment, "extraTimePct" | "fewerChoices" | "readAloud" | "hideTimer">): string {
  const parts: string[] = [];
  if (a.extraTimePct > 0) parts.push(`+${a.extraTimePct}% time`);
  if (a.fewerChoices) parts.push("fewer choices");
  if (a.readAloud) parts.push("read aloud");
  if (a.hideTimer) parts.push("no timer");
  return parts.length === 0 ? "None" : parts.join(", ");
}
