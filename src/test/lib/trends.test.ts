import { describe, expect, it } from "vitest";
import { activeWeeksText, levelRule, niceMax, shareOf, sparkValues, weekLabel } from "../../lib/trends";

describe("report helpers for the weekly charts", () => {
  it("never divides by zero when a school has no teachers yet", () => {
    expect(shareOf(0, 0)).toBe(0);
    expect(shareOf(3, 0)).toBe(0);
    expect(shareOf(3, 4)).toBe(75);
    expect(shareOf(1, 3)).toBe(33);
  });

  it("picks a clean top for a count axis", () => {
    expect(niceMax(0)).toBe(1);
    expect(niceMax(1)).toBe(1);
    expect(niceMax(3)).toBe(5);
    expect(niceMax(7)).toBe(10);
    expect(niceMax(11)).toBe(20);
    expect(niceMax(120)).toBe(200);
  });

  it("keeps quiet weeks out of a small trend line", () => {
    expect(sparkValues([{ percent: 50 }, { percent: null }, { percent: 0 }, { percent: 80 }])).toEqual([50, 0, 80]);
    expect(sparkValues([])).toEqual([]);
  });

  it("writes a week as a plain day so a time zone never moves it", () => {
    expect(weekLabel("2026-12-07")).toContain("7");
    expect(weekLabel("2026-12-07")).not.toContain("6");
  });

  it("explains the levels with the numbers the API sent", () => {
    const text = levelRule({ minAnswers: 5, masteredAt: 80, needsHelpBelow: 50 });
    expect(text).toContain("80%");
    expect(text).toContain("under 50%");
    expect(text).toContain("at least 5 answers");
  });

  it("says how many weeks a teacher was active", () => {
    expect(activeWeeksText(3, 4)).toBe("3 of 4 weeks");
    expect(activeWeeksText(1, 1)).toBe("1 of 1 week");
  });
});
