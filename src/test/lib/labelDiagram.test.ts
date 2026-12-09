import { describe, expect, it } from "vitest";
import { allPlaced, answerOf, labelOn, nonePlaced, place, rightOnSpot, unplace } from "../../lib/labelDiagram";
import {
  blank, crowdedSpots, type EditorQuestion, fromServer, IMAGE_TYPES, keyText, missing, pickOf, QTYPES, scored, toServer,
} from "../../lib/questionTypes";

const PICTURE = { mediaId: "m1", alt: "A plant", url: "/api/v1/media/m1?s=x", width: 800, height: 600 };
const LABELS = [{ text: "Leaf", x: 0.7, y: 0.2 }, { text: "Stem", x: 0.5, y: 0.5 }, { text: "Root", x: 0.5, y: 0.9 }];

function q(patch: Partial<EditorQuestion> = {}): EditorQuestion {
  return { ...blank("LABEL_DIAGRAM"), text: "Label the plant.", image: PICTURE, payload: { labels: LABELS }, ...patch };
}

describe("label a diagram: placing labels", () => {
  it("puts a label on a spot, one label per spot, and swaps with a label already there", () => {
    let placed = nonePlaced(3);
    placed = place(placed, 0, 2);
    expect(placed).toEqual([2, -1, -1]);
    expect(labelOn(placed, 2)).toBe(0);
    // From the bank onto a taken spot: the label there goes back to the bank.
    placed = place(placed, 1, 2);
    expect(placed).toEqual([-1, 2, -1]);
    // From one spot onto another taken spot: the two swap.
    placed = place(place(placed, 0, 0), 0, 2);
    expect(placed).toEqual([2, 0, -1]);
    expect(unplace(placed, 1)).toEqual([2, -1, -1]);
  });

  it("is ready when every label is on a spot, and sends each label's place to its spot", () => {
    expect(allPlaced([2, 0, -1])).toBe(false);
    expect(allPlaced([])).toBe(false);
    expect(allPlaced([2, 0, 1])).toBe(true);
    expect(answerOf([2, 0, 1])).toEqual({ 0: 2, 1: 0, 2: 1 });
  });

  it("reads how many put a label on its own spot from the stats", () => {
    const placements = [[2, 0, 0], [0, 1, 1], [0, 1, 1]];
    expect(rightOnSpot(placements, 0)).toBe(2);
    expect(rightOnSpot(placements, 2)).toBe(1);
    expect(rightOnSpot(undefined, 0)).toBe(0);
  });
});

describe("label a diagram: the editor", () => {
  it("is a scored question on a picture, answered by labels, with a minute by default", () => {
    expect(QTYPES).toContain("LABEL_DIAGRAM");
    expect(IMAGE_TYPES).toContain("LABEL_DIAGRAM");
    expect(scored("LABEL_DIAGRAM")).toBe(true);
    expect(pickOf("LABEL_DIAGRAM")).toBe("label");
    expect(blank("LABEL_DIAGRAM").timeLimitSeconds).toBe(60);
  });

  it("says what is missing: the picture, two spots, each label, different labels, spots apart", () => {
    expect(missing(q())).toBeNull();
    expect(missing(q({ image: null }))).toMatch(/picture/);
    expect(missing(q({ payload: { labels: [LABELS[0]] } }))).toMatch(/at least two spots/);
    expect(missing(q({ payload: { labels: [LABELS[0], { text: " ", x: 0.1, y: 0.1 }] } }))).toBe("Write the label for spot 2.");
    expect(missing(q({ payload: { labels: [LABELS[0], { text: "leaf", x: 0.1, y: 0.1 }] } }))).toBe("Make every label different.");
    expect(missing(q({ payload: { labels: [LABELS[0], { text: "Stem", x: 0.71, y: 0.22 }] } })))
      .toBe("Spots 1 and 2 are on top of each other. Move one.");
    expect(missing(q({ payload: { labels: Array.from({ length: 9 }, (_, i) => ({ text: "L" + i, x: i / 10, y: 0.5 })) } })))
      .toMatch(/at most 8/);
  });

  it("finds spots on top of each other", () => {
    expect(crowdedSpots(LABELS)).toBeNull();
    expect(crowdedSpots([{ x: 0.1, y: 0.1 }, { x: 0.5, y: 0.5 }, { x: 0.52, y: 0.49 }])).toEqual([2, 3]);
  });

  it("goes to the server as trimmed labels with rounded spots, and comes back the same", () => {
    const wire = toServer(q({ payload: { labels: [{ text: " Leaf ", x: 0.123456, y: 0.5 }, LABELS[1]] } }));
    expect(wire.payload).toEqual({ labels: [{ text: "Leaf", x: 0.1235, y: 0.5 }, LABELS[1]] });
    expect(wire.choices).toEqual([]);
    const back = fromServer({ type: "LABEL_DIAGRAM", text: "t", payload: { labels: [...LABELS, { text: "x" }] } });
    expect(back.payload.labels).toEqual(LABELS);
  });

  it("reads the key as numbered labels", () => {
    expect(keyText("LABEL_DIAGRAM", { labels: LABELS }, [], [])).toBe("1 Leaf · 2 Stem · 3 Root");
    expect(keyText("LABEL_DIAGRAM", {}, [], [])).toBeNull();
  });
});
