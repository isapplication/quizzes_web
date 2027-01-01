import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hasPoints, type House, HOUSE_COLORS, HOUSE_SIGNS, type HouseColor, type HouseStandings, MOST_HOUSES, myHouseLine, withLook, withNewHouse } from "../../lib/houses";
import { sayIn } from "../../lib/say";

const falcon: House = { id: 1, name: "Falcon", color: "RED", sign: "STAR" };
const hawk: House = { id: 2, name: "Hawk", color: "BLUE", sign: "MOON" };
const standings = (rows: [number, number | null, number | null][], mine: number | null = 1): HouseStandings => ({
  on: true, yearStart: "2026-08-15", minStudents: 5, mostAnswersAMonth: 100, houses: [falcon, hawk], mine,
  year: { month: null, rows: rows.map(([houseId, rank, score]) => ({ houseId, rank, students: 6, score })) }, months: [],
});
const line = (s: HouseStandings, locale: "en" | "fr" = "en") => myHouseLine(s, s.year!, sayIn(locale));

/** WCAG contrast of black words on a colour. */
function contrastWithBlack(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05) / 0.05;
}

describe("the houses an admin sets up", () => {
  it("gives every new house a colour and a shape of its own, up to the most a school may have", () => {
    let houses: House[] = [];
    for (let i = 0; i < MOST_HOUSES; i++) houses = withNewHouse(houses);
    expect(new Set(houses.map((h) => h.color)).size).toBe(MOST_HOUSES);
    expect(new Set(houses.map((h) => h.sign)).size).toBe(MOST_HOUSES);
  });

  it("swaps a colour or a shape another house has, so no two are ever the same", () => {
    expect(withLook([falcon, hawk], 0, { color: "BLUE" })).toEqual([{ ...falcon, color: "BLUE" }, { ...hawk, color: "RED" }]);
    expect(withLook([falcon, hawk], 1, { sign: "STAR" })).toEqual([{ ...falcon, sign: "MOON" }, { ...hawk, sign: "STAR" }]);
    expect(withLook([falcon, hawk], 0, { color: "TEAL" })).toEqual([{ ...falcon, color: "TEAL" }, hawk]);
  });

  it("has a background for every colour that black words stand out on", () => {
    const css = readFileSync("src/theme/houses.css", "utf8");
    for (const color of Object.keys(HOUSE_COLORS) as HouseColor[]) {
      const background = new RegExp(`data-color="${color}"\\] \\{ --house: (#[0-9a-f]{6});`).exec(css)?.[1];
      expect(background, color).toBeDefined();
      expect(contrastWithBlack(background!), color).toBeGreaterThan(7);
    }
  });

  it("names every colour and shape in the reader's language", () => {
    for (const label of [...Object.values(HOUSE_COLORS), ...Object.values(HOUSE_SIGNS)]) expect(sayIn("zh")(label), label).not.toBe(label);
  });
});

describe("what a student reads about their house", () => {
  it("says its place and score", () => {
    expect(line(standings([[2, 1, 9.5], [1, 2, 7.2]]))).toBe("Your house is 2nd of 2, with 7.2 questions per student.");
    expect(line(standings([[2, 1, 9.5], [1, 2, 7.2]]), "fr")).toBe("Place de ta maison : 2 sur 2, avec 7.2 questions par élève.");
  });

  it("gives nobody first place before anyone answered", () => {
    const empty = standings([[1, 1, 0], [2, 1, 0]]);
    expect(hasPoints(empty.year!)).toBe(false);
    expect(line(empty)).toBe("No house has points yet. Your next answers can be the first.");
  });

  it("says when the house is too small, and nothing to someone without one", () => {
    expect(line(standings([[2, 1, 9.5], [1, null, null]]))).toBe("Your house needs 5 students to take part.");
    expect(line(standings([[2, 1, 9.5]], null))).toBe("");
  });
});

describe("what the API says about houses", () => {
  it.each(["A school has 2 to 8 houses.", "Give every house a name of 1 to 30 characters.",
    "Falcon, Hawk would be removed, and 12 students would have no house. Remove anyway?",
    "Falcon would be removed, and 1 student would have no house. Remove anyway?",
    "Name at least 2 houses and choose the day the house year starts, then switch houses on.",
    "There is no house called \"Eagle\". Your school's houses are Falcon, Hawk."])("is said in the reader's language: %s", (message) => {
    for (const code of ["fr", "zh", "pt", "es", "ar"] as const) {
      const said = sayIn(code).known(message);
      expect(said, code).not.toBe(message);
      expect(said, code).not.toMatch(/house|\{/);
      if (message.includes("Falcon")) expect(said, code).toContain("Falcon");
    }
  });
});
