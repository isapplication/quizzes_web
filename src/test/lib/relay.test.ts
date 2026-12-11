import { describe, expect, it } from "vitest";
import { heldTexts, withHeld } from "../../lib/relay";

describe("team relay option words (Part run P9)", () => {
  it("reads only well-formed held words", () => {
    expect(heldTexts({ "0": "A", "2": "C" })).toEqual({ 0: "A", 2: "C" });
    expect(heldTexts({ "-1": "x", one: "y", "3": 4 })).toEqual({});
    expect(heldTexts(null)).toBeNull();
    expect(heldTexts(["A"])).toBeNull();
  });

  it("puts the held words back in their places", () => {
    expect(withHeld(["", "", "", ""], { 0: "A", 2: "C" })).toEqual(["A", "", "C", ""]);
    expect(withHeld(["A", "B"], null)).toEqual(["A", "B"]);
  });
});
