import { describe, expect, it } from "vitest";
import { parseSkin, SKINS } from "../../lib/gameSkin";

describe("game skins", () => {
  it("knows four skins", () => {
    expect(SKINS.map((s) => s.value)).toEqual(["SUNRISE", "OCEAN", "FOREST", "TWILIGHT"]);
  });
  it("keeps a known skin and drops anything else", () => {
    expect(parseSkin("OCEAN")).toBe("OCEAN");
    expect(parseSkin("ocean")).toBeNull();
    expect(parseSkin(null)).toBeNull();
    expect(parseSkin("<script>")).toBeNull();
    expect(parseSkin(3)).toBeNull();
  });
});
