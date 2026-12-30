import { describe, expect, it } from "vitest";
import { listLine, type Marked, MAX_RETURNS, type MyWordList, type Round, type Step, stepsOf, voiceFor, withAnswers, withMissed, withoutListening } from "@/lib/wordPractice";

const match: Round = { task: "MATCH", prompts: [{ wordId: "a", word: "casa" }, { wordId: "b", word: "sol" }], meanings: ["sun", "house"] };
const listen: Round = { task: "LISTEN", prompts: [{ wordId: "c", audioUrl: "/x" }], meanings: ["dog", "cat"] };
const hearAndSpell: Round = { task: "SPELL", prompts: [{ wordId: "d", audioUrl: "/y", tiles: ["o", "s"] }], meanings: [] };
const spell: Round = { task: "SPELL", prompts: [{ wordId: "e", meaning: "bread", tiles: ["n", "a", "p"] }], meanings: [] };
const steps = stepsOf({ title: "", language: { code: "es", rightToLeft: false, extraLetters: [] }, meaningLanguage: "en", tilesFirst: true,
  newWords: [{ wordId: "a", word: "casa", meaning: "house" }], rounds: [match, listen, hearAndSpell, spell] });
const marked = (wordId: string, result: Marked["result"]): Marked => ({ wordId, result, word: "", meaning: "", counted: true });

describe("a practice session", () => {
  it("shows new words first, then asks", () => {
    expect(steps.map((s) => s.kind)).toEqual(["meet", "round", "round", "round", "round"]);
  });

  it("asks a missed word again at the end, but not an almost right one, and not for ever", () => {
    let all: Step[] = withMissed(steps, steps[1], [marked("a", "ALMOST"), marked("b", "WRONG")]);
    expect(all).toHaveLength(steps.length + 1);
    expect(all.at(-1)).toMatchObject({ turn: 1, round: { prompts: [{ wordId: "b" }], meanings: ["sun", "house"] } });
    for (let i = 0; i < 5; i++) all = withMissed(all, all.at(-1)!, [marked("b", "WRONG")]);
    expect(all).toHaveLength(steps.length + MAX_RETURNS);
    expect(withMissed(steps, steps[1], [marked("a", "RIGHT")])).toBe(steps);
  });

  it("tells a word as missed when any answer to it was, whatever came before or after", () => {
    let results = withAnswers(new Map(), [marked("a", "RIGHT"), marked("b", "WRONG"), marked("c", "RIGHT")]);
    results = withAnswers(results, [marked("a", "WRONG"), marked("b", "RIGHT"), marked("c", "RIGHT")]);
    expect([...results.values()].map((m) => m.result)).toEqual(["WRONG", "WRONG", "RIGHT"]);
  });

  it("leaves out everything to be heard once listening is off", () => {
    expect(withoutListening(steps, 2, [])).toEqual([steps[0], steps[1], steps[4]]);
  });

  it("asks a student who cannot listen to spell the word instead", () => {
    const silently: Round = { task: "SPELL", prompts: [{ wordId: "c", meaning: "dog", tiles: ["o", "g", "d"] }], meanings: [] };
    const silent = withoutListening(steps, 2, [match, silently]);
    expect(silent).toEqual([steps[0], steps[1], { kind: "round", round: silently, turn: 0 }, steps[4]]);
    expect(withoutListening(steps, 3, [silently])[2]).toBe(steps[2]);
  });
});

describe("the voice", () => {
  const voices = [{ lang: "en-US", localService: true }, { lang: "fr-FR", localService: false }, { lang: "fr_CA", localService: true }];
  it("is one of the language, kept on the device if possible, and never another language's", () => {
    expect(voiceFor(voices, "fr")).toBe(voices[2]);
    expect(voiceFor(voices, "es")).toBeNull();
    expect(voiceFor([{ lang: "est-EE" }], "es")).toBeNull();
  });
});

describe("a list's line", () => {
  const now = new Date(2026, 0, 5, 20);
  const list: MyWordList = { wordListId: "1", title: "", language: "es", meaningLanguage: "en", words: 6, due: 0, newWords: 2, known: 0, readyAt: new Date(2026, 0, 6, 7).toISOString() };
  it("says what to do now, or when words come back", () => {
    expect(listLine({ ...list, due: 1 }, undefined, now)).toBe("1 word to practise");
    expect(listLine(list, undefined, now)).toBe("You're up to date. Words come back tomorrow.");
    expect(listLine({ ...list, newWords: 6 }, undefined, now)).toBe("6 new words");
    expect(listLine({ ...list, newWords: 0, known: 6 }, undefined, now)).toBe("You know every word in this list.");
  });
});
