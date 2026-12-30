import { describe, expect, it } from "vitest";
import { setsForGrade } from "../../lib/mathsSets";
import { alreadyIn } from "../../lib/questionPicker";
import { changeType, fromServer, missing, toServer } from "../../lib/questionTypes";
import { handoff, LEVELS } from "../../lib/rewriteQuiz";
import { sayIn } from "../../lib/say";
import {
  drawingWords, FROM_ABOVE, FROM_BELOW, flatSolid, flatStack, lettersOf, partsOf, piecePath, type Point, sameSolid, SHAPES, type Solid, solidOf, solidProblem, type SolidShape,
  solidWords, stackViews, whereText,
} from "../../lib/solids";
import { worksheet } from "../../lib/worksheet";

/* Turn and find: the object as the server sends it, its flat pictures and its words (lib/solids.ts). */

const say = sayIn("en");
const shapes = Object.keys(SHAPES) as SolidShape[];

describe("the solids", () => {
  it.each([["CUBE", 8, 12, 6], ["CUBOID", 8, 12, 6], ["TRIANGULAR_PRISM", 6, 9, 5], ["HEXAGONAL_PRISM", 12, 18, 8], ["SQUARE_PYRAMID", 5, 8, 5], ["TRIANGULAR_PYRAMID", 4, 6, 4]] as const)(
    "%s has %i corners, %i edges and %i faces", (shape, corners, edges, faces) => {
      const count = (kind: string) => partsOf(shape).filter((p) => p.kind === kind).length;
      expect([count("CORNER"), count("EDGE"), count("FACE")]).toEqual([corners, edges, faces]);
    });

  // The same numbers as SolidObjectTest.thePointsTheWebDraws: a letter must land on the part the server checked.
  it("has its parts where SolidShape.java has them", () => {
    expect(partsOf("TRIANGULAR_PRISM").filter((p) => p.kind === "FACE").map((p) => p.at)).toEqual([[0, -0.23, 1], [0, -0.23, -1], [0, -0.75, 0], [0.45, 0.03, 0], [-0.45, 0.03, 0]]);
    expect(partsOf("CONE").slice(0, 3)).toEqual([{ kind: "TIP", at: [0, 0.8, 0] }, { kind: "FACE", at: [0, -0.8, 0] }, { kind: "CURVED", at: [0, 0, 0.45] }]);
    expect(partsOf("HEXAGONAL_PRISM")[1].at).toEqual([0.45, 0.7, -0.78]);
  });

  it.each(shapes)("%s shows every part in one of its two pictures, and says a different place for each", (shape) => {
    const [above, below] = [flatSolid(shape, FROM_ABOVE), flatSolid(shape, FROM_BELOW)];
    const said = partsOf(shape).map(({ at }) => {
      expect(above.at(at).seen || below.at(at).seen, String(at)).toBe(true);
      return whereText(at, say);
    });
    expect(said.every(Boolean)).toBe(true);
    expect(new Set(said).size, said.join(" / ")).toBe(said.length);
  });

  it("never says what a part is called", () => {
    const marks = partsOf("CUBE").map(({ at }, i) => ({ letter: "ABCDEF"[i % 6], at }));
    expect(solidWords({ kind: "SOLID", shape: "CUBE", marks }, say).join(" ")).not.toMatch(/corner|edge|face|curved/i);
  });

  it("hides the far sides: a cube shows three", () => {
    expect(flatSolid("CUBE", FROM_ABOVE).faces).toHaveLength(3);
    expect(flatSolid("CUBE", FROM_ABOVE).lines).toHaveLength(9);
    // A can shows its top and half of its strips; its outline is two lines and the two rims.
    expect(flatSolid("CYLINDER", FROM_ABOVE).faces.filter((x) => !x.bent)).toHaveLength(1);
  });
});

describe("a stack", () => {
  const stack = { kind: "CUBES", heights: [[2, 1, 0], [1, 0, 0]] } as const;
  const heights = stack.heights.map((r) => [...r]);

  it("shows three straight views, without the one the question asks for", () => {
    expect(stackViews({ heights }).map((v) => [v.side, v.pieces.length])).toEqual([["FRONT", 3], ["TOP", 3], ["RIGHT", 3]]);
    expect(stackViews({ heights, asks: "TOP" }).map((v) => v.side)).toEqual(["FRONT", "RIGHT"]);
    expect(stackViews({ heights, asks: "FRONT" }).map((v) => v.side)).toEqual(["TOP", "RIGHT"]);
    // Seen from the right, the front row is on the left.
    expect(stackViews({ heights })[2].pieces).toEqual([["BOX", 1, 0, 1, 1], ["BOX", 0, 1, 1, 1], ["BOX", 1, 1, 1, 1]]);
  });

  it("draws the outside of each cube once, from both corners", () => {
    expect(flatStack([[1]], false).faces.map((x) => x.side)).toEqual([1, 2, 0]);
    // Two by two by two: four squares on each of the three sides, and nothing of the cube inside.
    expect(flatStack([[2, 2], [2, 2]], false).faces).toHaveLength(12);
    expect(flatStack(heights, true).faces.length).toBeGreaterThan(0);
  });

  it("is read place by place, and never as a total", () => {
    expect(solidWords({ ...stack, heights }, say)).toEqual(["Back row, cubes on each place from left to right: 2, 1, 0", "Front row: 1, 0, 0"]);
    expect(solidWords({ ...stack, heights }, say).join()).not.toMatch(/\b4\b/);
    expect(solidWords({ kind: "SLICES", cut: "ROUND", coloured: [1, 0] }, say)).toEqual(["Slice 1: coloured", "Slice 2: plain"]);
  });
});

describe("a drawing", () => {
  it("is read row by row, with its gaps", () => {
    expect(drawingWords([["BOX", 0, 0, 1, 1], ["BOX", 2, 0, 1, 1], ["BOX", 1, 1, 1, 1]], say)).toBe("Row 1: square, gap, square. Row 2: gap, square, gap");
    expect(drawingWords([["ROUND", 0.9, 0, 1.8, 1.8], ["FAN", 0, 1.8, 3.6, 1.8]], say)).toBe("Row 1: circle. Row 2: part of a circle");
    expect(drawingWords([["UP", 0, 0, 2, 1.7], ["BOX", 0, 1.7, 2, 3]], say)).toBe("Row 1: triangle. Row 2: rectangle");
  });

  it("has a shape for every form", () => {
    for (const form of ["BOX", "UP", "DOWN", "LEFT", "RIGHT", "ROUND", "FAN"] as const) expect(piecePath([form, 0, 0, 1, 1])).toMatch(/^M[\d. ]+.*Z$/);
  });
});

describe("what the server sends", () => {
  const marked = { kind: "SOLID", shape: "CUBE", marks: [{ letter: "A", at: [0, 0, 0.8] as Point }, { letter: "B", at: [0.8, 0.8, 0.8] as Point }] };

  it("is read field by field, and anything else is no object", () => {
    expect(solidOf({ ...marked, answer: "B" })).toEqual(marked);
    expect(solidOf({ kind: "CUBES", heights: [[1]], total: 1, flatOnly: true })).toEqual({ kind: "CUBES", heights: [[1]], flatOnly: true });
    for (const bad of [null, undefined, "x", 3, {}, { kind: "CUBES", heights: [] }, { kind: "SOLID", shape: "toString" }]) expect(solidOf(bad)).toBeNull();
    expect(sameSolid(marked, { ...marked, extra: 1 })).toBe(true);
    expect(sameSolid(marked, { kind: "CUBES", heights: [[1]] })).toBe(false);
  });

  it("needs an answer for each letter when it is answered with letters", () => {
    const s = solidOf(marked) as Solid;
    expect(lettersOf(s)).toEqual(["A", "B"]);
    expect(solidProblem(s, ["B", "A"])).toBeNull();
    expect(solidProblem(s, ["A", "C"])).toMatch(/letters/);
    expect(solidProblem(s, ["A", "B", "C"])).toMatch(/letters/);
    expect(solidProblem(s, ["A corner", "An edge"])).toBeNull();
    expect(solidProblem({ kind: "CUBES", heights: [[0]] }, [])).toMatch(/at least one cube/);
    expect(solidProblem({ kind: "SLICES", cut: "BAR", coloured: [1, 1] }, [])).toMatch(/plain/);
  });
});

// ---------------------------------------------------------------- where the object goes in the editor

describe("a question with an object", () => {
  const wire = {
    type: "QUIZ", text: "Tap a corner of this cube.", timeLimitSeconds: 30, points: 1, choices: ["A", "B"], correctIndexes: [1],
    payload: { solid: { kind: "SOLID", shape: "CUBE", marks: [{ letter: "A", at: [0, 0, 0.8] }, { letter: "B", at: [0.8, 0.8, 0.8] }] } },
  };

  it("keeps it from the server and back, and through a change to a type it fits", () => {
    const q = fromServer(wire);
    expect(toServer(q).payload).toEqual(wire.payload);
    expect(toServer(changeType(q, "MULTI_SELECT")).payload).toEqual(wire.payload);
    expect((toServer(changeType(q, "PUZZLE")).payload as Record<string, unknown> | null)?.solid).toBeUndefined();
    expect(missing(q)).toBeNull();
    expect(missing({ ...q, choices: ["A", "x"] })).toMatch(/letters/);
  });

  it("is told apart from the same words with another object", () => {
    const item = (solid: unknown) => ({ kind: "SCHOOL" as const, questionId: "1", quizTitle: "", course: null, question: { ...wire, payload: { solid } } });
    expect(alreadyIn([fromServer(wire)], item(wire.payload.solid))).toBe(true);
    expect(alreadyIn([fromServer(wire)], item({ kind: "SOLID", shape: "CONE" }))).toBe(false);
  });

  it("goes on a worksheet, and is left out of a rewrite in words", () => {
    const [printed] = worksheet([{ type: "QUIZ", text: wire.text, choices: wire.choices, correctIndexes: [1], payload: wire.payload }]).items;
    expect(printed.kind === "question" && printed.solid?.kind).toBe("SOLID");
    const said = { type: "QUIZ", text: "What is seven times eight, worked out with rows of tiles on the kitchen floor of a house?", choices: ["56", "54"], correctIndexes: [0], correctIndex: 0, answer: null };
    const made = handoff({ kind: "LEVEL", level: LEVELS[0].id } as never, { grade: 4, subject: "Math" }, [said, { ...said, text: wire.text, answer: wire.payload }] as never);
    expect(made).toMatchObject({ count: 1 });
    expect((made as { text: string }).text).not.toContain(wire.text);
  });
});

describe("3D maths sets", () => {
  it("offers a class only the kinds for its grade", () => {
    expect(setsForGrade(1).map((s) => s.kind)).toEqual(["COUNT_CUBES"]);
    expect(setsForGrade(3)).toHaveLength(5);
  });
});
