import { describe, expect, it } from "vitest";
import { climbLabel, climbPercent, parseBuild, stallLabel, stallSize, towerText, towersUp, vaultLocksOpen, vaultText } from "../../lib/build";

const make = (classTotal: number, goal: number, reached = false) =>
  parseBuild({ theme: "VAULT", goal, classTotal, reached, teams: [] })!;

describe("co-op escape vault", () => {
  it("reads the theme and falls back to the skyline", () => {
    expect(make(0, 10).theme).toBe("VAULT");
    expect(parseBuild({ theme: "x", goal: 1 })!.theme).toBe("SKYLINE");
  });
  it("opens one lock per tenth of the goal, never more than ten", () => {
    expect(vaultLocksOpen(make(0, 50))).toBe(0);
    expect(vaultLocksOpen(make(24, 50))).toBe(4);
    expect(vaultLocksOpen(make(500, 50))).toBe(10);
    expect(vaultLocksOpen(make(5, 0))).toBe(0);
  });
  it("says it in words, and cheers when the class is out", () => {
    expect(vaultText(make(24, 50))).toBe("4 of 10 locks open · 26 to go");
    expect(vaultText(make(50, 50, true))).toContain("escaped");
  });
});

describe("team climb", () => {
  it("reads the theme and puts each team a share of the way up, capped at the summit", () => {
    const b = parseBuild({ theme: "CLIMB", goal: 50, classTotal: 20, teams: [{ team: 1, name: "Owls", total: 20 }] })!;
    expect(b.theme).toBe("CLIMB");
    expect(climbPercent(20, b)).toBe(40);
    expect(climbPercent(500, b)).toBe(100);
    expect(climbLabel(b.teams[0], b)).toBe("Owls are 40% of the way up");
  });
});

describe("build and invest market", () => {
  it("grows a stall with the coins and says it in words", () => {
    expect(stallSize(0)).toBe(1);
    expect(stallSize(8)).toBe(2);
    expect(stallSize(20)).toBe(3);
    expect(stallSize(99)).toBe(4);
    expect(stallLabel({ team: 1, name: "Owls", added: 0, total: 24 })).toBe("Owls: 24 coins, a stall");
    expect(stallLabel({ team: 1, name: "Owls", added: 0, total: 1 })).toBe("Owls: 1 coin, a table");
    expect(parseBuild({ theme: "MARKET", goal: 5 })!.theme).toBe("MARKET");
  });
});

describe("tower defence wall", () => {
  it("raises a tower per tenth of the goal and says so", () => {
    const b = parseBuild({ theme: "TOWER", goal: 50, classTotal: 24 })!;
    expect(b.theme).toBe("TOWER");
    expect(towersUp(b)).toBe(4);
    expect(towerText(b)).toBe("4 of 10 towers up · 26 to go");
    expect(towerText(parseBuild({ theme: "TOWER", goal: 5, classTotal: 5, reached: true })!)).toContain("gate is safe");
  });
});
