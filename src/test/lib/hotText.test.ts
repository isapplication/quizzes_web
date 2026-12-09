import { describe, expect, it } from "vitest";
import {
  blank, hotTextParts, hotTextProblem, hotWords, hotWordsIn, keyText, missing, pickOf, toServer,
} from "../../lib/questionTypes";

const text = "The *cat* sat on the *mat* while the *dog* barked.";

describe("hot text: the passage helpers (gap 12)", () => {
  it("counts and extracts the hot words in order", () => {
    expect(hotWordsIn(text)).toBe(3);
    expect(hotWords(text)).toEqual(["cat", "mat", "dog"]);
    expect(hotWordsIn("No hot words.")).toBe(0);
    expect(hotWords("No hot words.")).toEqual([]);
  });

  it("cuts the passage at its hot words, one more part than words", () => {
    expect(hotTextParts(text)).toEqual(["The ", " sat on the ", " while the ", " barked."]);
  });
});

describe("hot text: the editor", () => {
  it("says what is missing: 2 to 6 hot words, at least one right, not all", () => {
    expect(hotTextProblem("No hot words.", [])).toMatch(/Mark 2 to 6 words/);
    expect(hotTextProblem(text, [])).toBe("Mark at least one hot word right.");
    expect(hotTextProblem(text, [0, 1, 2])).toMatch(/Leave at least one/);
    expect(hotTextProblem(text, [0, 2])).toBeNull();
  });

  it("every blank hot-text question says what to do", () => {
    expect(missing(blank("HOT_TEXT"))).toBeTruthy();
  });

  it("sends the hot words as choices, in passage order, ignoring whatever choices were typed", () => {
    const q = { ...blank("HOT_TEXT"), text, choices: ["ignored"], correctIndexes: [0, 2] };
    const wire = toServer(q);
    expect(wire.choices).toEqual(["cat", "mat", "dog"]);
    expect(wire.correctIndexes).toEqual([0, 2]);
    expect(pickOf("HOT_TEXT")).toBe("hot");
  });

  it("drops a correct index that no longer matches a hot word (the passage shrank)", () => {
    const q = { ...blank("HOT_TEXT"), text: "Only *one* word.", correctIndexes: [0, 3] };
    expect(toServer(q).correctIndexes).toEqual([0]);
  });

  it("reads the key as the right choices, same as multi-select", () => {
    expect(keyText("HOT_TEXT", {}, ["cat", "mat", "dog"], [0, 2])).toBe("cat, dog");
  });
});
