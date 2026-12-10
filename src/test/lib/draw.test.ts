import { describe, expect, it } from "vitest";
import { drawCount, drawProblem, drawText } from "../../lib/draw";

describe("rotating question sets", () => {
  it("checks the number the teacher types", () => {
    expect(drawProblem("", 10)).toBeNull();
    expect(drawProblem("4", 10)).toBeNull();
    expect(drawProblem("0", 10)).toContain("1 or more");
    expect(drawProblem("2.5", 10)).toContain("whole number");
    expect(drawProblem("11", 10)).toContain("10 or fewer");
  });
  it("sends null when everyone gets everything", () => {
    expect(drawCount("", 10)).toBeNull();
    expect(drawCount("10", 10)).toBeNull();
    expect(drawCount("4", 10)).toBe(4);
  });
  it("says what is set", () => {
    expect(drawText(null, 8)).toBe("Every student gets all 8 questions");
    expect(drawText(3, 8)).toBe("Each student gets 3 of 8 questions, drawn at random");
  });
});
