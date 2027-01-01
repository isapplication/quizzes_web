/*
 * Globe Trek on the Own-pace card: what the teacher chooses and what the host request carries. The places themselves are
 * in lib/globeTrek.ts, which only the class screen and the phones of a Globe Trek fetch.
 */
import { DECK_SHARE, GLOBE_PAYOFF, keptBack, questionsNeeded, RIGHT_SHARE, SECONDS_PER_ANSWER } from "./classEscape";
import type { Say } from "./say";

// ---------------------------------------------------------------- numbers the game server owns (pinned in sharedConstants.test.ts)

/** Globe.Route: each route and its number of stops. */
export const TREK_STOPS = { OCEAN: 5, RIVERS: 6, SILK_ROAD: 5 } as const;
export type TrekCode = keyof typeof TREK_STOPS;
/** Globe.LENGTHS: the round lengths a trek may have, in minutes. */
export const GLOBE_MINUTES = [5, 10] as const;
/** Globe.ROUTE_SHARE and Globe.MAX_ROUTE: the guesses behind the number of steps. */
export const TREK_SHARE = 0.6;
export const MAX_STEPS = 1_200;

export interface GlobeSetupValue {
  on: boolean;
  route: TrekCode;
  /** About how many students will play: for the estimate only. */
  students: number;
}

export const NEW_GLOBE: GlobeSetupValue = { on: false, route: "OCEAN", students: 25 };

/** The round length once a Globe Trek is on. */
export function globeMinutes(minutes: number): number {
  return (GLOBE_MINUTES as readonly number[]).includes(minutes) ? minutes : GLOBE_MINUTES[0];
}

/** Globe.questionsNeeded: one for every stop, and four for the students' own decks. */
export const trekQuestions = (route: TrekCode) => questionsNeeded(TREK_STOPS[route]);
/** The fewest questions any route takes: those of the first route, which is one of the shortest. */
export const FEWEST_TREK_QUESTIONS = trekQuestions("OCEAN");

/** Globe.steps: how many right answers the whole route takes. */
export function trekSteps(students: number, clockSeconds: number, deck: number, stops: number): number {
  const n = Math.max(1, students);
  const byTime = Math.min(MAX_STEPS, Math.round(((n * clockSeconds) / SECONDS_PER_ANSWER) * RIGHT_SHARE * TREK_SHARE));
  return Math.max(stops, Math.min(byTime, Math.floor(n * deck * DECK_SHARE)));
}

/** Why this setup cannot be hosted yet; {@code code} is the server's refusal it prevents (GlobeTrekChecks). */
export function globeProblem(s: GlobeSetupValue, questions: number, minutes: number, say: Say): { code: string; message: string } | null {
  if (!s.on) return null;
  if (!(GLOBE_MINUTES as readonly number[]).includes(minutes)) {
    return { code: "invalid_globe_length", message: say("A Globe Trek lasts 5 or 10 minutes. Choose one of them.") };
  }
  if (questions >= trekQuestions(s.route)) return null;
  return {
    code: "too_few_globe_questions",
    message: say("This route has {n} stops and needs {m} questions with a right answer: one for each stop and 4 for students' own pace. This quiz has {count}.",
      { n: TREK_STOPS[s.route], m: trekQuestions(s.route), count: questions }) + " "
      + (questions >= FEWEST_TREK_QUESTIONS ? say("Choose a shorter route, or add questions.") : say("Add more questions, or play a plain Own-pace round.")),
  };
}

/** What a Globe Trek adds to the host request (LiveController.HostRequest); nothing without one. */
export function globeRequest(s: GlobeSetupValue, ownPace: boolean): { payoff?: string; picture?: null; globeRoute?: TrekCode } {
  return ownPace && s.on ? { payoff: GLOBE_PAYOFF, picture: null, globeRoute: s.route } : {};
}

/** The line under the choices: where the questions go, and how long the route is for a class of this size. */
export function estimateTrek(s: GlobeSetupValue, minutes: number, questions: number, say: Say): string {
  const stops = TREK_STOPS[s.route];
  const own = questions - keptBack(questions, stops);
  return say("Your quiz: {n} questions that count. {m} are kept for the stops, {count} are for the students' own pace.", { n: questions, m: questions - own, count: own }) + " "
    + say("For {n} students in {m} minutes the route takes about {count} right answers, and most classes see the last stop.",
      { n: s.students, m: minutes, count: trekSteps(s.students, minutes * 60, own, stops) });
}
