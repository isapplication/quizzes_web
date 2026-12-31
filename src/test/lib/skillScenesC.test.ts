import { describe, expect, it } from "vitest";
import type { BalanceScaleLevel, CubePathLevel, Pan, PathCard } from "@/lib/skill3d/levels";
import { equation, ironSpot, leanOf, sackSpot, shelfHeight, written } from "@/lib/skill3d/scenes/balanceScale";
import { lightOf, withStronger } from "@/lib/skill3d/scenes/colourLab";
import { cratesOf, quarterTurnsAt, stackScale } from "@/lib/skill3d/scenes/countCubes";
import { boardScale, crabRow, heightAt, orderOfRunning, roverSteps, stepTime } from "@/lib/skill3d/scenes/cubePath";

/* What Colour lab, Balance the scale, Count the cubes and Cube path work out before they draw. */

describe("Colour lab", () => {
  it("adds light as a screen does", () => {
    expect(lightOf([10, 5, 0])).toEqual([1, 0.5, 0]);
    expect(lightOf([0, 0, 0])).toEqual([0, 0, 0]);
  });

  it("makes only the tapped lamp stronger, and puts the strongest out", () => {
    const mix = [3, 10, 0];
    expect(withStronger(mix, 0)).toEqual([4, 10, 0]);
    expect(withStronger(mix, 1)).toEqual([3, 0, 0]);
    expect(mix).toEqual([3, 10, 0]);
  });
});

describe("Balance the scale", () => {
  it("writes each side as in class", () => {
    expect(written({ sacks: 2, ones: 3 })).toBe("2x + 3");
    expect(written({ sacks: 1, ones: 0 })).toBe("x");
    expect(written({ sacks: 0, ones: 9 })).toBe("9");
    expect(written({ sacks: 0, ones: 0 })).toBe("0");
    expect(equation({ left: { sacks: 1, ones: 3 }, right: { sacks: 0, ones: 8 }, tips: 0 })).toBe("x + 3 = 8");
    expect(equation({ left: { sacks: 1, ones: 2 }, right: { sacks: 0, ones: 8 }, tips: 1 })).toBe("x + 2 ≠ 8");
  });

  it("leans to the heavier side, and never further than the chains allow", () => {
    expect(leanOf(0)).toBeCloseTo(0);
    expect(leanOf(3)).toBeLessThan(0);
    expect(leanOf(-3)).toBeGreaterThan(0);
    expect(leanOf(200)).toBe(leanOf(20));
  });

  const everyPan = Array.from({ length: 5 }, (_, sacks) => Array.from({ length: 25 }, (_, ones): Pan => ({ sacks, ones }))).flat();
  it.each([0, 3, 4])("finds an own place on the pan for everything, with %i sacks", (sacks) => {
    const nearest = 0.26;
    for (const pan of everyPan.filter((one) => one.sacks === sacks)) {
      const spots = Array.from({ length: pan.ones }, (_, n) => ironSpot(n, pan));
      spots.forEach(([x, y, z], n) => {
        expect(Math.hypot(x, z)).toBeLessThan(1.3);
        for (const [otherX, otherY, otherZ] of spots.slice(n + 1)) expect(Math.hypot(x - otherX, y - otherY, z - otherZ)).toBeGreaterThan(nearest);
      });
    }
  });

  it("lifts the sacks over a high pile of irons, on both sides alike, and only then", () => {
    const flat: BalanceScaleLevel = { left: { sacks: 3, ones: 2 }, right: { sacks: 1, ones: 10 } };
    const piled: BalanceScaleLevel = { left: { sacks: 4, ones: 1 }, right: { sacks: 2, ones: 24 } };
    const withoutSacks: BalanceScaleLevel = { left: { sacks: 2, ones: 4 }, right: { sacks: 0, ones: 16 } };
    expect(shelfHeight(flat)).toBe(0);
    expect(shelfHeight(withoutSacks)).toBe(0);
    const shelf = shelfHeight(piled);
    const highestIron = Math.max(...Array.from({ length: 24 }, (_, n) => ironSpot(n, piled.right)[1]));
    expect(sackSpot(0, piled.right, shelf)[1]).toBeGreaterThan(highestIron);
  });
});

describe("Count the cubes", () => {
  it("has a crate for every cube, also the hidden ones", () => {
    const crates = cratesOf([[2, 1], [1, 0]]);
    expect(crates).toHaveLength(4);
    expect(crates.filter(({ floor }) => floor === 0)).toHaveLength(3);
    expect(cratesOf(Array.from({ length: 4 }, () => [4, 4, 4, 4]))).toHaveLength(64);
  });

  it("keeps the corners of a large stack on the table", () => {
    expect(stackScale([[1, 3, 2], [2, 1, 3], [3, 2, 1]])).toBe(1);
    const large = stackScale(Array.from({ length: 4 }, () => [4, 4, 4, 4]));
    expect((Math.hypot(4, 4) * 1.12 * large) / 2).toBeLessThan(2.62);
  });

  it("knows the quarter turn nearest to where the stack was dragged", () => {
    const first = 0.55;
    expect(quarterTurnsAt(first)).toBe(0);
    expect(quarterTurnsAt(first - 0.3)).toBe(0);
    expect(quarterTurnsAt(first + Math.PI / 2 + 0.4)).toBe(1);
    expect(quarterTurnsAt(first - Math.PI * 2)).toBe(-4);
  });
});

describe("Cube path", () => {
  const stairs: CubePathLevel = { map: ["43.", ".21", "..0"], stars: [[1, 0], [2, 1]], flag: [2, 2], most: 5, cards: ["F", "L", "R", "J", "2", "3", "4"] };
  const kinds = (level: CubePathLevel, cards: PathCard[]) => roverSteps(level, cards).map(({ kind }) => kind);

  it("reads the map, also past its edges and past a short row", () => {
    expect(heightAt(stairs, 0, 0)).toBe(4);
    expect(heightAt(stairs, 2, 0)).toBeNull();
    for (const [across, down] of [[-1, 0], [0, -1], [3, 0], [0, 3]]) expect(heightAt(stairs, across, down)).toBeNull();
    expect(heightAt({ ...stairs, map: ["000", "0"] }, 2, 1)).toBeNull();
  });

  it("does every card after the first number card so many times; a later number card does nothing", () => {
    expect(orderOfRunning(["F", "R", "F"])).toEqual([0, 1, 2]);
    expect(orderOfRunning(["F", "2", "R", "F"])).toEqual([0, 2, 3, 2, 3]);
    expect(orderOfRunning(["2", "F", "3", "R"])).toEqual([1, 3, 1, 3]);
    expect(orderOfRunning(["F", "4"])).toEqual([0]);
    expect(orderOfRunning([])).toEqual([]);
  });

  it("comes down the stairs to the flag with the repeated cards", () => {
    const steps = roverSteps(stairs, ["2", "J", "R", "J", "L"]);
    expect(steps.map(({ kind }) => kind)).toEqual(["jump", "turn", "jump", "turn", "jump", "turn", "jump", "turn"]);
    expect(steps.at(-1)?.to).toEqual({ across: 2, down: 2, turns: 0 });
  });

  it("stops at the edge, at a step for Forward, and at level ground or two steps for Jump", () => {
    expect(kinds(stairs, ["F"])).toEqual(["stop"]);
    expect(roverSteps(stairs, ["J", "J", "R"])).toMatchObject([{ card: 0, kind: "jump" }, { card: 1, kind: "stop", from: { across: 1, down: 0 }, to: { across: 2, down: 0 } }]);
    expect(kinds({ ...stairs, map: ["00"] }, ["J"])).toEqual(["stop"]);
    expect(kinds({ ...stairs, map: ["02"] }, ["J"])).toEqual(["stop"]);
  });

  it("turns left past the start without losing its way", () => {
    const square: CubePathLevel = { ...stairs, map: ["00", "00"] };
    expect(roverSteps(square, ["L", "L", "L", "F"]).at(-1)?.to).toEqual({ across: 0, down: 1, turns: -3 });
  });

  it("drives the longest list in the time that the page waits", () => {
    const longest = 4 * 7;
    expect(stepTime(4, false)).toBe(620);
    expect(stepTime(longest, false) * longest).toBeLessThanOrEqual(7001);
    expect(stepTime(longest, true) * longest).toBeLessThan(stepTime(longest, false) * longest);
    expect(stepTime(0, false)).toBe(620);
  });

  it("makes large maps smaller and keeps the crab out of the blocks", () => {
    const full: CubePathLevel = { ...stairs, map: Array.from({ length: 6 }, () => "444444") };
    expect(boardScale(stairs)).toBe(1);
    expect(boardScale(full) * 6).toBeCloseTo(4);
    expect(crabRow(stairs)).toBe(2);
    expect(crabRow(full)).toBeGreaterThan((6 * 1.62 * boardScale(full)) / 2);
  });
});
