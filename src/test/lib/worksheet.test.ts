import { describe, expect, it } from "vitest";
import { letter, mixed, parts, type SheetSource, videoLine, worksheet } from "../../lib/worksheet";

const q = (type: string, extra: Partial<SheetSource> = {}): SheetSource =>
  ({ type, text: type + " question", choices: [], correctIndexes: [], payload: null, ...extra });

describe("worksheet: a quiz on paper (gap 3)", () => {
  it("numbers questions, shows slides unnumbered and leaves out picture pins", () => {
    const sheet = worksheet([q("SLIDE", { payload: { title: "Intro" } }), q("QUIZ"), q("PIN_ANSWER"), q("DROP_PIN"), q("TYPE_ANSWER")]);
    expect(sheet.leftOut).toBe(2);
    expect(sheet.items.map((it) => it.kind === "question" ? it.number : "slide")).toEqual(["slide", 1, 2]);
    expect(sheet.items[0]).toMatchObject({ kind: "slide", title: "Intro" });
    expect(sheet.items[2]).toMatchObject({ source: 4 });
  });

  it("keys choice questions by letter, every right one for a multi-select, none for a poll", () => {
    const [one, many, poll] = worksheet([
      q("QUIZ", { choices: ["Rome", "Paris", "Oslo"], correctIndexes: [1] }),
      q("MULTI_SELECT", { choices: ["2", "3", "4", "5"], correctIndexes: [2, 0] }),
      q("POLL", { choices: ["Yes", "No"] }),
    ]).items;
    expect(one).toMatchObject({ key: "B. Paris", body: { as: "choices", many: false }, instruction: "Circle one answer." });
    expect(many).toMatchObject({ key: "A. 2, C. 4", body: { as: "choices", many: true } });
    expect(poll).toMatchObject({ key: null });
  });

  it("gives typed, number, fill-in and flashcard questions a line and their key", () => {
    const [typed, slider, blanks, card] = worksheet([
      q("TYPE_ANSWER", { payload: { accept: ["Paris", "paris city"] } }),
      q("SLIDER", { payload: { min: 0, max: 100, step: 1, answer: 42, tol: 2, unit: "kg" } }),
      q("FILL_BLANKS", { text: "Plants make ___ and give off ___.", payload: { blanks: [["food", "sugar"], ["oxygen"]] } }),
      q("CARD", { payload: { back: "H2O" } }),
    ]).items;
    expect(typed).toMatchObject({ key: "Paris or paris city", body: { as: "line" } });
    expect(slider).toMatchObject({ body: { as: "line", unit: "kg", range: "between 0 and 100" } });
    expect(slider.kind === "question" && slider.key).toContain("42");
    expect(blanks).toMatchObject({ text: "", key: "1: food or sugar · 2: oxygen",
      body: { as: "blanks", parts: ["Plants make ", 1, " and give off ", 2, "."] } });
    expect(card).toMatchObject({ key: "H2O" });
  });

  it("writes out a drag-words list alphabetically, each word to use once, keyed per gap", () => {
    const [words] = worksheet([
      q("DRAG_WORDS", { text: "Plants drink through their ___ and make food in their ___.",
        payload: { blanks: [["roots"], ["leaves"]], extras: ["Petals"] } }),
    ]).items;
    expect(words).toMatchObject({ text: "", key: "1: roots · 2: leaves",
      body: { as: "blanks", parts: ["Plants drink through their ", 1, " and make food in their ", 2, "."] } });
    expect(words.kind === "question" && words.instruction).toBe(
      "Fill each gap with a word from this list, using each word once: leaves, Petals, roots.");
  });

  it("mixes puzzles, groups and matches the same way every time, keyed to what is printed", () => {
    const order = ["Seed", "Sprout", "Plant", "Flower"];
    const [puzzle, sort, match] = worksheet([
      q("PUZZLE", { text: "Grow", payload: { order } }),
      q("CATEGORISE", { text: "Sort", payload: { categories: ["Odd", "Even"],
        catItems: [{ text: "1", category: 0 }, { text: "2", category: 1 }, { text: "3", category: 0 }] } }),
      q("MATCH", { text: "Capitals", payload: { pairs: [["France", "Paris"], ["Italy", "Rome"], ["Norway", "Oslo"]] } }),
    ]).items;
    if (puzzle.kind !== "question" || puzzle.body.as !== "order") throw new Error("not a puzzle");
    expect(puzzle.body.items).not.toEqual(order);
    expect([...puzzle.body.items].sort()).toEqual([...order].sort());
    expect(puzzle.key).toBe("Seed → Sprout → Plant → Flower");
    expect(sort).toMatchObject({ key: "Odd: 1, 3 · Even: 2", body: { as: "sort", categories: ["Odd", "Even"] } });
    if (match.kind !== "question" || match.body.as !== "match") throw new Error("not a match");
    const right = match.body.right;
    expect(match.key).toBe(["Paris", "Rome", "Oslo"].map((r, i) => `${i + 1}–${letter(right.indexOf(r))}`).join(", "));
    expect(worksheet([q("PUZZLE", { text: "Grow", payload: { order } })]).items[0]).toEqual(puzzle);
  });

  it("gives opinions room to write and no key", () => {
    const [scale, open, cloud] = worksheet([
      q("SCALE", { payload: { min: 1, max: 5, lowLabel: "Not at all", highLabel: "A lot" } }), q("OPEN_ENDED"), q("WORD_CLOUD"),
    ]).items;
    expect(scale).toMatchObject({ key: null, body: { as: "scale", min: 1, max: 5, lowLabel: "Not at all" } });
    expect(open).toMatchObject({ key: null, body: { as: "lines", count: 5 } });
    expect(cloud).toMatchObject({ key: null, body: { as: "line" } });
  });
});

describe("worksheet helpers", () => {
  it("splits a sentence at its gaps, and keeps one with none whole", () => {
    expect(parts("___ is red.")).toEqual([1, " is red."]);
    expect(parts("No gaps here")).toEqual(["No gaps here"]);
  });

  it("never prints two or more items in the right order", () => {
    expect(mixed(["a", "b"], "x")).toEqual(["b", "a"]);
    expect(mixed(["only"], "x")).toEqual(["only"]);
    for (const seed of ["a", "b", "c", "d", "e"]) expect(mixed([1, 2, 3], seed)).not.toEqual([1, 2, 3]);
  });

  it("writes a line for a question's clip (gap 10), or none without one", () => {
    expect(videoLine(null)).toBeNull();
    expect(videoLine({ id: "dQw4w9WgXcQ", start: 40, end: 75 })).toBe("Watch https://youtu.be/dQw4w9WgXcQ from 0:40 to 1:15");
    expect(videoLine({ id: "dQw4w9WgXcQ", end: 30 })).toBe("Watch https://youtu.be/dQw4w9WgXcQ from 0:00 to 0:30");
    expect(videoLine({ id: "dQw4w9WgXcQ" })).toBe("Watch https://youtu.be/dQw4w9WgXcQ from 0:00");
  });
});
