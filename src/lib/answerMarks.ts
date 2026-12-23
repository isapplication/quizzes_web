/**
 * Part run P13: per-answer grading. The teacher gives one answer its own points and a note; the Quiz API sets the
 * attempt's score from them. These shape the request and the words; the API checks again.
 */
import { english, type Say } from "./say";

export interface MarkedAnswer { number: number; text: string; type: string | null; correct: boolean | null; earned: number;
  mark: number | null; note: string | null; given: string | null }
export interface AnswerSheet { name: string; earned: number; score: number; answers: MarkedAnswer[] }

export const MAX_MARK = 100000;
export const MAX_MARK_NOTE = 300;

/** The request for one answer's mark, or what is wrong. Empty points take the mark away. */
export function markRequest(points: string, note: string):
  { ok: true; body: { points: number | null; note: string | null } } | { ok: false; problem: string } {
  const p = points.trim();
  const n = note.trim();
  if (n.length > MAX_MARK_NOTE) return { ok: false, problem: "Keep the note to " + MAX_MARK_NOTE + " characters or fewer." };
  if (!p) return { ok: true, body: { points: null, note: null } };
  if (!/^\d+$/.test(p) || Number(p) > MAX_MARK) return { ok: false, problem: "Give between 0 and " + MAX_MARK + " points, or leave it empty." };
  return { ok: true, body: { points: Number(p), note: n || null } };
}

/** "Right, 600 points" / "Not right, 0 points" / "Not answered". */
export function earnedLine(a: Pick<MarkedAnswer, "correct" | "earned">, say: Say = english): string {
  if (a.correct === null) return say("Not answered");
  return say(a.correct ? "Right, {n} points" : "Not right, {n} points", { n: a.earned });
}
