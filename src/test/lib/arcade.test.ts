import { describe, expect, it } from "vitest";
import {
  type ArcadeItem, type ArcadeWorld, allowedGames, BREAK_CHOICES, breakTimeText, builtText, gameCardText, itemCardText,
  itemStatus, plantedItem, reportText, showBreak, waterLabel, ARCADE_GAMES, wordsOf,
} from "../../lib/arcade";

const item = (over: Partial<ArcadeItem> = {}): ArcadeItem =>
  ({ code: "PALM", name: "Palm tree", cost: 20, bonus: 1, built: false, need: 0, ...over });

const world = (over: Partial<ArcadeWorld> = {}): ArcadeWorld => ({
  game: "OASIS", grade: 6, auto: false, water: 35, bonus: 1, built: 1, total: 8, breakOpen: true, breakSeconds: 18,
  breakEvery: 3,
  items: [item({ built: true }), item({ code: "POOL", name: "Spring pool", cost: 30, bonus: 1 }),
    item({ code: "WELL", name: "Stone well", cost: 50, bonus: 3, need: 15 })],
  ...over,
});

describe("Arcade words (arcade-plan.md section 3)", () => {
  it("says a card's name, cost and bonus", () => {
    expect(itemCardText(item())).toBe("Palm tree · 20 water · +1 per right answer");
  });

  it("says what a card can do now in words, never by colour alone", () => {
    expect(itemStatus(item())).toEqual({ can: true, text: "Build" });
    expect(itemStatus(item({ need: 15 }))).toEqual({ can: false, text: "Need 15 more water" });
    expect(itemStatus(item({ built: true }))).toEqual({ can: false, text: "Built" });
  });

  it("counts the oasis for the student and the teacher", () => {
    expect(builtText({ built: 6, total: 8, auto: false })).toBe("You built 6 of 8");
    expect(builtText({ built: 3, total: 8, auto: true })).toBe("Your oasis grew 3 of 8");
    expect(reportText(6)).toBe("Oasis: 6 of 8 built");
    expect(reportText(null)).toBe("Oasis: 0 of 8 built");
  });

  it("names the water and the time left for screen readers", () => {
    expect(waterLabel(140)).toBe("140 water");
    expect(breakTimeText(18)).toBe("18 seconds left to build");
    expect(breakTimeText(1)).toBe("1 second left to build");
  });

  it("offers breaks every 3, 5 or 10 questions, and says so on the teacher's card", () => {
    expect([...BREAK_CHOICES]).toEqual([3, 5, 10]);
    expect(gameCardText(3)).toBe("Students grow an oasis with right answers; build breaks every 3 questions.");
  });

  it("shows a break only while the server holds it open and its time is not up; never on K–2", () => {
    expect(showBreak(world())).toBe(true);
    expect(showBreak(world({ breakOpen: false }))).toBe(false);
    expect(showBreak(world({ breakSeconds: 0 }))).toBe(false);
    expect(showBreak(world({ auto: true }))).toBe(false);
    expect(showBreak(null)).toBe(false);
  });

  it("finds what a K–2 answer planted by its name", () => {
    expect(plantedItem(world(), "Spring pool")?.code).toBe("POOL");
    expect(plantedItem(world(), null)).toBeNull();
  });
  it("speaks of pearls and a pearl boat in Pearl Dive (P26)", () => {
    expect(itemCardText(item(), "PEARL_DIVE")).toBe("Palm tree · 20 pearls · +1 per right answer");
    expect(itemStatus(item({ need: 15 }), "PEARL_DIVE").text).toBe("Need 15 more pearls");
    expect(waterLabel(40, "PEARL_DIVE")).toBe("40 pearls");
    expect(builtText({ built: 3, total: 8, auto: true, game: "PEARL_DIVE" })).toBe("Your pearl boat grew 3 of 8");
    expect(reportText(2, 8, "PEARL_DIVE")).toBe("Pearl dive: 2 of 8 built");
    expect(gameCardText(5, "PEARL_DIVE")).toContain("dive for pearls");
    expect([...ARCADE_GAMES]).toEqual(["OASIS", "PEARL_DIVE", "CARAVAN"]);
    expect(wordsOf(undefined).title).toBe("Oasis");
  });
  it("speaks of supplies and a caravan in Caravan (P26)", () => {
    expect(itemCardText(item(), "CARAVAN")).toBe("Palm tree · 20 supplies · +1 per right answer");
    expect(itemStatus(item({ need: 15 }), "CARAVAN").text).toBe("Need 15 more supplies");
    expect(waterLabel(40, "CARAVAN")).toBe("40 supplies");
    expect(builtText({ built: 3, total: 8, auto: true, game: "CARAVAN" })).toBe("Your caravan grew 3 of 8");
    expect(reportText(2, 8, "CARAVAN")).toBe("Caravan: 2 of 8 built");
    expect(gameCardText(5, "CARAVAN")).toContain("cross the desert");
  });
});

describe("Part run P44: a school's allowed games", () => {
  it("offers both games by default and keeps ARCADE_GAMES order", () => {
    expect(allowedGames(["OASIS", "PEARL_DIVE"])).toEqual(["OASIS", "PEARL_DIVE"]);
  });
  it("drops a game the school switched off", () => {
    expect(allowedGames(["OASIS"])).toEqual(["OASIS"]);
    expect(allowedGames(["PEARL_DIVE"])).toEqual(["PEARL_DIVE"]);
  });
  it("can leave no game allowed", () => {
    expect(allowedGames([])).toEqual([]);
  });
  it("Part run P26: offers Caravan once a school allows it", () => {
    expect(allowedGames(["OASIS", "CARAVAN"])).toEqual(["OASIS", "CARAVAN"]);
  });
});
