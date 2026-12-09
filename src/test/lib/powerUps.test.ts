import { describe, expect, it } from "vitest";
import { leftCount, offered, onText, powerUpInfo, POWER_UPS, resultText } from "../../lib/powerUps";

describe("power-ups on the player's phone (gap 6)", () => {
  const all = ["CROSS_OUT", "STAR", "SAFETY_NET", "MORE_TIME"];

  it("offers what the question takes and the player still holds, and nothing once one is used here", () => {
    expect(offered(all, [], null).map((p) => p.name)).toEqual(all);
    expect(offered(["STAR", "SAFETY_NET"], ["STAR"], null).map((p) => p.name)).toEqual(["SAFETY_NET"]);
    expect(offered(all, ["CROSS_OUT"], "STAR")).toEqual([]);
    expect(offered(undefined, [], null)).toEqual([]);
  });

  it("counts what is left and names each one in words", () => {
    expect(leftCount([])).toBe(4);
    expect(leftCount(["STAR", "MORE_TIME"])).toBe(2);
    expect(POWER_UPS.map((p) => p.label)).toEqual(["Cross out", "Star answer", "Safety net", "More time"]);
    expect(powerUpInfo("FREEZE")).toBeNull();
    expect(onText("MORE_TIME")).toBe("More time is on: you have 10 more seconds.");
  });

  it("says what the star and the safety net did on the result", () => {
    expect(resultText("STAR", 1250, true)).toBe("Star answer: +1,250");
    expect(resultText("STAR", 0, false)).toBe("Star answer: no points lost");
    expect(resultText("SAFETY_NET", 0, false)).toBe("Safety net: your streak is safe");
    expect(resultText("SAFETY_NET", 0, true)).toBeNull();
    expect(resultText("CROSS_OUT", 0, true)).toBeNull();
    expect(resultText(null, 0, true)).toBeNull();
  });
});
