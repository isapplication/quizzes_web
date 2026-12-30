import { describe, expect, it } from "vitest";
import { draftOf, languageName, MAX_WORDS, newRow, readPasted, rowProblem, sameMeaning } from "@/lib/wordLists";

describe("pasting words", () => {
  it("reads a comma or two spreadsheet columns, and keeps commas inside the meaning", () => {
    const { rows, unread } = readPasted("casa, house, home\nel perro\tdog\t\r\n\nقطة، cat", []);
    expect(rows.map((r) => [r.word, r.meaning])).toEqual([["casa", "house, home"], ["el perro", "dog"], ["قطة", "cat"]]);
    expect(unread).toEqual([]);
  });

  it("lists the lines it cannot read, with the reason, and uses the others", () => {
    const { rows, unread } = readPasted("casa, house\nperro\n, cat\nCasa, House\n" + "a".repeat(61) + ", long", [newRow("sol", "sun")]);
    expect(rows).toHaveLength(1);
    expect(unread.map((u) => [u.line, u.reason])).toEqual([
      [2, "Put a comma between the word and its meaning."], [3, "Put a comma between the word and its meaning."],
      [4, "This word is already in the list."], [5, "The word is longer than 60 characters."]]);
  });

  it("stops at a full list", () => {
    const lines = Array.from({ length: MAX_WORDS + 1 }, (_, i) => "palabra" + i + ", word " + i).join("\n");
    const { rows, unread } = readPasted(lines, []);
    expect(rows).toHaveLength(MAX_WORDS);
    expect(unread).toEqual([{ line: 201, text: "palabra200, word 200", reason: "The list is full: it holds 200 words." }]);
  });
});

describe("saving a list", () => {
  it("leaves empty rows out and splits the other spellings", () => {
    const row = { ...newRow("perro", "dog"), alsoAccept: "el perro, , un perro" };
    const draft = draftOf("Unit 1", "es", "en", [row, newRow()], ["old"]);
    expect(draft.words).toHaveLength(1);
    expect(draft.words[0].alsoAccept).toEqual(["el perro", "un perro"]);
    expect(draft.removedWordIds).toEqual(["old"]);
  });

  it("names the first row that is not finished", () => {
    expect(rowProblem([newRow("sol", "sun"), newRow(), newRow("casa", " ")])?.message).toBe("Type what “casa” means.");
    expect(rowProblem([newRow("", "house")])?.message).toBe("Type the word for “house”.");
    expect(rowProblem([{ ...newRow("a", "b"), alsoAccept: "1,2,3,4,5,6" }])?.message).toContain("up to 5");
    expect(rowProblem([newRow()])).toBeNull();
  });

  it("notices two words with one meaning", () => {
    expect(sameMeaning([newRow("carro", "car"), newRow("coche", "Car")])).toBe("Car");
    expect(sameMeaning([newRow("banco", "bank"), newRow("banco", "bench")])).toBeNull();
    const carro = { ...newRow("carro", "car"), alsoAccept: "auto, Coche" };
    expect(sameMeaning([carro, newRow("coche", "car")]), "only one accepts the other").toBe("car");
    expect(sameMeaning([carro, { ...newRow("coche", "car"), alsoAccept: "carro" }])).toBeNull();
    expect(languageName("es")).toBe("Spanish");
  });
});
