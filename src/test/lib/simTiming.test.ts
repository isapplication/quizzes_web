import { describe, expect, it } from "vitest";
import { simAnswerDelay } from "../../lib/simTiming";

/** The game server's limit at its largest: max(400 ms, a quarter of a reading time capped at half the limit). */
const serverLimit = (windowMs: number) => Math.max(400, windowMs / 2 / 4);

describe("simAnswerDelay", () => {
  for (const seconds of [5, 10, 20, 30, 60, 120]) {
    const windowMs = seconds * 1000;
    it(`a ${seconds} s question: never too fast, always in time`, () => {
      for (const random of [0, 0.25, 0.5, 0.999]) {
        const delay = simAnswerDelay(windowMs, random);
        expect(delay).toBeGreaterThan(serverLimit(windowMs) + 500);
        expect(delay).toBeLessThanOrEqual(windowMs * 0.8);
      }
    });
  }

  it("spreads the students' taps out", () => {
    expect(simAnswerDelay(20000, 0.9)).toBeGreaterThan(simAnswerDelay(20000, 0) + 3000);
  });
});
