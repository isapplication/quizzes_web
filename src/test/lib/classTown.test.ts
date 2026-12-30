import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { extraMarkup, mapMarkup, plotMarkup, streetMarkup } from "@/components/town/townScenes";
import { EXTRA_NAMES, growLine, howItWorks, nextToGrow, PLOTS, pretendPlayed, progressOf, seasonOf, STAGE_NAMES, stageAt, type Town, type TownExtra, townLine, townSeason, townStyle } from "@/lib/classTown";
import { sayIn } from "@/lib/say";
import { words as STUDENT } from "@/lib/words/fr";

const STAGE_FROM = [0, 3, 15, 40, 80];
const town = (grade: number | null, perStudent: Record<string, number> = {}): Town => ({
  grade, stageFrom: STAGE_FROM, placed: [], vote: null, settings: { shown: true, votes: true, place: true, seasons: true },
  buildings: PLOTS.map(({ area }) => ({ area, perStudent: perStudent[area] ?? 0, now: perStudent[area] ?? 0, stage: stageAt(perStudent[area] ?? 0, STAGE_FROM) })),
});
const building = (t: Town, area: string) => t.buildings.find((b) => b.area === area)!;

describe("IStopia, the class town", () => {
  it("shows a street to K to 2, a map to the middle grades and a calm map to 9 to 12", () => {
    expect([0, 2, 3, 8, 9, 12, null].map(townStyle)).toEqual(["little", "little", "middle", "middle", "senior", "senior", "middle"]);
  });

  it("says what a building needs next, with no numbers for the youngest", () => {
    const seven = town(7, { Science: 14.5, Math: 12, Arts: 90 });
    expect(growLine(building(seven, "Science"), seven)).toBe("1 more question for each student and it reaches “First rooms”.");
    expect(growLine(building(seven, "Math"), seven)).toBe("3 more questions for each student and it reaches “First rooms”.");
    expect(growLine(building(seven, "Arts"), seven)).toContain("Finished and shining");
    const one = town(1, { Science: 14.5 });
    expect(growLine(building(one, "Science"), one)).toBe("Play Science to give it more colour.");
    expect(townLine(seven)).toBe("1 of 11 buildings are built.");
    const allBuilt = town(1, Object.fromEntries(PLOTS.map((p) => [p.area, 40])));
    expect([town(1), one, allBuilt].map((t) => townLine(t))).toEqual(["Let's build our town!", "Our town is growing!", "Our whole town is built!"]);
  });

  it("measures the next stage from the count now, after students have joined", () => {
    const t = town(7);
    const math = { area: "Math", perStudent: 41, now: 25, stage: 3 };
    expect(growLine(math, t)).toBe("55 more questions for each student and it reaches “Shining”.");
    expect(progressOf(math, STAGE_FROM)).toBe(0);
    expect(building(pretendPlayed({ ...t, buildings: [math] }, "Math", 10), "Math")).toEqual({ area: "Math", perStudent: 41, now: 35, stage: 3 });
  });

  it("measures progress between one stage and the next", () => {
    const t = town(7, { Science: 27.5, Arts: 500 });
    expect(progressOf(building(t, "Science"), STAGE_FROM)).toBe(0.5);
    expect(progressOf(building(t, "Arts"), STAGE_FROM)).toBe(1);
    expect(progressOf(building(t, "Math"), STAGE_FROM)).toBe(0);
  });

  it("opens on the building closest to growing, not on a finished one", () => {
    expect(nextToGrow(town(7, { Science: 90, Math: 38, Arts: 41 })).area).toBe("Math");
    expect(nextToGrow(town(7)).area).toBe(PLOTS[0].area);
  });

  it("pretends without touching the real town, and never takes a stage away", () => {
    const real = town(7, { Math: 9 });
    const after = pretendPlayed(real, "Math", 10);
    expect(building(after, "Math")).toEqual({ area: "Math", perStudent: 19, now: 19, stage: 2 });
    expect(building(real, "Math")).toEqual({ area: "Math", perStudent: 9, now: 9, stage: 1 });
  });

  it("follows the calendar", () => {
    expect([0, 2, 5, 8, 11].map((month) => seasonOf(new Date(2026, month, 15)))).toEqual(["winter", "spring", "summer", "autumn", "winter"]);
    const still = { ...town(5), settings: { ...town(5).settings, seasons: false } };
    expect([townSeason(town(5), new Date(2026, 0, 15)), townSeason(still, new Date(2026, 0, 15))]).toEqual(["winter", "summer"]);
  });

  it("draws every building at every stage, on the map and in the street", () => {
    for (const { drawing } of PLOTS) {
      const pictures = STAGE_NAMES.map((_, stage) => plotMarkup(drawing, stage));
      expect(new Set(pictures).size, drawing).toBe(5);
      for (const picture of pictures) expect(picture, drawing).not.toMatch(/NaN|undefined/);
    }
    const t = town(4, { Science: 90, Math: 20 });
    for (const picture of [mapMarkup(t, { chosen: "Math", grew: "Math" }), streetMarkup(t, "a")]) {
      expect(picture).not.toMatch(/NaN|undefined/);
      expect(picture.match(/data-area=/g)).toHaveLength(11);
    }
  });

  it("draws everything a class can vote for, and puts five winners in the square", () => {
    const extras = Object.keys(EXTRA_NAMES) as TownExtra[];
    expect(new Set(extras.map(extraMarkup)).size).toBe(15);
    for (const extra of extras) expect(extraMarkup(extra), extra).not.toMatch(/NaN|undefined/);
    const placed: TownExtra[] = ["BANDSTAND", "BIRD_HOUSE", "SWINGS", "BOOK_SWAP_BOX", "SUNDIAL"];
    const sizes = [0, 1, 2, 3, 4, 5].map((n) => mapMarkup({ ...town(5), placed: placed.slice(0, n) }));
    expect(new Set(sizes).size).toBe(6);
  });

  it("has its own words for the playground slide and the library building", () => {
    const fr = sayIn("fr");
    expect([fr("Playground slide"), fr("Slide")]).toEqual(["Toboggan", "Diapositive"]);
    expect(PLOTS.find((p) => p.area === "ELA")!.name).toBe("Town library");
  });

  it("tells only the classes that vote about the vote", () => {
    expect([1, 5, 11, null].map((grade) => howItWorks(town(grade)).some((line) => line.includes("votes")))).toEqual([false, true, false, true]);
  });

  it("uses theme colours only", () => {
    for (const file of ["components/town/townShapes.ts", "components/town/townBuildings.ts", "components/town/townExtras.ts", "components/town/streetFronts.ts", "components/town/townScenes.ts", "theme/class-town.css"]) {
      expect(readFileSync("src/" + file, "utf8").match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/gi), file).toBeNull();
    }
  });

  it("speaks to a student in the language they chose", () => {
    const fr = sayIn("fr");
    for (const t of [town(1), town(4), town(11)]) {
      for (const line of [...howItWorks(t), ...PLOTS.flatMap((p) => [p.name, p.area]), ...STAGE_NAMES, ...Object.values(EXTRA_NAMES)]) expect(Object.hasOwn(STUDENT, line), line).toBe(true);
      expect(townLine(t, fr)).not.toBe(townLine(t));
      expect(growLine(t.buildings[0], t, fr)).not.toBe(growLine(t.buildings[0], t));
    }
  });
});
