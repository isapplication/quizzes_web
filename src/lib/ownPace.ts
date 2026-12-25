/*
 * The Own-pace round (own-pace-round-design.md): every student goes through the quiz at their own speed against one class
 * clock, and a question answered wrong (or passed) comes back after three others, at most three showings in all. The game
 * server decides every question, every return and every point (libs/scoring/OwnPace.java, services/game/.../OwnPaceRound.java);
 * this file only reads what it sends and words it. Nothing here judges an answer.
 */
import type { Say } from "@/lib/say";

/** The round lengths a teacher can choose, in minutes (the API refuses any other). */
export const ROUND_MINUTES = [2, 3, 5, 10] as const;
export const DEFAULT_ROUND_MINUTES = 5;
/** What a student's answer takes on average, for the setup estimate only. */
export const SECONDS_PER_SHOWING = 20;
/** The fewest questions with a right answer a round needs (the API refuses fewer). */
export const MIN_ROUND_QUESTIONS = 4;

/** How many showings a student fits in the round, about. */
export function showingsThatFit(minutes: number): number {
  return Math.round((minutes * 60) / SECONDS_PER_SHOWING);
}

/** A quiz with fewer than 3 questions for each minute of the round could run a quick student out of questions. */
export function tooFewQuestions(questions: number, minutes: number): boolean {
  return questions < 3 * minutes;
}

/** Setup's estimate, in plain words; nothing here is a promise. */
export function estimateText(questions: number, minutes: number, say: Say): string {
  return say("{n} questions count. At about 20 seconds a question, a student fits about {m} showings in {min} minutes. A quick student may finish early.",
    { n: questions, m: showingsThatFit(minutes), min: minutes });
}

/** Whole seconds to m:ss, never negative. */
export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}

/** Where one student is: how far through, and how many came out right (first showings), as the game server counts them. */
export interface OwnProgress {
  reached: number;
  of: number;
  firstRight: number;
  right: number;
  showings: number;
  points: number;
}

const num = (v: unknown, fallback = 0) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

export function parseOwnProgress(raw: unknown): OwnProgress | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  return { reached: num(m.reached), of: num(m.of), firstRight: num(m.firstRight), right: num(m.right), showings: num(m.showings), points: num(m.points) };
}

/** What the classroom screen is sent about the round: counts and one anonymous box for each student. No names, no answers. */
export interface OwnHost {
  startsAt: number;
  endsAt: number;
  serverTime: number;
  questions: number;
  right: number;
  moving: number;
  finished: number;
  offline: number;
  stuck: number;
  finishing: number;
  extraTime: boolean;
  closing: boolean;
  /** One box for each student: how far through (0 to 100), and 0 moving, 1 finished, 2 offline. */
  dots: { fill: number; state: 0 | 1 | 2 }[];
}

export function parseOwnHost(raw: unknown): OwnHost | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  if (typeof m.startsAt !== "number" || typeof m.endsAt !== "number") return null;
  const dots = Array.isArray(m.dots) ? m.dots.flatMap((d) => (Array.isArray(d)
    ? [{ fill: Math.max(0, Math.min(100, num(d[0]))), state: (d[1] === 1 ? 1 : d[1] === 2 ? 2 : 0) as 0 | 1 | 2 }] : [])) : [];
  return {
    startsAt: m.startsAt, endsAt: m.endsAt, serverTime: num(m.serverTime), questions: num(m.questions), right: num(m.right),
    moving: num(m.moving), finished: num(m.finished), offline: num(m.offline), stuck: num(m.stuck), finishing: num(m.finishing),
    extraTime: m.extraTime === true, closing: m.closing === true, dots,
  };
}

/** The answer to one showing, as this phone is sent it. */
export interface OwnResult {
  index: number;
  attempt: number;
  correct: boolean;
  pass: boolean;
  points: number;
  score: number;
  pauseMs: number;
  /** The right answer in words after a miss (choice and typed-answer questions); null when none is shown. */
  rightAnswer: string[] | null;
  /** No question follows: every question is done, or the clock has run out. */
  finished: boolean;
  timeUp: boolean;
  progress: OwnProgress | null;
}

export function parseOwnResult(raw: Record<string, unknown>): OwnResult {
  return {
    index: num(raw.index), attempt: num(raw.attempt, 1), correct: raw.correct === true, pass: raw.pass === true,
    points: num(raw.points), score: num(raw.score), pauseMs: num(raw.pauseMs),
    rightAnswer: Array.isArray(raw.rightAnswer) ? raw.rightAnswer.filter((s): s is string => typeof s === "string") : null,
    finished: raw.finished === true, timeUp: raw.timeUp === true, progress: parseOwnProgress(raw.progress),
  };
}

/** The most-right-first-time line on the podium: up to three students, ties sharing a place. */
export interface OwnFirst {
  rank: number;
  name: string;
  firstRight: number;
}

export function parseOwnFirst(raw: unknown): OwnFirst[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((r) => {
    if (!r || typeof r !== "object") return [];
    const m = r as Record<string, unknown>;
    return typeof m.name === "string" ? [{ rank: num(m.rank, 1), name: m.name, firstRight: num(m.firstRight) }] : [];
  });
}

/** The round's figures as the report keeps them (LIVE_GAME.ROUND_RESULT). */
export interface OwnReport {
  minutes: number;
  sameOrder: boolean;
  questions: number;
  showings: number;
  finishedEarly: number;
  slowestQuestion: number;
  questionFigures: { index: number; firstAnswered: number; firstRight: number; returns: number; returnsRight: number; passes: number; medianMs: number }[];
  students: { name: string; reached: number; firstRight: number; returnRight: number; passes: number; points: number; finished: boolean }[];
}

export function parseOwnReport(raw: unknown): OwnReport | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  if (typeof m.minutes !== "number") return null;
  const rows = (v: unknown) => (Array.isArray(v) ? v.filter((r): r is Record<string, unknown> => !!r && typeof r === "object") : []);
  return {
    minutes: m.minutes, sameOrder: m.sameOrder === true, questions: num(m.questions), showings: num(m.showings),
    finishedEarly: num(m.finishedEarly), slowestQuestion: num(m.slowestQuestion, -1),
    questionFigures: rows(m.questionFigures).map((q) => ({ index: num(q.index), firstAnswered: num(q.firstAnswered), firstRight: num(q.firstRight),
      returns: num(q.returns), returnsRight: num(q.returnsRight), passes: num(q.passes), medianMs: num(q.medianMs) })),
    students: rows(m.students).map((s) => ({ name: String(s.name ?? ""), reached: num(s.reached), firstRight: num(s.firstRight),
      returnRight: num(s.returnRight), passes: num(s.passes), points: num(s.points), finished: s.finished === true })),
  };
}

/** Right first time among the questions a student reached, as a whole percent; null before they reached any. */
export function firstTimePercent(firstRight: number, reached: number): number | null {
  return reached > 0 ? Math.round((firstRight * 100) / reached) : null;
}

/** "Reached {n} of {m}" on a phone. */
export function reachedText(p: OwnProgress, say: Say): string {
  return say("Reached {n} of {m}", { n: p.reached, m: p.of });
}

/** What a phone says about a result, in one line. */
export function resultLine(r: OwnResult, say: Say): string {
  if (r.pass) return say("You passed. It comes back after a few others.");
  if (r.correct) return r.attempt > 1 ? say("Right this time!") : say("Right!");
  return r.attempt >= 3 ? say("Not quite. That was the last look at this one.") : say("Not quite. It comes back after a few others.");
}

/** How many students have been on one question for over a minute. */
export function stuckText(n: number, say: Say): string {
  return say(n === 1 ? "{n} student has been on one question for over a minute" : "{n} students have been on one question for over a minute", { n });
}

/** The podium's one extra line for each of the top three. */
export function firstText(f: OwnFirst, say: Say): string {
  return say("{name} · {n} right the first time", { name: f.name, n: f.firstRight });
}
