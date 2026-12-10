/**
 * Gap 21: a teacher's own score for one attempt. The server holds the same limits (0 to 100000, a note up to 300
 * characters); checking here only saves a round trip and words the problem for the person typing.
 */
export const MAX_SCORE = 100000;
export const MAX_NOTE = 300;

export type GradeRequest = { score: number | null; note: string | null };

/** The request for what was typed: an empty score takes the hand-set score back; otherwise a whole number in range. */
export function gradeRequest(scoreText: string, note: string): { ok: true; body: GradeRequest } | { ok: false; problem: string } {
  const text = scoreText.trim();
  const cleaned = note.trim();
  if (cleaned.length > MAX_NOTE) {
    return { ok: false, problem: "Keep the note to " + MAX_NOTE + " characters or fewer." };
  }
  if (text === "") return { ok: true, body: { score: null, note: null } };
  if (!/^\d+$/.test(text)) {
    return { ok: false, problem: "Type the score as a whole number, or leave it empty to use the score the student earned." };
  }
  const score = Number(text);
  if (score > MAX_SCORE) return { ok: false, problem: "The score can be at most " + MAX_SCORE + "." };
  return { ok: true, body: { score, note: cleaned === "" ? null : cleaned } };
}

/** "Earned 800" beside a hand-set score, so the teacher always sees both; null when the score is the earned one. */
export function earnedText(earnedScore: number | null | undefined): string | null {
  return earnedScore == null ? null : "Earned " + earnedScore;
}
