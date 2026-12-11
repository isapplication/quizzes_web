import { describe, expect, it } from "vitest";
import { League, ordinal, pastSeasons, periodText, placeLine, streakLine } from "../../lib/league";

const row = { rank: 2, code: "8B", name: "8B", students: 20, score: 4.5 };
const l = (over: Partial<League> = {}): League => ({ grade: 8, days: 7, minStudents: 5, minClasses: 3, standings: [], mine: row, note: null, ...over });

describe("class league", () => {
  it("writes ordinals", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd"]);
  });
  it("says where a class stands", () => {
    expect(placeLine(l())).toBe("Your class is 2nd among grade 8 classes, with 4.5 questions answered per student in the last 7 days.");
    expect(placeLine(l(), 5)).toContain("2nd of 5");
  });
  it("speaks of calendar-month seasons (P17)", () => {
    expect(periodText(l({ season: "2026-12", current: true }))).toBe("so far this month");
    expect(periodText(l({ season: "2026-11", current: false }))).toMatch(/^in .*2026$/);
    expect(placeLine(l({ season: "2026-12", current: true }))).toContain("per student so far this month.");
    const s = pastSeasons(new Date(Date.UTC(2026, 0, 15)));
    expect(s).toHaveLength(13);
    expect(s[0]).toBe("2026-01");
    expect(s[1]).toBe("2025-12");
    expect(s[12]).toBe("2025-01");
  });
  it("shows the reason when there is no place", () => {
    expect(placeLine(l({ mine: null, note: "A league needs at least 3 classes." }))).toBe("A league needs at least 3 classes.");
    expect(placeLine(l({ mine: null, note: null }))).toContain("not in a league");
  });
  it("says nothing of a streak under 2 seasons, New gaps run N7", () => {
    expect(streakLine(l({ winStreak: undefined }))).toBe("");
    expect(streakLine(l({ winStreak: 1 }))).toBe("");
  });
  it("names the streak from 2 seasons on", () => {
    expect(streakLine(l({ winStreak: 2 }))).toBe("🔥 First place 2 seasons running.");
    expect(streakLine(l({ winStreak: 5 }))).toBe("🔥 First place 5 seasons running.");
  });
});
