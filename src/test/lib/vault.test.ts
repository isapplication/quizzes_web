import { describe, expect, it } from "vitest";
import { parseBuild, vaultLocksOpen, vaultText } from "../../lib/build";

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
