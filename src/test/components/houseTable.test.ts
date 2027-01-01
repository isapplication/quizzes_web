import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HouseTable } from "../../components/houses/HouseStandings";
import type { HouseStandings } from "../../lib/houses";

const standings: HouseStandings = {
  on: true, yearStart: "2026-08-15", minStudents: 5, mostAnswersAMonth: 100, mine: 2,
  houses: [{ id: 1, name: "Falcon", color: "RED", sign: "STAR" }, { id: 2, name: "Hawk", color: "BLUE", sign: "MOON" }, { id: 3, name: "Otter", color: "GREEN", sign: "LEAF" }],
  year: { month: null, rows: [{ houseId: 1, rank: 1, students: 6, score: 15 }, { houseId: 2, rank: 2, students: 12, score: 8.3 }, { houseId: 3, rank: null, students: 4, score: null }] },
  months: [{ month: "2026-12", rows: [] }],
};
const html = (change: Partial<HouseStandings>, forStudent = true) =>
  renderToStaticMarkup(createElement(HouseTable, { standings: { ...standings, ...change }, forStudent }));

describe("the houses' standings", () => {
  it("shows each house with its name and its shape, the reader's own marked in words, and says the rule", () => {
    const page = html({});
    expect(page.match(/class="house-badge"/g)).toHaveLength(3);
    expect(page.match(/<svg[^>]*aria-hidden="true"/g)!.length).toBeGreaterThanOrEqual(3);
    expect(page).toMatch(/aria-current="true".*Hawk.*Your house/);
    expect(page).toContain("Your house is 2nd of 2, with 8.3 questions per student.");
    expect(page).toContain("At most 100 questions a month count for each student");
    expect(page).toContain("A house takes part once it has 5 students.");
    expect(page).toContain("December 2026");
  });

  it("has a friendly sentence for a student without a house, and none for staff", () => {
    expect(html({ mine: null })).toContain("You are not in a house yet.");
    expect(html({ mine: null }, false)).not.toContain("You are not in a house yet.");
  });

  it("shows only the first day before the house year starts, and no standings while houses are off", () => {
    const before = html({ year: null, months: [] });
    expect(before).toContain("The house year starts on");
    expect(before).not.toContain("<table");
    expect(html({ on: false, houses: [], year: null })).toContain("Your school has no house standings at the moment.");
  });
});
