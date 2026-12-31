import { describe, expect, it } from "vitest";
import { missing, toServer } from "@/lib/questionTypes";
import { SKILL_GAMES } from "@/lib/skillGames/games";
import { gradeLetter, starsFor } from "@/lib/skillGames/grade";
import { RELATED_QUESTIONS } from "@/lib/skillGames/relatedQuestions";
import { isSameLevel } from "@/lib/skillGames/ready";
import { marksIfSolvedNow } from "@/lib/skillGames/round";

describe("the five related questions of a skill game", () => {
  it("are there for every game and can be published as they are", () => {
    expect(Object.keys(RELATED_QUESTIONS).sort()).toEqual(Object.keys(SKILL_GAMES).sort());
    for (const [game, questions] of Object.entries(RELATED_QUESTIONS)) {
      expect(questions, game).toHaveLength(5);
      for (const question of questions) {
        expect(missing(question), game + ": " + question.text).toBeNull();
        expect((toServer(question).explanation ?? "").length, question.text).toBeLessThanOrEqual(160);
      }
    }
  });
});

describe("marks, letters and stars", () => {
  it("shows the marks the server will give", () => {
    expect([0, 1, 2, 3, 4, 9].map((mistakes) => marksIfSolvedNow(mistakes, 0))).toEqual([10, 8, 6, 4, 4, 4]);
    expect([2, 3, 6].map((mistakes) => marksIfSolvedNow(mistakes, 2))).toEqual([10, 8, 4]);
  });

  it("gives a letter and stars at the exact lines", () => {
    expect([100, 90, 89.9, 80, 70, 60, 59.9, 0].map(gradeLetter)).toEqual(["A", "A", "B", "B", "C", "D", null, null]);
    expect([100, 89.9, 70, 60, 59.9, 0].map(starsFor)).toEqual([5, 4, 3, 2, 1, 0]);
  });
});

describe("a saved level", () => {
  it("is still the ready level when the database gave its keys back in another order", () => {
    expect(isSameLevel({ sack: 5, left: { sacks: 1, ones: 3 } }, { left: { ones: 3, sacks: 1 }, sack: 5 })).toBe(true);
    expect(isSameLevel({ sack: 5, left: { sacks: 1, ones: 3 } }, { left: { ones: 1, sacks: 3 }, sack: 5 })).toBe(false);
    expect(isSameLevel({ hidden: ["circle", "square"] }, { hidden: ["square", "circle"] })).toBe(false);
  });
});
