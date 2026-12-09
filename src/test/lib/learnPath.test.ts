import { describe, expect, it } from "vitest";
import { climbText, learnPath, nextStep, rightInARowToGoal, stepText, practiseNow } from "../../lib/learnPath";
import type { Level, StandardLine } from "../../lib/trends";

const line = (standard: string, level: Level, percent: number, answered = 10): StandardLine =>
  ({ standard, level, percent, answered, weekly: [], due: false });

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

describe("mastery climb (gap 49)", () => {
  it("works out the right answers in a row that reach the accuracy goal", () => {
    expect(rightInARowToGoal(10, 60, 80)).toBe(10);  // 6/10 -> 16/20
    expect(rightInARowToGoal(10, 70, 80)).toBe(5);   // 7/10 -> 12/15
    expect(rightInARowToGoal(10, 80, 80)).toBe(0);
    expect(rightInARowToGoal(10, 95, 80)).toBe(0);
  });
  it("gives nothing when it cannot be worked out", () => {
    expect(rightInARowToGoal(0, 0, 80)).toBeNull();
    expect(rightInARowToGoal(10, 50, 100)).toBeNull();
    expect(climbText(0, 0, 80)).toBe("");
  });
  it("says it in words", () => {
    expect(climbText(10, 70, 80)).toBe("5 right answers in a row reaches 80%.");
    expect(climbText(4, 50, 80)).toBe("6 right answers in a row reaches 80%.");
    expect(climbText(10, 90, 80)).toBe("At the 80% goal. Keep it fresh.");
  });

  it("starts practice on the next skill, and on none when all are mastered (Part run P4)", () => {
    const path = [
      { standard: "3.NF.A.1", kind: "FIX" as const, percent: 30, answered: 10 },
      { standard: "3.OA.A.1", kind: "KEEP" as const, percent: 95, answered: 20 },
    ];
    expect(practiseNow(path)).toEqual({ standard: "3.NF.A.1" });
    expect(practiseNow([path[1]])).toBeNull();
    expect(practiseNow([])).toBeNull();
  });
});
