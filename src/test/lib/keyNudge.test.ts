import { describe, expect, it } from "vitest";
import { middleSpot, nudge } from "../../lib/keyNudge";

describe("moving a spot with the keyboard (Part run P8)", () => {
  it("moves a little, or a lot with Shift, and stays on the picture", () => {
    expect(nudge("ArrowRight", false, { x: 0.5, y: 0.5 })).toEqual({ x: 0.52, y: 0.5 });
    expect(nudge("ArrowUp", true, { x: 0.5, y: 0.5 })).toEqual({ x: 0.5, y: 0.4 });
    expect(nudge("ArrowLeft", true, { x: 0.05, y: 0.5 })).toEqual({ x: 0, y: 0.5 });
    expect(nudge("ArrowDown", false, { x: 0.5, y: 0.99 })).toEqual({ x: 0.5, y: 1 });
    expect(nudge("Tab", false, { x: 0.5, y: 0.5 })).toBeNull();
  });

  it("adds a spot near the middle without covering the ones there", () => {
    expect(middleSpot(0)).toEqual({ x: 0.5, y: 0.5 });
    expect(middleSpot(1).x).toBeCloseTo(0.56);
    expect(middleSpot(1)).not.toEqual(middleSpot(2));
  });
});
