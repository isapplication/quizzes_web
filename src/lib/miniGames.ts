import { english, type Say } from "./say";

/**
 * Part run P5: two more "While you wait" games for a student who has finished early, beside Lantern echo (gap 36). Both are
 * Quiz's own designs, keep nothing on the server and send nothing anywhere. Pure rules, so they are tested; the
 * random source is passed in.
 */

/** The games a student can pick, in the order shown. */
export const MINI_GAMES = [
  { key: "lanterns", name: "Lantern echo", line: "Remember the order the lanterns light up." },
  { key: "garden", name: "Garden pairs", line: "Pick two flowers whose numbers make the target." },
  { key: "stones", name: "Stepping stones", line: "Find the missing stone in the pattern." },
] as const;
export type MiniGameKey = (typeof MINI_GAMES)[number]["key"];

type Rng = () => number;

function pick(rng: Rng, from: number, to: number): number {
  return from + Math.min(to - from, Math.floor(rng() * (to - from + 1)));
}

function shuffled<T>(items: T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// ---------------------------------------------------------------- Garden pairs

/** The target of each round; past the last, the student has cleared the garden. */
export const GARDEN_TARGETS = [10, 12, 15, 18, 20] as const;
/** Each round has this many pairs (twice as many flowers). */
export const GARDEN_PAIRS = 4;

export interface Flower { id: number; value: number }

/** A round's flowers: {@link GARDEN_PAIRS} pairs that each add up to the target, shuffled. Every flower is 1 or more. */
export function gardenRound(target: number, rng: Rng = Math.random): Flower[] {
  const values: number[] = [];
  for (let i = 0; i < GARDEN_PAIRS; i++) {
    const a = pick(rng, 1, target - 1);
    values.push(a, target - a);
  }
  return shuffled(values, rng).map((value, id) => ({ id, value }));
}

/** Whether two flowers make the target. */
export function makesTarget(a: number, b: number, target: number): boolean {
  return a + b === target;
}

/** What the student is told after picking two. */
export function pairText(a: number, b: number, target: number, say: Say = english): string {
  return makesTarget(a, b, target) ? say("{a} + {b} = {target}. A pair!", { a, b, target })
    : say("{a} + {b} = {sum}, not {target}. Try another two.", { a, b, sum: a + b, target });
}

// ---------------------------------------------------------------- Stepping stones

/** A round has this many stones; one of them is hidden. */
export const STONES = 5;
/** Past this many rounds the student has crossed the river. */
export const STONE_ROUNDS = 8;

export interface StoneRound { stones: (number | null)[]; answer: number; options: number[] }

/**
 * A round (1 is the first): stones that go up by the same step, one hidden (never the first), and three choices. The step
 * grows with the round; from round 5 some rows go down instead.
 */
export function stoneRound(round: number, rng: Rng = Math.random): StoneRound {
  const step = pick(rng, 2, 2 + Math.min(8, Math.max(1, round)));
  const down = round >= 5 && rng() < 0.5;
  const start = down ? pick(rng, step * STONES, step * STONES + 30) : pick(rng, 1, 30);
  const row = Array.from({ length: STONES }, (_, i) => start + (down ? -1 : 1) * step * i);
  const hidden = pick(rng, 1, STONES - 1);
  const answer = row[hidden];
  const options = shuffled([answer, answer + 1, answer - 1], rng);
  return { stones: row.map((v, i) => (i === hidden ? null : v)), answer, options };
}

/** The row read out, the hidden stone as "what?". */
export function stonesText(stones: (number | null)[], say: Say = english): string {
  return stones.map((s) => (s === null ? say("what?") : String(s))).join(", ");
}

/** The end of a game, for any of the two. */
export function finishText(done: number, of: number, won: "You crossed the river!" | "You cleared the whole garden!", say: Say = english): string {
  if (done >= of) return say(won);
  if (done === 0) return say("Not this time. Have another go.");
  return say("{n} of {total} rounds. Well done.", { n: done, total: of });
}
