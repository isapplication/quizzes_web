import { describe, expect, it } from "vitest";
import { answerKeyOf, partsLabel, startsPassage } from "../../lib/library";
import { keyText } from "../../lib/questionTypes";

describe("partsLabel", () => {
  it("counts a quiz's questions, an activity's rounds and a set's cards", () => {
    expect(partsLabel({ format: null, questionCount: 8 })).toBe("8 questions");
    expect(partsLabel({ format: "MATCH", questionCount: 3 })).toBe("3 rounds");
    expect(partsLabel({ format: "ORDER", questionCount: 1 })).toBe("1 round");
    expect(partsLabel({ format: "CARDS", questionCount: 8 })).toBe("8 cards");
  });

  it("says how many slides are between a quiz's questions, apart from the questions", () => {
    expect(partsLabel({ format: null, questionCount: 10, slideCount: 1 })).toBe("10 questions · 1 slide");
    expect(partsLabel({ format: null, questionCount: 8, slideCount: 3 })).toBe("8 questions · 3 slides");
    expect(partsLabel({ format: null, questionCount: 8, slideCount: 0 })).toBe("8 questions");
  });
});

describe("answerKeyOf", () => {
  it("names the category of every sorted item, so the preview shows the answer", () => {
    const key = answerKeyOf({ payload: { categoryLabels: ["Curved", "Flat"], items: ["Cone", "Cube", "Can"], correctCategory: { 0: 0, 1: 1, 2: 0 } } });
    expect(keyText("CATEGORISE", key, [], [])).toBe("Curved: Cone, Can · Flat: Cube");
  });

  it("leaves every other answer key as it is", () => {
    const payload = { accept: ["mode"] };
    expect(answerKeyOf({ payload })).toBe(payload);
    expect(answerKeyOf({ payload: null })).toBeNull();
  });
});

describe("startsPassage", () => {
  const about = (text?: string) => ({ payload: text ? { passage: { title: "A case", text } } : null });

  it("shows a text above the first question about it only", () => {
    const questions = [about("One"), about("One"), about(), about("One"), about("Two")];
    expect(questions.map((_, place) => startsPassage(questions, place))).toEqual([true, false, false, true, true]);
  });
});
