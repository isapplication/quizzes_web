import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GAME_WORDS } from "../../lib/arcade";
import { draftTypes, type GameFit, gradesText, inFitOrder, typesThatFit } from "../../lib/gameFit";
import { HOW_TO_PLAY } from "../../lib/howToPlay";
import type { QType } from "../../lib/questionTypes";
import { words as arabic } from "../../lib/words/staff/ar";
import { words as spanish } from "../../lib/words/staff/es";
import { words as french } from "../../lib/words/staff/fr";
import { words as portuguese } from "../../lib/words/staff/pt";
import { words as chinese } from "../../lib/words/staff/zh";

/** The server's map (services/api/src/main/resources/game-fit.json), copied here: the web can't read the other repository. */
interface Place { why: string }
interface Entry { game: string; bands?: Record<string, Place>; areas?: Record<string, Place> }
const FIT = JSON.parse(readFileSync(new URL("../game-fit.json", import.meta.url), "utf8")) as { games: Entry[] };

describe("the fit map in the web app", () => {
  it("has an entry for every way of playing the web offers", () => {
    const games = FIT.games.map((g) => g.game);
    // The help is keyed by the same names as the cards; the four switches have none of their own.
    for (const game of [...Object.keys(HOW_TO_PLAY), ...Object.keys(GAME_WORDS), "PICTURE", "ESCAPE", "MAP", "RACE_FINISH"]) {
      expect(games, game).toContain(game);
    }
  });

  it("says every reason in every language", () => {
    const reasons = FIT.games.flatMap((g) => [...Object.values(g.bands ?? {}), ...Object.values(g.areas ?? {})]).map((p) => p.why);
    expect(reasons.length).toBeGreaterThan(40);
    for (const words of [arabic, spanish, french, portuguese, chinese] as Record<string, string>[]) {
      for (const why of reasons) expect(words[why], why).toBeTruthy();
    }
  });
});

describe("gradesText", () => {
  it("says the grades a game suits in one short line", () => {
    expect(gradesText(3, 8)).toBe("Best for grades 3 to 8");
    expect(gradesText(0, 8)).toBe("Best for kindergarten to grade 8");
    expect(gradesText(0, 12)).toBe("Good for every grade");
  });
});

describe("inFitOrder", () => {
  const cards = ["CLASSIC", "CONFIDENCE", "TEAM"].map((value) => ({ value }));

  it("puts the games for other grades last and leaves none out", () => {
    expect(inFitOrder(cards, ["CONFIDENCE", "NOT_KNOWN_HERE"]).map((c) => c.value)).toEqual(["CLASSIC", "TEAM", "CONFIDENCE"]);
  });

  it("keeps the usual order without suggestions", () => {
    expect(inFitOrder(cards, [])).toEqual(cards);
  });
});

describe("the question types that suit a course", () => {
  const areas: Record<string, QType[]> = { Science: ["LABEL_DIAGRAM", "CATEGORISE", "PUZZLE", "SLIDER", "QUIZ"], Other: ["QUIZ", "SLIDER"] };
  const FIT_READ: GameFit = { games: {}, defaults: null, types: { "K-2": areas, "3-5": areas, "6-8": areas, "9-12": areas } };

  it("are the first four of the course, or of the grade without a subject", () => {
    expect(typesThatFit({ grade: 6, subject: "Science" }, FIT_READ)).toEqual(["LABEL_DIAGRAM", "CATEGORISE", "PUZZLE", "SLIDER"]);
    expect(typesThatFit({ grade: 6, subject: "Astronomy club" }, FIT_READ)).toEqual(["QUIZ", "SLIDER"]);
    expect(typesThatFit({ grade: 6, subject: "Science" }, null)).toEqual([]);
    expect(typesThatFit({ grade: 6, subject: "Science" }, { ...FIT_READ, types: null })).toEqual([]);
  });

  it("are ticked in AI Studio beside multiple choice, only where it can draft them", () => {
    const allowed = ["QUIZ", "TRUE_FALSE", "SLIDER", "PUZZLE", "CATEGORISE"] as const;
    expect(draftTypes({ grade: 6, subject: "Science" }, allowed, FIT_READ)).toEqual(["QUIZ", "SLIDER", "PUZZLE", "CATEGORISE"]);
    expect(draftTypes({ grade: 6, subject: "Other" }, allowed, FIT_READ)).toBeNull();
    expect(draftTypes({ grade: 6, subject: "" }, allowed, FIT_READ)).toBeNull();
    expect(draftTypes({ grade: 6, subject: "Science" }, allowed, null)).toBeNull();
  });
});
