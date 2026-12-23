import { describe, expect, it } from "vitest";
import { finishText, gardenRound, GARDEN_PAIRS, makesTarget, MINI_GAMES, pairText, STONES, stoneRound, stonesText } from "../../lib/miniGames";

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

describe("mini-games (P5)", () => {
  it("offers three games of our own", () => {
    expect(MINI_GAMES.map((g) => g.key)).toEqual(["lanterns", "garden", "stones"]);
  });
  it("makes a garden where every flower has a partner", () => {
    for (const target of [10, 12, 15, 18, 20]) {
      const rng = seeded(target);
      const flowers = gardenRound(target, rng);
      expect(flowers).toHaveLength(GARDEN_PAIRS * 2);
      expect(flowers.every((f) => f.value >= 1 && f.value < target)).toBe(true);
      const left = flowers.map((f) => f.value);
      while (left.length) {
        const a = left.shift()!;
        const i = left.indexOf(target - a);
        expect(i).toBeGreaterThanOrEqual(0);
        left.splice(i, 1);
      }
    }
  });
  it("tells a pair from a miss", () => {
    expect(makesTarget(3, 7, 10)).toBe(true);
    expect(pairText(3, 7, 10)).toBe("3 + 7 = 10. A pair!");
    expect(pairText(3, 5, 10)).toBe("3 + 5 = 8, not 10. Try another two.");
  });
  it("hides one stone of an even pattern and offers it among three", () => {
    for (let round = 1; round <= 8; round++) {
      const r = stoneRound(round, seeded(round * 7));
      expect(r.stones).toHaveLength(STONES);
      expect(r.stones[0]).not.toBeNull();
      expect(r.stones.filter((s) => s === null)).toHaveLength(1);
      expect(new Set(r.options).size).toBe(3);
      expect(r.options).toContain(r.answer);
      const full = r.stones.map((s) => (s === null ? r.answer : s));
      const step = full[1] - full[0];
      expect(full.every((v, i) => i === 0 || v - full[i - 1] === step)).toBe(true);
    }
    expect(stonesText([2, null, 6])).toBe("2, what?, 6");
  });
  it("says how a game ended", () => {
    expect(finishText(8, 8, "You crossed the river!")).toBe("You crossed the river!");
    expect(finishText(0, 8, "You crossed the river!")).toContain("Not this time");
    expect(finishText(3, 8, "You crossed the river!")).toBe("3 of 8 rounds. Well done.");
  });
});
