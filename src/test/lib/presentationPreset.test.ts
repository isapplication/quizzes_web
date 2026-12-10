import { describe, expect, it } from "vitest";
import { PRESENTATION_PRESET, serverMode } from "../../lib/presentationPreset";

describe("Presentation as a way to start a game (gap 51)", () => {
  it("is a card of its own that the server sees as a Lecture", () => {
    expect(PRESENTATION_PRESET.value).toBe("PRESENTATION");
    expect(serverMode("PRESENTATION")).toBe("LECTURE");
  });
  it("keeps the other choices as they were", () => {
    expect(serverMode("CONFIDENCE")).toBe("CLASSIC");
    expect(serverMode("TEAM")).toBe("TEAM");
    expect(serverMode("RELAY")).toBe("RELAY");
  });
  it("says nothing is scored, so adults can be honest", () => {
    expect(PRESENTATION_PRESET.text).toMatch(/Nothing is scored/);
  });
});
