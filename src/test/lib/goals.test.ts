import { describe, expect, it } from "vitest";
import { allowedSoloGames, cleanStandard, Goal, goalFill, goalText, SOLO_GAMES } from "../../lib/goals";

const g = (percent: number | null, target = 80): Goal => ({ standard: "A.1", target, percent, answered: percent === null ? 0 : 10, reached: percent !== null && percent >= target });

describe("learning goals", () => {
  it("says where a goal stands", () => {
    expect(goalText(g(null))).toContain("No answers yet");
    expect(goalText(g(65))).toContain("15 points to go");
    expect(goalText(g(85))).toContain("Reached");
  });
  it("fills the bar up to the goal, never past it", () => {
    expect(goalFill(g(null))).toBe(0);
    expect(goalFill(g(40))).toBe(50);
    expect(goalFill(g(100, 80))).toBe(100);
  });
  it("tidies a typed standard", () => {
    expect(cleanStandard(" 3.nf. a.1 ")).toBe("3.NF.A.1");
    expect(cleanStandard("   ")).toBe("");
  });
  it("offers only the games the API accepts for a solo practice", () => {
    expect(SOLO_GAMES.map((g) => g.value)).toEqual(["NONE", "OASIS", "PEARL_DIVE", "CARAVAN", "CUBE", "TOWER"]);
  });
  it("Part run P44: keeps NONE and drops a game the school switched off", () => {
    expect(allowedSoloGames(["OASIS", "PEARL_DIVE"]).map((g) => g.value)).toEqual(["NONE", "OASIS", "PEARL_DIVE"]);
    expect(allowedSoloGames(["OASIS"]).map((g) => g.value)).toEqual(["NONE", "OASIS"]);
    expect(allowedSoloGames([]).map((g) => g.value)).toEqual(["NONE"]);
  });
  it("Part run P26: offers Caravan once a school allows it", () => {
    expect(allowedSoloGames(["OASIS", "CARAVAN"]).map((g) => g.value)).toEqual(["NONE", "OASIS", "CARAVAN"]);
  });
});
