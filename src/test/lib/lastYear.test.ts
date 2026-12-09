import { describe, expect, it } from "vitest";
import { lastYearText, onlyLastYear, previousRange } from "../../lib/lastYear";

const line = (standard: string, level: "MASTERED" | "DEVELOPING" | "NEEDS_HELP" | "NOT_ENOUGH_DATA", percent = 70) =>
  ({ standard, level, percent, answered: 12, weekly: [], due: false });

describe("last year's level (Part run P12)", () => {
  it("asks for the period of the same length just before", () => {
    expect(previousRange("2025-12-12", "2026-12-11")).toEqual({ from: "2024-12-12", to: "2025-12-11" });
    expect(previousRange("2026-12-01", "2026-12-10")).toEqual({ from: "2026-11-21", to: "2026-11-30" });
    expect(previousRange("nope", "2026-12-10")).toBeNull();
    expect(previousRange("2026-12-10", "2026-12-01")).toBeNull();
  });

  it("says last year's level, and which skills were only last year", () => {
    expect(lastYearText(line("A", "MASTERED", 91))).toBe("Mastered, 91%");
    expect(lastYearText(line("A", "NOT_ENOUGH_DATA"))).toBe("Not enough data");
    expect(lastYearText(undefined)).toBe("Not answered");
    expect(onlyLastYear([line("B", "DEVELOPING")], [line("C", "MASTERED"), line("B", "MASTERED"), line("A", "NEEDS_HELP")])
      .map((s) => s.standard)).toEqual(["A", "C"]);
  });
});
