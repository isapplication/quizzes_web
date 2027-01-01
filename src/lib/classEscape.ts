/*
 * Class escape (class-escape-design.md): a payoff on the Own-pace round, not a mode. The class is one caravan crossing a
 * desert ahead of a sandstorm. Every third right answer, from anyone, pushes everyone one step; at each oasis the round
 * pauses and the whole class answers one shared question. The game server decides every push, every oasis and every award
 * (libs/scoring/Escape.java, services/game/.../ClassEscape.java); this file only reads what it sends, words it, and
 * repeats the setup sums. Nothing here judges an answer, moves the caravan or opens an oasis.
 */
import type { Say } from "@/lib/say";
// Relative: the unit tests need this one at run time, without the "@/" alias.
import { clock } from "./ownPace";
import { formatNumber, keyText } from "./questionTypes";

// ---------------------------------------------------------------- numbers the game server owns (pinned in sharedConstants.test.ts)

/** Escape.PUSH_ANSWERS: this many right answers, from anyone in the class, are one push. */
export const PUSH_ANSWERS = 3;
/** Escape.SECONDS_PER_ANSWER, Escape.RIGHT_SHARE and Escape.ROUTE_SHARE: the guesses behind the route's length. */
export const SECONDS_PER_ANSWER = 20;
export const RIGHT_SHARE = 0.7;
export const ROUTE_SHARE = 0.8;
/** Escape.MIN_ROUTE and Escape.MAX_ROUTE: the shortest and longest route, in steps, when the clock sets it. */
export const MIN_ROUTE = 12;
export const MAX_ROUTE = 240;
/** Escape.DECK_SHARE: the share of every student's deck the route may ask for. */
export const DECK_SHARE = 0.8;
/** Escape.LEGS and Escape.DEFAULT_LEGS: a leg ends at an oasis. */
export const LEG_CHOICES = [2, 3] as const;
export const DEFAULT_LEGS = 3;
/** Escape.LENGTHS: the round lengths a class escape may have, in minutes. */
export const ESCAPE_MINUTES = [3, 5, 10] as const;
/** Escape.MIN_DECK (OwnPace.MIN_QUESTIONS): the questions of their own every student keeps beside the shared ones. */
export const MIN_DECK = 4;
/** Escape.COMFORTABLE_DECK: spare shared questions are kept back only while the decks still have this many. */
export const COMFORTABLE_DECK = 11;
/** Escape.BEAT_MS: how long a shared question is open. */
export const BEAT_MS = 30_000;
/** Escape.MAX_ADDS: how often "+1 minute" may be pressed. */
export const MAX_ADDS = 2;

/** The payoff's name on the wire (Payoff.ESCAPE). */
export const ESCAPE_PAYOFF = "ESCAPE";
/** Payoff.GLOBE: Globe Trek is the same journey to the game server, along one of its routes (lib/globeTrek.ts). */
export const GLOBE_PAYOFF = "GLOBE";
const isJourney = (payoff: unknown) => payoff === ESCAPE_PAYOFF || payoff === GLOBE_PAYOFF;

/** Escape.KNEW_MOST, Escape.PUSHED_HARDEST and Escape.KEPT_GOING. */
export const ESCAPE_AWARDS = ["KNEW_MOST", "PUSHED_HARDEST", "KEPT_GOING"] as const;
export type EscapeAwardKey = (typeof ESCAPE_AWARDS)[number];

// ---------------------------------------------------------------- the setup sums (Escape, mirrored)

/** Escape.questionsNeeded: one question for every oasis, and four for the students' own decks. */
export function questionsNeeded(legs: number): number {
  return legs + MIN_DECK;
}

/** Escape.reservedCount: how many questions are kept for the oases, spares for second tries included. */
export function keptBack(usable: number, legs: number): number {
  return legs + Math.max(0, Math.min(legs, usable - legs - COMFORTABLE_DECK));
}

/** Escape.route: how many steps the route has, for a class of this size. */
export function routeSteps(students: number, clockSeconds: number, deck: number, legs: number): number {
  const n = Math.max(1, students);
  const byTime = Math.max(MIN_ROUTE, Math.min(MAX_ROUTE, Math.round(expectedPushes(n, clockSeconds) * ROUTE_SHARE)));
  const byDecks = Math.floor((n * deck * DECK_SHARE) / PUSH_ANSWERS + 1e-9);
  return Math.max(legs, Math.min(byTime, byDecks));
}

/** The pushes Escape.route expects of a class: answers that fit in the clock, times the share that is right, over three. */
export function expectedPushes(students: number, clockSeconds: number): number {
  return ((Math.max(1, students) * clockSeconds) / SECONDS_PER_ANSWER) * (RIGHT_SHARE / PUSH_ANSWERS);
}

/** Escape.stormStep: where the storm stands. It follows the clock alone, so a longer clock puts it further back. */
export function stormAt(leftMs: number, totalMs: number, route: number): number {
  if (totalMs <= 0) return route;
  return Math.floor((route * Math.max(0, Math.min(totalMs - leftMs, totalMs))) / totalMs);
}

/**
 * How many legs a self-test can finish: one student alone lands a push only with every third right answer, so each leg
 * takes three questions of the student's own. Null when the quiz is too short for even two.
 */
export function selfTestLegs(usable: number): number | null {
  for (const legs of [3, 2]) if (usable >= questionsNeeded(legs) && usable - keptBack(usable, legs) >= PUSH_ANSWERS * legs) return legs;
  return null;
}

/** The fewest questions a self-test can finish with: two oases, and three questions of the student's own for each leg. */
export const SELF_TEST_QUESTIONS = 2 + PUSH_ANSWERS * 2;

/** The quiz a self-test starts with: the newest with enough questions for every way of playing, else the one with the most. */
export function quizToTest<Q extends { playableCount: number; kind?: string }>(quizzes: Q[]): Q | undefined {
  return quizzes.find((q) => q.kind !== "STORY" && q.playableCount >= SELF_TEST_QUESTIONS)
    ?? [...quizzes].sort((a, b) => b.playableCount - a.playableCount)[0];
}

// ---------------------------------------------------------------- teacher setup

/** What the teacher has chosen on the Own-pace card. */
export interface EscapeSetupValue {
  on: boolean;
  legs: number;
  /** Show places and the points podium at the end. Off: the journey and its three awards are the ending. */
  places: boolean;
  /** About how many students will play: for the estimate only. The game server lays the route for who is there at Start. */
  students: number;
}

export const NEW_ESCAPE: EscapeSetupValue = { on: false, legs: DEFAULT_LEGS, places: false, students: 25 };

/** The round length once a class escape is on: 2 minutes is too short for a journey with stops, so it becomes 3. */
export function escapeMinutes(minutes: number): number {
  return (ESCAPE_MINUTES as readonly number[]).includes(minutes) ? minutes : ESCAPE_MINUTES[0];
}

export interface EscapeProblem {
  field: "legs" | "minutes" | "questions";
  /** The server's refusal this prevents (LiveService). */
  code: string;
  message: string;
}

/** Why this setup cannot be hosted yet, in words that say what is wrong and what to do; null when it can. */
export function escapeProblem(s: EscapeSetupValue, questions: number, minutes: number, say: Say): EscapeProblem | null {
  if (!s.on) return null;
  if (!(LEG_CHOICES as readonly number[]).includes(s.legs)) {
    return { field: "legs", code: "invalid_escape_legs", message: say("A class escape has 2 or 3 legs. Choose one of them.") };
  }
  if (!(ESCAPE_MINUTES as readonly number[]).includes(minutes)) {
    return { field: "minutes", code: "invalid_escape_length", message: say("A class escape lasts 3, 5 or 10 minutes. Choose one of them.") };
  }
  const needed = questionsNeeded(s.legs);
  if (questions >= needed) return null;
  return {
    field: "questions", code: "too_few_escape_questions",
    message: say("A class escape with {n} legs needs {m} questions with a right answer: one for each oasis and 4 for students' own pace. This quiz has {count}.",
      { n: s.legs, m: needed, count: questions }) + " "
      + (s.legs > 2 && questions >= questionsNeeded(2) ? say("Choose 2 legs, or add a question.") : say("Add more questions, or play a plain Own-pace round.")),
  };
}

/**
 * What a class escape adds to the host request (LiveController.HostRequest); nothing without one, so whatever another
 * payoff has put there stays. It never carries a picture: a round has one payoff.
 */
export function escapeRequest(s: EscapeSetupValue, ownPace: boolean): { payoff?: string; picture?: null; escapeLegs?: number } {
  return ownPace && s.on ? { payoff: ESCAPE_PAYOFF, picture: null, escapeLegs: s.legs } : {};
}

/** The live line under the switch: how many questions are kept for the oases and how many are the students' own. */
export function decksText(questions: number, legs: number, say: Say): string {
  const kept = keptBack(questions, legs);
  return say("Your quiz: {n} questions that count. {m} are kept for the oases, {count} are in the students' own decks.", { n: questions, m: kept, count: questions - kept });
}

/** Whether a class of this size should cross the route in this time, by the game server's own guesses. */
export function likelyToFinish(students: number, minutes: number, questions: number, legs: number): boolean {
  return expectedPushes(students, minutes * 60) >= routeSteps(students, minutes * 60, questions - keptBack(questions, legs), legs);
}

export function estimateEscape(students: number, minutes: number, questions: number, legs: number, say: Say): string {
  const route = routeSteps(students, minutes * 60, questions - keptBack(questions, legs), legs);
  const steps = say("For {n} students in {m} minutes the route has about {count} steps.", { n: students, m: minutes, count: route });
  return steps + " " + (likelyToFinish(students, minutes, questions, legs) ? say("Your class should reach the last oasis.")
    : minutes < 10 ? say("A class this small may not reach the last oasis in this time. Choose more minutes, or press +1 minute during the game.")
      : say("A class this small may not reach the last oasis. You can press +1 minute twice during the game."));
}

// ---------------------------------------------------------------- reading the game server's messages

const num = (v: unknown, fallback = 0) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const rowsOf = (v: unknown) => (Array.isArray(v) ? v.flatMap((x) => { const o = obj(x); return o ? [o] : []; }) : []);
const words = (v: unknown): string[] => (Array.isArray(v) ? v.filter((s): s is string => typeof s === "string" && s !== "") : []);

/** Where the caravan is. Every screen gets this; it names nobody. */
export interface Place {
  route: number;
  legs: number;
  /** The step each oasis stands on, in order; the last is the end of the route. */
  shelters: number[];
  step: number;
  opened: number;
  escaped: boolean;
  /** Globe Trek: which route; null in a class escape. */
  trek: string | null;
  /** Globe Trek: the globe is switched off for everyone in this game, and the flat map takes its place. */
  flatOnly: boolean;
}

export function parsePlace(raw: unknown): Place | null {
  const m = obj(raw);
  const route = num(m?.route);
  if (!m || route < 1) return null;
  const shelters = Array.isArray(m.shelters) ? m.shelters.map((s) => num(s)).filter((s) => s >= 1 && s <= route) : [];
  return { route, legs: num(m.legs, shelters.length), shelters, step: Math.max(0, Math.min(route, num(m.step))), opened: num(m.opened), escaped: m.escaped === true,
    trek: typeof m.trek === "string" ? m.trek : null, flatOnly: m.flatOnly === true };
}

/** "Look up!": the pause before a shared question, and which oasis it is for. */
export interface Held {
  shelter: number;
  attempt: number;
  legs: number;
  opensAt: number;
}

/** A shared question while it is open. The question carries no key: that comes with the result. */
export interface Beat extends Held {
  index: number;
  closesAt: number;
  question: Record<string, unknown>;
}

/** How a shared question went. The right answer is missing on a phone when the teacher keeps answers to the class screen. */
export interface BeatResult {
  shelter: number;
  attempt: number;
  legs: number;
  index: number;
  answered: number;
  right: number;
  opens: boolean;
  escaped: boolean;
  resumeAt: number;
  correctIndexes: number[];
  /** The right answer in words, or null when none was sent or it has no words (a pin on a picture). */
  rightAnswer: string | null;
  explanation: string | null;
  /** This student's own answer; null on the class screen. */
  mine: { answered: boolean; correct: boolean; partly: boolean; points: number } | null;
}

function parseHeld(m: Record<string, unknown>): Held {
  return { shelter: Math.max(1, num(m.shelter, 1)), attempt: Math.max(1, num(m.attempt, 1)), legs: num(m.legs, DEFAULT_LEGS), opensAt: num(m.opensAt) };
}

/** What a shared question never has on a phone or the class screen: it is not worth speed points, boosts or a team talk. */
const NOT_HERE = ["scoring", "readingMs", "boosts", "powerUps", "talkEndsAt", "howSure", "hold"];

function parseBeat(m: Record<string, unknown>): Beat | null {
  const q = obj(m.question);
  if (!q) return null;
  const held = parseHeld(m);
  const question: Record<string, unknown> = { ...q, index: num(m.index), openedAt: held.opensAt, closesAt: num(m.closesAt), timed: true };
  for (const key of NOT_HERE) delete question[key];
  return { ...held, index: num(m.index), closesAt: num(m.closesAt), question };
}

function parseBeatResult(m: Record<string, unknown>, question: Record<string, unknown> | null): BeatResult {
  const choices = words(question?.choices);
  const correctIndexes = Array.isArray(m.correctIndexes) ? m.correctIndexes.filter((n): n is number => typeof n === "number") : [];
  const right = words(m.rightAnswer);
  return {
    shelter: num(m.shelter, 1), attempt: num(m.attempt, 1), legs: num(m.legs, DEFAULT_LEGS), index: num(m.index), answered: num(m.answered), right: num(m.right),
    opens: m.opens === true, escaped: m.escaped === true, resumeAt: num(m.resumeAt), correctIndexes,
    rightAnswer: right.length > 0 ? right.join(", ") : typeof m.qtype === "string" ? keyText(m.qtype, m.key as never, choices, correctIndexes) : null,
    explanation: typeof m.explanation === "string" && m.explanation ? m.explanation : null,
    mine: "youAnswered" in m ? { answered: m.youAnswered === true, correct: m.correct === true, partly: m.correct !== true && num(m.fraction) > 0, points: num(m.points) } : null,
  };
}

/** Where a shared question stands on a screen: LOOK ("Look up!"), OPEN, RESULT, or none going on. */
export type Stage = "LOOK" | "OPEN" | "RESULT" | null;

interface Stops {
  held: Held | null;
  beat: Beat | null;
  result: BeatResult | null;
}
const NO_STOP: Stops = { held: null, beat: null, result: null };

export function stageOf(s: Stops | null): Stage {
  return !s ? null : s.result ? "RESULT" : s.beat ? "OPEN" : s.held ? "LOOK" : null;
}

/** One of the three messages of a shared question, folded in. The question stays through its result, which names its answers. */
function stopAfter(s: Stops, m: Record<string, unknown>): Stops | null {
  switch (m.type) {
    case "escapeHeld": return { held: parseHeld(m), beat: null, result: null };
    case "escapeBeat": {
      const beat = parseBeat(m);
      return beat && { held: null, beat, result: null };
    }
    case "escapeBeatResult": return { held: null, beat: s.beat, result: parseBeatResult(m, s.beat?.question ?? null) };
    default: return null;
  }
}

// ---------------------------------------------------------------- the phone

export interface EscapePhone extends Stops {
  place: Place;
  /** The answer just given landed a push: true only until the next one. */
  landed: boolean;
  landedTotal: number;
  /** What the game server holds as this student's answer to the shared question; null until it has said so. */
  yours: Record<string, unknown> | null;
  /** An answer has been sent and the game server has not said yet that it has it. */
  sending: boolean;
  /** Why an answer was not taken, in the game server's words. */
  refused: string | null;
}

const START: Omit<EscapePhone, "place"> = { ...NO_STOP, landed: false, landedTotal: 0, yours: null, sending: false, refused: null };

/** This phone's class escape after a message; null in a game without one, and nothing changes for a message that is not its own. */
export function escapeAfter(s: EscapePhone | null, m: Record<string, unknown>): EscapePhone | null {
  if (m.type === "escapeStart") {
    const place = parsePlace(m);
    return place && { ...START, place };
  }
  if (m.type === "joined") {
    const e = obj(m.escape);
    const place = parsePlace(e);
    if (!isJourney(m.payoff) || !place) return null;
    const fresh = { ...START, place, landedTotal: num(e?.landedTotal) };
    const beat = obj(e?.beatMessage);
    return beat ? escapeAfter(fresh, beat) : fresh;
  }
  if (!s) return s;
  switch (m.type) {
    case "ownResult": {
      const e = obj(m.escape);
      return e ? { ...s, place: parsePlace(e) ?? s.place, landed: e.landed === true, landedTotal: num(e.landedTotal, s.landedTotal) } : s;
    }
    case "escapeHeld": case "escapeBeat": case "escapeBeatResult": {
      const stops = stopAfter(s, m);
      if (!stops) return s;
      return { ...s, ...stops, landed: false, sending: false, refused: null, yours: m.type === "escapeBeat" ? obj(m.yourAnswer) : m.type === "escapeHeld" ? null : s.yours };
    }
    case "beatSent": return { ...s, sending: true, refused: null };
    case "escapeAnswered": return s.beat && num(m.index) === s.beat.index ? { ...s, yours: obj(m.answer), sending: false, refused: null } : s;
    case "escapeRefused": return { ...s, sending: false, refused: typeof m.message === "string" ? m.message : "" };
    case "escapeResume": return { ...s, ...NO_STOP, yours: null, sending: false, refused: null, place: parsePlace(m.escape) ?? { ...s.place, escaped: m.escaped === true } };
    default: return s;
  }
}

/** This student's answer to the shared question in words, so a phone that was reloaded still says what it holds. */
export function answerWords(answer: Record<string, unknown> | null, question: Record<string, unknown> | null, say: Say): string | null {
  if (!answer) return null;
  const choices = words(question?.choices);
  const at = (v: unknown) => (Array.isArray(v) ? v.flatMap((i) => (typeof i === "number" && choices[i] !== undefined ? [choices[i]] : [])) : []);
  if (typeof answer.choice === "number") return choices[answer.choice] ?? null;
  if (Array.isArray(answer.choices)) return at(answer.choices).join(", ") || null;
  if (Array.isArray(answer.order)) return at(answer.order).join(" → ") || null;
  if (typeof answer.text === "string") return answer.text || null;
  if (typeof answer.value === "number") {
    const slider = obj(question?.slider);
    return formatNumber(answer.value, num(slider?.step, 1), typeof slider?.unit === "string" ? slider.unit : "");
  }
  if (Array.isArray(answer.blanks)) return answer.blanks.map((b) => (typeof b === "string" && b ? b : "—")).join(" · ");
  const point = obj(answer.point);
  if (point) return say("Pin at {x}% across, {y}% down", { x: Math.round(num(point.x) * 100), y: Math.round(num(point.y) * 100) });
  return null;
}

// ---------------------------------------------------------------- the class screen

/** The class screen's journey: counts only, never a name. */
export interface HostEscape extends Stops {
  place: Place;
  right: number;
  pushes: number;
  /** The clock is stopped for a shared question; {@code leftMs} is then what is left on it. */
  paused: boolean;
  leftMs: number;
  totalMs: number;
  adds: number;
  addsLeft: number;
  /** The first try did not open this oasis: another comes after a short run. */
  tryAgain: boolean;
  answered: number;
  expected: number;
  /** The round's end on the server's clock, while it runs. */
  endsAt: number;
  /** When the last "+1 minute" was announced (the server's clock); 0 for none. */
  addedAt: number;
}

function journeyOf(s: HostEscape | null, raw: unknown, endsAt: number): HostEscape | null {
  const m = obj(raw);
  const place = parsePlace(m);
  if (!m || !place) return s;
  const beat = obj(m.beat);
  return {
    held: s?.held ?? null, beat: s?.beat ?? null, result: s?.result ?? null, addedAt: s?.addedAt ?? 0, place, right: num(m.right), pushes: num(m.pushes),
    paused: m.paused === true, leftMs: num(m.leftMs), totalMs: num(m.totalMs), adds: num(m.adds), addsLeft: num(m.addsLeft), tryAgain: m.tryAgain === true,
    answered: num(beat?.answered), expected: num(beat?.expected), endsAt: endsAt || s?.endsAt || 0,
  };
}

/** The class screen's journey after a message; a message that is not about it changes nothing. */
export function hostEscapeAfter(s: HostEscape | null, m: Record<string, unknown>): HostEscape | null {
  if (m.type === "ownHost" || m.type === "ownStart") return journeyOf(s, m.escape, num(m.endsAt));
  if (m.type === "state") {
    if (m.payoff !== undefined && !isJourney(m.payoff)) return null;
    if (m.phase !== "ROUND") return s;
    const next = journeyOf(null, m.escape, num(obj(m.own)?.endsAt));
    const beat = obj(obj(m.escape)?.beatMessage);
    return next && beat ? hostEscapeAfter(next, beat) : next;
  }
  if (!s) return s;
  switch (m.type) {
    case "escapeHeld": case "escapeBeat": case "escapeBeatResult": {
      const stops = stopAfter(s, m);
      if (!stops) return s;
      // The clock stops the moment the class is told to look up; what is left on it is worked out once, here.
      const leftMs = s.paused ? s.leftMs : Math.max(0, s.endsAt - num(m.serverTime, s.endsAt));
      // The class stops because the caravan has reached this oasis; the step that took it there may still be on its way.
      const reached = s.place.shelters[num(m.shelter, 1) - 1] ?? 0;
      return { ...s, ...stops, place: { ...s.place, step: Math.max(s.place.step, reached) }, paused: true, leftMs, answered: m.type === "escapeHeld" ? 0 : m.type === "escapeBeatResult" ? num(m.answered) : s.answered };
    }
    case "escapeResume": return journeyOf({ ...s, ...NO_STOP }, m.journey, num(m.endsAt));
    case "escapeAdded": return { ...s, adds: num(m.adds, s.adds), addsLeft: num(m.addsLeft, s.addsLeft), endsAt: num(m.endsAt, s.endsAt), totalMs: s.totalMs + num(m.addedMs),
      leftMs: s.leftMs + num(m.addedMs), addedAt: num(m.serverTime) };
    default: return s;
  }
}

/** What is left on the round's clock now: it stands still during a shared question, and for good once the class has escaped. */
export function leftNow(s: HostEscape, now: number): number {
  return Math.max(0, s.paused || s.place.escaped ? s.leftMs : Math.min(s.totalMs || Infinity, s.endsAt - now));
}

// ---------------------------------------------------------------- words for the screens

/** "Caravan: step 44 of 70". The phone shows this much and no more. */
export function stepText(p: Place, say: Say): string {
  return say("Caravan: step {n} of {m}", { n: p.step, m: p.route });
}

/** The journey in words, everything the drawing shows: where the caravan is, the oases, and where the storm is. */
export function journeyText(p: Place, storm: number, say: Say): string {
  const ahead = p.step - storm;
  return [stepText(p, say), say("{n} of {m} oases open", { n: p.opened, m: p.legs }),
    // At the very start both stand on the first step: "level with us" would only frighten.
    p.escaped || (storm === 0 && p.step === 0) ? null
    : ahead > 1 ? say("the storm is {n} steps behind", { n: ahead }) : ahead === 1 ? say("the storm is 1 step behind") : ahead === 0 ? say("the storm is level with us")
      : ahead === -1 ? say("the storm is 1 step ahead") : say("the storm is {n} steps ahead", { n: -ahead })].filter(Boolean).join(" · ");
}

/** How long "The teacher gave us another minute" and each reminder stay up. */
export const NEWS_MS = 8_000;

/**
 * The one line of news under the journey: the most useful thing to say now, or nothing. It is the only part of the
 * journey read out by a screen reader, so it changes a few times in a round and never with every step.
 */
export function newsText(s: HostEscape, now: number, moving: number, say: Say): string {
  if (s.place.escaped) return moving > 0 ? say("We got through! Students are finishing the question they are on.") : say("We got through!");
  // Adding a minute stretches the storm's clock too, so it falls back: the line says so.
  if (s.addedAt > 0 && now - s.addedAt < NEWS_MS) return say("The teacher gave us another minute, and the storm fell back a little.");
  const left = leftNow(s, now);
  if (left <= 0) return moving > 0 ? say("The clock has stopped. Right answers still count while students finish the question they are on.") : say("The clock has stopped.");
  if (left <= 30_000 && left > 30_000 - NEWS_MS) return say("30 seconds left");
  if (left <= 60_000 && left > 60_000 - NEWS_MS) return say("1 minute left");
  if (s.tryAgain) return say("This oasis is still closed. One more try after a short run.");
  if (stormAt(left, s.totalMs, s.place.route) > s.place.step) return say("The storm is ahead of us. Keep going!");
  return "";
}

/** "Oasis 2 of 3", and that it is the second try when it is. */
export function oasisText(b: { shelter: number; attempt: number; legs: number }, say: Say): string {
  return say("Oasis {n} of {m}", { n: b.shelter, m: b.legs }) + (b.attempt > 1 ? " · " + say("second try") : "");
}

export function answeredText(answered: number, expected: number, say: Say): string {
  return say("{n} of {m} answered", { n: answered, m: Math.max(answered, expected) });
}

/** What the class's answers did. It says how the class did together and never who was wrong. */
export function beatOutcome(r: Pick<BeatResult, "opens" | "escaped" | "attempt" | "answered" | "right">, say: Say): string {
  if (r.escaped) return say("The last oasis opens. We got through!");
  if (r.opens) return r.attempt > 1 && r.right * 2 < Math.max(1, r.answered) ? say("The oasis opens. A second try always does.") : say("The oasis opens!");
  return say("Not enough of us this time. One more try after a short run.");
}

export function rightCountText(r: { answered: number; right: number }, say: Say): string {
  return r.answered === 0 ? say("Nobody answered this one.") : say("{n} of {m} answers were right", { n: r.right, m: r.answered });
}

/** What a phone says about this student's own answer to the shared question. */
export function mineText(mine: NonNullable<BeatResult["mine"]>, say: Say): string {
  return !mine.answered ? say("You didn't answer this one. That costs nothing.") : mine.correct ? say("Your answer was right!") : mine.partly ? say("Your answer was partly right.")
    : say("Not quite this time. It costs the class nothing.");
}

// ---------------------------------------------------------------- the ending

/** The class's ending: how far it got and its totals. Every screen and the report get it; it names nobody. */
export interface Ending {
  place: Place;
  right: number;
  pushes: number;
  stormStep: number;
  aheadMs: number;
  beatStorm: boolean;
  usedMs: number;
  totalMs: number;
  adds: number;
}

export function parseEnding(raw: unknown): Ending | null {
  const m = obj(raw);
  const place = parsePlace(m);
  if (!m || !place) return null;
  return { place, right: num(m.right), pushes: num(m.pushes), stormStep: num(m.stormStep), aheadMs: num(m.aheadMs), beatStorm: m.beatStorm === true,
    // The last questions are finished after the clock has stopped: that is not time on the clock.
    usedMs: Math.min(num(m.usedMs), num(m.totalMs)),
    totalMs: num(m.totalMs), adds: num(m.adds) };
}

/** How the journey ended, in one kind and true line. There is no losing one. */
export function outcomeText(e: Ending, say: Say): string {
  const { place } = e;
  if (place.escaped && e.beatStorm) {
    const s = Math.max(1, Math.round(e.aheadMs / 1000));
    return s === 1 ? say("We got through, 1 second ahead of the storm!") : s < 60 ? say("We got through, {n} seconds ahead of the storm!", { n: s })
      : say("We got through, {time} ahead of the storm!", { time: clock(s * 1000) });
  }
  if (place.escaped) return say("We got through! The storm caught up, and we kept going.");
  const reached = place.shelters.filter((s) => place.step >= s).length;
  if (reached > 0) return say("We reached oasis {n} of {m}.", { n: reached, m: place.legs });
  return place.step === 1 ? say("We crossed 1 step of the desert together.") : place.step > 0 ? say("We crossed {n} steps of the desert together.", { n: place.step })
    : say("We set out together. Every third right answer moves the caravan a step.");
}

/** One of the three awards as the class screen is sent it: the winners by name (a tie is shared). */
export interface EscapeAward {
  key: EscapeAwardKey;
  value: number;
  names: string[];
}

const isAward = (k: unknown): k is EscapeAwardKey => (ESCAPE_AWARDS as readonly unknown[]).includes(k);

export function parseAwards(raw: unknown): EscapeAward[] {
  return rowsOf(raw).flatMap((a) => (isAward(a.key) && num(a.value) > 0 && words(a.names).length > 0 ? [{ key: a.key, value: num(a.value), names: words(a.names) }] : []));
}

export function awardTitle(key: string, say: Say): string {
  return key === "KNEW_MOST" ? say("Knew the most") : key === "PUSHED_HARDEST" ? say("Pushed the hardest") : say("Kept going");
}

/** The figure that won an award, in words. */
export function awardFigure(key: string, n: number, say: Say): string {
  if (key === "KNEW_MOST") return say("{n} right the first time", { n });
  if (key === "PUSHED_HARDEST") return n === 1 ? say("landed 1 push") : say("landed {n} pushes", { n });
  return n === 1 ? say("reached 1 question") : say("reached {n} questions", { n });
}

/** The most winners named on the class screen; a longer tie says how many more there are. */
export const MOST_NAMES = 6;

/** The winners for the class screen. With names hidden it says how many students share the award, never who. */
export function winnersText(a: EscapeAward, hideNames: boolean, say: Say): string {
  if (hideNames) return a.names.length === 1 ? say("1 student") : say("{n} students", { n: a.names.length });
  const shown = a.names.slice(0, MOST_NAMES).join(", ");
  return a.names.length > MOST_NAMES ? say("{names} and {n} more", { names: shown, n: a.names.length - MOST_NAMES }) : shown;
}

/** One student's own part, on their own phone only. */
export interface Mine {
  reached: number;
  firstRight: number;
  pushes: number;
  beatsAnswered: number;
  beatsRight: number;
  awards: EscapeAwardKey[];
}

export function parseMine(raw: unknown): Mine | null {
  const m = obj(raw);
  return m && { reached: num(m.reached), firstRight: num(m.firstRight), pushes: num(m.pushes), beatsAnswered: num(m.beatsAnswered), beatsRight: num(m.beatsRight),
    awards: (Array.isArray(m.awards) ? m.awards : []).filter(isAward) };
}

/** An award as its winner reads it. Every sentence is as true of a shared award as of one alone. */
export function myAwardText(key: EscapeAwardKey, say: Say): string {
  return key === "KNEW_MOST" ? say("Knew the most: nobody got more right the first time than you.")
    : key === "PUSHED_HARDEST" ? say("Pushed the hardest: nobody landed more pushes than you.") : say("Kept going: nobody reached more questions than you.");
}

/** A student's own part in a few short sentences. Nothing is ever counted as zero: what did not happen is not said. */
export function myPartLines(m: Mine, say: Say): string[] {
  const lines: string[] = [];
  if (m.reached > 0) lines.push(m.reached === 1 ? say("You reached 1 question.") : say("You reached {n} questions.", { n: m.reached }));
  if (m.firstRight > 0) lines.push(say("You got {n} of them right the first time.", { n: m.firstRight }));
  if (m.pushes > 0) lines.push(m.pushes === 1 ? say("You landed 1 push.") : say("You landed {n} pushes.", { n: m.pushes }));
  if (m.beatsAnswered > 0) {
    lines.push(m.beatsRight > 0 ? say("At the oases you answered {n} and got {m} right.", { n: m.beatsAnswered, m: m.beatsRight })
      : say("At the oases you answered {n} with the class.", { n: m.beatsAnswered }));
  }
  return lines.length > 0 ? lines : [say("You were part of this journey.")];
}

// ---------------------------------------------------------------- the report (LIVE_GAME.ROUND_RESULT, GameReports.roundResult)

export interface EscapeReport {
  ending: Ending;
  beats: { shelter: number; attempt: number; index: number; answered: number; right: number; opened: boolean; topWrong: string | null; topWrongCount: number }[];
  /** Questions (from 0) that fewer than half of those who answered got right. */
  teach: number[];
  /** Each "+1 minute": how much of the clock had been used when it was pressed. */
  adds: number[];
  awards: { key: EscapeAwardKey; value: number; names: string[] }[];
  students: { name: string; pushes: number; beatsAnswered: number; beatsRight: number; awards: EscapeAwardKey[] }[];
}

/** The journey's part of an Own-pace round's report; null for a round without one, or one that ended before it began. {@code kept}: under which name the report keeps it, "globe" for a Globe Trek. */
export function parseEscapeReport(round: unknown, kept: "escape" | "globe" = "escape"): EscapeReport | null {
  const r = obj(round);
  const m = obj(r?.[kept]);
  const ending = parseEnding(m);
  if (!r || !m || !ending) return null;
  const students = rowsOf(r.students);
  const nameOf = new Map(students.map((s) => [String(s.id), String(s.name ?? "")]));
  return {
    ending,
    beats: rowsOf(m.beats).map((b) => ({ shelter: num(b.shelter), attempt: num(b.attempt, 1), index: num(b.index), answered: num(b.answered), right: num(b.right),
      opened: b.opened === true, topWrong: typeof b.topWrong === "string" && b.topWrong ? b.topWrong : null, topWrongCount: num(b.topWrongCount) })),
    teach: Array.isArray(m.teach) ? m.teach.filter((n): n is number => typeof n === "number") : [],
    adds: rowsOf(m.addList).map((a) => num(a.usedMs)),
    awards: rowsOf(m.awards).flatMap((a) => (isAward(a.key) ? [{ key: a.key, value: num(a.value),
      names: (Array.isArray(a.playerIds) ? a.playerIds : []).flatMap((id) => { const n = nameOf.get(String(id)); return n ? [n] : []; }) }] : [])),
    students: students.map((s) => ({ name: String(s.name ?? ""), pushes: num(s.pushes), beatsAnswered: num(s.beatsAnswered), beatsRight: num(s.beatsRight),
      awards: (Array.isArray(s.awards) ? s.awards : []).filter(isAward) })),
  };
}
