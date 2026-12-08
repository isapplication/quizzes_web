import { describe, expect, it } from "vitest";
import { CONFIDENCE_PRESET } from "../../lib/confidencePreset";

describe("Confidence as a way to start a game (Part item G4)", () => {
  it("is a card of its own and not a server mode", () => {
    expect(CONFIDENCE_PRESET.value).toBe("CONFIDENCE");
    expect(["CLASSIC", "TEAM", "ACCURACY", "LECTURE", "UNPLUGGED", "BUILD"]).not.toContain(CONFIDENCE_PRESET.value);
  });
  it("explains the rule in the card's own text", () => {
    expect(CONFIDENCE_PRESET.text).toMatch(/won if right and lost if wrong/);
  });
});
