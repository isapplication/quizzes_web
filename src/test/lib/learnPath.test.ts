import { describe, expect, it } from "vitest";
import { learnPath, nextStep, stepText } from "../../lib/learnPath";
import type { Level, StandardLine } from "../../lib/trends";

const line = (standard: string, level: Level, percent: number, answered = 10): StandardLine =>
  ({ standard, level, percent, answered, weekly: [] });

describe("learn path", () => {
  it("puts the weakest first, then building, then new, then mastered", () => {
    const path = learnPath([
      line("M.4", "MASTERED", 95), line("M.3", "NOT_ENOUGH_DATA", 100, 2), line("M.2", "DEVELOPING", 60),
      line("M.1", "NEEDS_HELP", 40), line("M.5", "NEEDS_HELP", 20),
    ]);
    expect(path.map((s) => s.standard)).toEqual(["M.5", "M.1", "M.2", "M.3", "M.4"]);
  });

  it("starts the next step at the first skill that is not mastered", () => {
    expect(nextStep(learnPath([line("A", "MASTERED", 90), line("B", "DEVELOPING", 65)]))?.standard).toBe("B");
    expect(nextStep(learnPath([line("A", "MASTERED", 90)]))).toBeNull();
    expect(nextStep([])).toBeNull();
  });

  it("says in words what each step needs", () => {
    expect(stepText({ standard: "A", kind: "FIX", percent: 30, answered: 9 })).toContain("Start here");
    expect(stepText({ standard: "A", kind: "TRY", percent: 0, answered: 1 })).toContain("1 answer ");
    expect(stepText({ standard: "A", kind: "KEEP", percent: 92, answered: 9 })).toContain("Mastered");
  });
});
