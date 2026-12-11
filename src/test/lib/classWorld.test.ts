import { describe, expect, it } from "vitest";
import { parts, Scene, worldLine, lookOf, WORLD_LOOKS } from "../../lib/classWorld";

const s = (over: Partial<Scene> = {}): Scene => ({ code: "8B", name: "8B", level: 3, stage: "Meadow", perStudent: 35, progress: 16, nextName: "Garden", nextAt: 60, students: 20, answers: 700, ...over });

describe("class world", () => {
  it("adds things as the world grows and never takes any away", () => {
    let last = parts(1);
    expect(last).toEqual({ sprouts: 0, flowers: 0, trees: 0, pond: false, birds: false });
    for (let l = 2; l <= 7; l++) {
      const p = parts(l);
      expect(p.sprouts).toBeGreaterThanOrEqual(last.sprouts);
      expect(p.flowers).toBeGreaterThanOrEqual(last.flowers);
      expect(p.trees).toBeGreaterThanOrEqual(last.trees);
      last = p;
    }
    expect(parts(7)).toEqual({ sprouts: 6, flowers: 8, trees: 4, pond: true, birds: true });
  });
  it("keeps odd levels in range", () => {
    expect(parts(0)).toEqual(parts(1));
    expect(parts(99)).toEqual(parts(7));
  });
  it("says what is needed for the next stage", () => {
    expect(worldLine(s())).toBe("8B: Meadow. 25 more questions for each student reaches Garden.");
    expect(worldLine(s({ nextName: null, level: 7, stage: "Living island" }))).toContain("fully grown");
  });

  it("draws the class's chosen look, and the island for anything else (Part run P7)", () => {
    expect(lookOf({ look: "REEF" })).toBe("REEF");
    expect(lookOf({ look: "NIGHT_SKY" })).toBe("NIGHT_SKY");
    expect(lookOf({ look: "CASTLE" })).toBe("ISLAND");
    expect(lookOf({})).toBe("ISLAND");
    expect(WORLD_LOOKS.map((l) => l.value)).toEqual(["ISLAND", "REEF", "NIGHT_SKY"]);
  });
});
