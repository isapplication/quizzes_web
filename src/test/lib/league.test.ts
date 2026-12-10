import { describe, expect, it } from "vitest";
import { League, ordinal, placeLine } from "../../lib/league";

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
  it("shows the reason when there is no place", () => {
    expect(placeLine(l({ mine: null, note: "A league needs at least 3 classes." }))).toBe("A league needs at least 3 classes.");
    expect(placeLine(l({ mine: null, note: null }))).toContain("not in a league");
  });
});
