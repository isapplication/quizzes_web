
/**
 * Part run P2: a test with a time limit. The API sends when the student's time ends (endsAt); the page counts down from
 * it, warns near the end and hands the test in when it reaches zero. A teacher gives 5 to 180 minutes, or none.
 */
export const MIN_MINUTES = 5;
export const MAX_MINUTES = 180;

/** The choices on the practice test form: none, then common lengths. */
export const TEST_MINUTES = [15, 20, 30, 45, 60, 90] as const;

/** Whole seconds left at {@code now} (ms), never below zero; null when the attempt has no time limit or a bad time. */
export function secondsLeft(endsAt: string | null | undefined, now: number): number | null {
  if (!endsAt) return null;
  const end = Date.parse(endsAt);
  if (Number.isNaN(end)) return null;
  return Math.max(0, Math.ceil((end - now) / 1000));
}

/** "4:05", or "1:02:09" from an hour up. */
export function clockText(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? h + ":" + pad(m) + ":" + pad(s % 60) : m + ":" + pad(s % 60);
}

/** The words a screen reader hears at the marks worth telling, or null between them. */
export function clockAlert(seconds: number): string | null {
  if (seconds === 300) return "Five minutes left.";
  if (seconds === 60) return "One minute left. Your answers are handed in when the time runs out.";
  return null;
}

/** What is wrong with the minutes typed (empty is fine: no limit), or null. */
export function timeLimitProblem(text: string): string | null {
  const t = text.trim();
  if (t === "") return null;
  const n = Number(t);
  if (!Number.isInteger(n) || n < MIN_MINUTES || n > MAX_MINUTES) {
    return "Give a time limit of " + MIN_MINUTES + " to " + MAX_MINUTES + " minutes, or leave it empty for none.";
  }
  return null;
}

/** The minutes to save: null for an empty box. */
export function timeLimitMinutes(text: string): number | null {
  return text.trim() === "" ? null : Number(text.trim());
}

/** "30 minutes" or "No time limit". */
export function timeLimitText(minutes: number | null | undefined): string {
  return minutes ? minutes + " minutes" : "No time limit";
}
