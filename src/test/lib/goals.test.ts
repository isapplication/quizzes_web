import { describe, expect, it } from "vitest";
import { cleanStandard, Goal, goalFill, goalText } from "../../lib/goals";

const g = (percent: number | null, target = 80): Goal => ({ standard: "A.1", target, percent, answered: percent === null ? 0 : 10, reached: percent !== null && percent >= target });

describe("learning goals", () => {
  it("says where a goal stands", () => {
    expect(goalText(g(null))).toContain("No answers yet");
    expect(goalText(g(65))).toContain("15 points to go");
    expect(goalText(g(85))).toContain("Reached");
  });
  it("fills the bar up to the goal, never past it", () => {
    expect(goalFill(g(null))).toBe(0);
    expect(goalFill(g(40))).toBe(50);
    expect(goalFill(g(100, 80))).toBe(100);
  });
  it("tidies a typed standard", () => {
    expect(cleanStandard(" 3.nf. a.1 ")).toBe("3.NF.A.1");
    expect(cleanStandard("   ")).toBe("");
  });
});
