import { describe, expect, it } from "vitest";
import {
  blank, changeType, type EditorQuestion, fitBlanks, fromServer, gapCount, keyText, missing, pickOf, QTYPES, sentenceParts, toServer,
} from "../../lib/questionTypes";
import { typedAnswer } from "../../lib/assignments";

const SENTENCE = "Plants make food by ___ and give off ___.";

function q(patch: Partial<EditorQuestion> = {}): EditorQuestion {
  return { ...blank("FILL_BLANKS"), text: SENTENCE, ...patch };
}

describe("fill in the blanks: the sentence", () => {
  it("counts gaps of three or more underscores, and not shorter runs", () => {
    expect(gapCount(SENTENCE)).toBe(2);
    expect(gapCount("A _____ long gap and a __ short line")).toBe(1);
    expect(gapCount("No gaps here")).toBe(0);
  });

  it("cuts the sentence at its gaps, one more part than gaps", () => {
    expect(sentenceParts(SENTENCE)).toEqual(["Plants make food by ", " and give off ", "."]);
    expect(sentenceParts("___ starts it")).toEqual(["", " starts it"]);
  });

  it("fits the accepted answers to the gap count", () => {
    expect(fitBlanks([["a"], ["b", "c"], ["d"]], 2)).toEqual([["a"], ["b", "c"]]);
    expect(fitBlanks([["a"]], 3)).toEqual([["a"], [""], [""]]);
    expect(fitBlanks([[], ["b"]], 2)).toEqual([[""], ["b"]]);
  });
});

describe("fill in the blanks: the editor", () => {
  it("is offered, answered by gaps, and starts with 45 seconds", () => {
    expect(QTYPES).toContain("FILL_BLANKS");
    expect(pickOf("FILL_BLANKS")).toBe("blanks");
    expect(blank("FILL_BLANKS").timeLimitSeconds).toBe(45);
  });

  it("asks for gaps, then an answer for each gap", () => {
    expect(missing(q({ text: "No gaps" }))).toMatch(/three underscores/);
    expect(missing(q({ text: "___ ___ ___ ___ ___ ___ ___" }))).toMatch(/at most 6 gaps/);
    expect(missing(q({ payload: { blanks: [["photosynthesis"]] } }))).toBe("Give gap 2 at least one accepted answer.");
    expect(missing(q({ payload: { blanks: [["photosynthesis", " "], ["oxygen"]] } }))).toMatch(/empty answer in gap 1/);
    expect(missing(q({ payload: { blanks: [["a", "b", "c", "d", "e", "f"], ["oxygen"]] } }))).toMatch(/at most 5/);
    expect(missing(q({ payload: { blanks: [["x".repeat(31)], ["oxygen"]] } }))).toMatch(/30 characters/);
    expect(missing(q({ payload: { blanks: [["photosynthesis"], ["oxygen"]] } }))).toBeNull();
  });

  it("allows a 200-character sentence, longer than other questions", () => {
    const text = "x".repeat(190) + " ___";
    expect(missing(q({ text, payload: { blanks: [["y"]] } }))).toBeNull();
  });

  it("sends trimmed answers for the gaps the sentence has, and reads them back", () => {
    const sent = toServer(q({ payload: { blanks: [[" photosynthesis ", "", "photo synthesis"], ["oxygen"], ["extra"]] } }));
    expect(sent.payload).toEqual({ blanks: [["photosynthesis", "photo synthesis"], ["oxygen"]] });
    expect(sent.choices).toEqual([]);
    expect(fromServer({ type: "FILL_BLANKS", text: SENTENCE, payload: sent.payload }).payload.blanks)
      .toEqual([["photosynthesis", "photo synthesis"], ["oxygen"]]);
  });

  it("keeps the text when the type changes, with one empty answer per gap", () => {
    const changed = changeType({ ...blank("TYPE_ANSWER"), text: SENTENCE }, "FILL_BLANKS");
    expect(changed.text).toBe(SENTENCE);
    expect(changed.payload.blanks).toEqual([[""], [""]]);
  });
});

describe("fill in the blanks: the answer", () => {
  it("shows the key gap by gap", () => {
    expect(keyText("FILL_BLANKS", { blanks: [["photosynthesis", "photo synthesis"], ["oxygen"]] }, [], []))
      .toBe("1: photosynthesis or photo synthesis · 2: oxygen");
    expect(keyText("FILL_BLANKS", { blanks: [["Paris"]] }, [], [])).toBe("Paris");
    expect(keyText("FILL_BLANKS", { blanks: [] }, [], [])).toBeNull();
  });

  it("is sent nested, one text per gap", () => {
    expect(typedAnswer.blanks(["photosynthesis", ""])).toEqual({ answer: { blanks: ["photosynthesis", ""] } });
  });
});
