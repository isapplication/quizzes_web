import { describe, expect, it } from "vitest";
import { type GameFit, newQuestion } from "../../lib/gameFit";
import { readLastChoices, rememberChoice } from "../../lib/lastChoices";

function store() {
  const kept = new Map<string, string>();
  return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); } };
}

const band = (questionSeconds: number, typedMathSeconds: number) => ({ questionSeconds, typedMathSeconds, teams: 2, hideNames: false });
const FIT: GameFit = { games: {}, types: null, defaults: { "K-2": band(60, 60), "3-5": band(30, 30), "6-8": band(20, 30), "9-12": band(20, 60) } };

describe("a teacher's last choices", () => {
  it("are kept for each teacher and each band of grades", () => {
    const kept = store();
    rememberChoice("sara", 6, { teams: 5 }, kept);
    rememberChoice("sara", 8, { hideNames: true }, kept);
    expect(readLastChoices("sara", 7, kept)).toMatchObject({ teams: 5, hideNames: true });
    expect(readLastChoices("sara", 9, kept)).toEqual({});
    expect(readLastChoices("omar", 7, kept)).toEqual({});
  });

  it("keep each question type's time apart", () => {
    const kept = store();
    rememberChoice("sara", 3, { seconds: { QUIZ: 45 } }, kept);
    rememberChoice("sara", 3, { seconds: { TRUE_FALSE: 20 } }, kept);
    expect(readLastChoices("sara", 3, kept).seconds).toEqual({ QUIZ: 45, TRUE_FALSE: 20 });
  });

  it("are empty when the browser keeps nothing or something unreadable", () => {
    expect(readLastChoices("sara", 3, null)).toEqual({});
    expect(readLastChoices("sara", 3, { getItem: () => "{oops", setItem: () => undefined })).toEqual({});
    expect(() => rememberChoice("sara", 3, { teams: 3 }, { getItem: () => null, setItem: () => { throw new Error("full"); } })).not.toThrow();
  });
});

describe("the time of a new question", () => {
  const seconds = (...asked: Parameters<typeof newQuestion>) => newQuestion(...asked).timeLimitSeconds;

  it("suits the band, and never falls under the type's usual time", () => {
    expect(seconds("QUIZ", { grade: 1, subject: "Math" }, FIT, {})).toBe(60);
    expect(seconds("QUIZ", { grade: 4, subject: "Math" }, FIT, {})).toBe(30);
    expect(seconds("QUIZ", { grade: 10, subject: "Math" }, FIT, {})).toBe(20);
    expect(seconds("TYPE_ANSWER", { grade: 10, subject: "Math" }, FIT, {})).toBe(60);
    expect(seconds("TYPE_ANSWER", { grade: 10, subject: "ELA" }, FIT, {})).toBe(30);
    expect(seconds("DRAG_WORDS", { grade: 4, subject: "ELA" }, FIT, {})).toBe(60);
  });

  it("is the teacher's own last choice when there is one", () => {
    expect(seconds("QUIZ", { grade: 1, subject: "Math" }, FIT, { seconds: { QUIZ: 10 } })).toBe(10);
    expect(seconds("SLIDER", { grade: 1, subject: "Math" }, FIT, { seconds: { QUIZ: 10 } })).toBe(60);
  });

  it("is the usual one while suggestions are off, or before the map is here", () => {
    expect(seconds("QUIZ", { grade: 1, subject: "Math" }, { ...FIT, defaults: null }, { seconds: { QUIZ: 45 } })).toBe(20);
    expect(seconds("QUIZ", { grade: 1, subject: "Math" }, null, {})).toBe(20);
  });
});
