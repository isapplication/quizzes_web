/**
 * Gap 22: "show your work". A student's note on how they got an answer, up to 1000 characters; the server holds the same
 * limit. Empty takes the note away.
 */
export const MAX_WORK = 1000;

/** What to send for the typed note: trimmed, or a problem in words when it is too long. */
export function workText(typed: string): { ok: true; text: string } | { ok: false; problem: string } {
  const text = typed.trim();
  if (text.length > MAX_WORK) return { ok: false, problem: "Keep your working to " + MAX_WORK + " characters or fewer." };
  return { ok: true, text };
}

/** The teacher's list of a student's notes: [question number, text] in question order, from the server's object. */
export function workList(work: Record<string, string> | null | undefined): [number, string][] {
  return Object.entries(work ?? {})
    .map(([n, t]): [number, string] => [Number(n), t])
    .filter(([n, t]) => Number.isInteger(n) && n > 0 && t.trim() !== "")
    .sort((a, b) => a[0] - b[0]);
}
