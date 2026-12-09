import { describe, expect, it } from "vitest";
import { bankOf, clearGap, filledCount, noneFilled, placeWord } from "../../lib/dragWords";
import { changeType, dragWordsProblem, keyText, pickOf, toServer, blank } from "../../lib/questionTypes";

const words = ["leaves", "petals", "roots"];

describe("drag words: the player's gaps", () => {
  it("puts a bank word into an empty gap and takes it out of the bank", () => {
    const f = placeWord(noneFilled(2), 0, "roots");
    expect(f).toEqual(["roots", ""]);
    expect(bankOf(words, f)).toEqual(["leaves", "petals"]);
    expect(filledCount(f)).toBe(1);
  });

  it("sends a gap's word back to the bank when a bank word replaces it", () => {
    const f = placeWord(placeWord(noneFilled(2), 0, "roots"), 0, "petals");
    expect(f).toEqual(["petals", ""]);
    expect(bankOf(words, f)).toEqual(["leaves", "roots"]);
  });

  it("swaps two gaps when a placed word moves onto a filled gap", () => {
    const f = placeWord(["roots", "leaves"], 1, "roots");
    expect(f).toEqual(["leaves", "roots"]);
  });

  it("moves a placed word to an empty gap", () => {
    expect(placeWord(["roots", ""], 1, "roots")).toEqual(["", "roots"]);
  });

  it("empties a gap and ignores a gap that isn't there", () => {
    expect(clearGap(["roots", "leaves"], 0)).toEqual(["", "leaves"]);
    expect(placeWord(["", ""], 5, "roots")).toEqual(["", ""]);
  });
});

describe("drag words: the editor", () => {
  const text = "Plants drink through their ___ and make food in their ___.";

  it("says what is missing, in order", () => {
    expect(dragWordsProblem("No gaps.", [], [])).toMatch(/three underscores/);
    expect(dragWordsProblem(text, [["roots"], [""]], [])).toBe("Write the word for gap 2.");
    expect(dragWordsProblem(text, [["roots"], ["leaves"]], ["a", "b", "c", "d", "e"])).toMatch(/at most 4 extra words/);
    expect(dragWordsProblem(text, [["roots"], ["leaves"]], [" "])).toBe("Fill in or remove the empty extra word.");
    expect(dragWordsProblem(text, [["roots"], ["leaves"]], ["Roots"])).toBe("Make every word different, so each has one place.");
    expect(dragWordsProblem(text, [["roots"], ["leaves"]], ["petals"])).toBeNull();
  });

  it("sends one trimmed word per gap and the extras without empty ones", () => {
    const q = { ...blank("DRAG_WORDS"), text, payload: { blanks: [[" roots "], ["leaves"]], extras: ["petals", " "] } };
    expect(toServer(q).payload).toEqual({ blanks: [["roots"], ["leaves"]], extras: ["petals"] });
    expect(pickOf("DRAG_WORDS")).toBe("words");
  });

  it("keeps the gaps' words when switching from fill in the blanks", () => {
    const fill = { ...blank("FILL_BLANKS"), text, payload: { blanks: [["roots", "root"], ["leaves"]] } };
    expect(changeType(fill, "DRAG_WORDS").payload).toEqual({ blanks: [["roots"], ["leaves"]], extras: [] });
  });

  it("reads the key as the gaps' words", () => {
    expect(keyText("DRAG_WORDS", { blanks: [["roots"], ["leaves"]], extras: ["petals"] }, [], [])).toBe("1: roots · 2: leaves");
  });
});
