import { english, type Say } from "./say";

/**
 * Gap 36: "Lantern echo", a small memory game for a student who has finished early. Four lanterns, each with its own shape and
 * name (colour is never the only cue). The lanterns light up in an order; the student repeats it. Each round adds one. It is
 * Quiz's own design, keeps no score on the server and sends nothing anywhere. Pure rules, so they are tested.
 */
export const LANTERNS = [
  { id: 0, name: "Circle", shape: "●" },
  { id: 1, name: "Square", shape: "■" },
  { id: 2, name: "Triangle", shape: "▲" },
  { id: 3, name: "Star", shape: "★" },
] as const;

/** The first round has this many lights. */
export const START_LENGTH = 3;
/** Past this many rounds the student has won the game. */
export const MAX_ROUNDS = 12;

/** A sequence for a round (1 is the first): {@code START_LENGTH + round - 1} lanterns, from a random source in [0, 1). */
export function sequence(round: number, rng: () => number = Math.random): number[] {
  const n = START_LENGTH + Math.max(1, round) - 1;
  return Array.from({ length: n }, () => Math.min(LANTERNS.length - 1, Math.floor(rng() * LANTERNS.length)));
}

export type Check = "wrong" | "more" | "done";

/** The student's taps so far against the sequence: wrong at the first slip, done when every light is repeated, else more. */
export function check(seq: number[], taps: number[]): Check {
  for (let i = 0; i < taps.length; i++) {
    if (taps[i] !== seq[i]) return "wrong";
  }
  return taps.length === seq.length ? "done" : "more";
}

/** The sequence in words, for a screen reader or a student who has turned animation off. */
export function sequenceText(seq: number[], say: Say = english): string {
  return seq.map((i) => say.known(LANTERNS[i].name)).join(", ");
}

export function resultText(roundsDone: number, say: Say = english): string {
  if (roundsDone >= MAX_ROUNDS) return say("You echoed all {n} rounds!", { n: MAX_ROUNDS });
  if (roundsDone === 0) return say("Not this time. Try again?");
  return say(roundsDone === 1 ? "You echoed {n} round." : "You echoed {n} rounds.", { n: roundsDone });
}
