/**
 * Part run P14: live games in Combine and Compare classes. A finished live game's report has a row per player and a
 * row per question in the same shape as an assignment's results, so it can sit beside assignments. Pure, so it is tested.
 */
import type { AttemptLite } from "./combineReports";

/** A live game as the teacher's game list has it. {@code quizKey}: the quiz's id, as an assignment's. */
export interface LiveGameLite {
  gameId: string; quizTitle: string; classCode: string | null; className?: string | null; status: string; players: number; createdAt: string;
  endedAt: string | null; mode: string; quizKey?: string | null;
}

export interface LiveReportLite {
  endedAt: string | null;
  players: { name: string; guest: boolean; score: number; correct: number; questions: number }[];
  questions: { number: number; text: string; answered: number; percentCorrect: number }[];
}

/** Lecture, Unplugged, Tile Board and Build Together games are not marked right or wrong per player, so they are left out. */
const SCORED = new Set(["CLASSIC", "TEAM", "ACCURACY"]);

/** A game that can be combined or compared: ended, scored, with players. */
export function reportableGame(g: LiveGameLite): boolean {
  return g.status === "ENDED" && g.players > 0 && SCORED.has(g.mode ?? "CLASSIC");
}

/** A game's players as finished attempts, so Combine and Compare treat them as an assignment's. */
export function gameAttempts(r: LiveReportLite): AttemptLite[] {
  const at = r.endedAt ?? new Date(0).toISOString();
  return r.players.map((p) => ({ name: p.name, guest: p.guest, score: p.score, correct: p.correct, questions: p.questions, finishedAt: at }));
}

/** The label a game has in a list: "Fractions (live game, 3 Dec)". */
export function gameLabel(g: Pick<LiveGameLite, "quizTitle" | "endedAt" | "createdAt">): string {
  const d = new Date(g.endedAt ?? g.createdAt);
  const day = Number.isNaN(d.getTime()) ? "" : ", " + d.getUTCDate() + " " + d.toLocaleString("en-GB", { month: "short", timeZone: "UTC" });
  return g.quizTitle + " (live game" + day + ")";
}
