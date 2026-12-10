import { describe, expect, it } from "vitest";
import { check, LANTERNS, MAX_ROUNDS, resultText, sequence, sequenceText, START_LENGTH } from "../../lib/echo";

describe("lantern echo", () => {
  it("adds one light each round, always a real lantern", () => {
    expect(sequence(1)).toHaveLength(START_LENGTH);
    expect(sequence(4)).toHaveLength(START_LENGTH + 3);
    expect(sequence(1, () => 0.999999).every((i) => i === LANTERNS.length - 1)).toBe(true);
    expect(sequence(1, () => 0).every((i) => i === 0)).toBe(true);
  });
  it("checks the student's taps as they go", () => {
    const seq = [2, 0, 3];
    expect(check(seq, [])).toBe("more");
    expect(check(seq, [2, 0])).toBe("more");
    expect(check(seq, [2, 1])).toBe("wrong");
    expect(check(seq, [2, 0, 3])).toBe("done");
  });
  it("names every lantern with a shape as well as a name", () => {
    expect(new Set(LANTERNS.map((l) => l.shape)).size).toBe(LANTERNS.length);
    expect(sequenceText([0, 3])).toBe("Circle, Star");
  });
  it("says how it went", () => {
    expect(resultText(0)).toContain("Try again");
    expect(resultText(1)).toBe("You echoed 1 round.");
    expect(resultText(5)).toBe("You echoed 5 rounds.");
    expect(resultText(MAX_ROUNDS)).toContain("all");
  });
});
