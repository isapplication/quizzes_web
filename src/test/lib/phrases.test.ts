import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lockedText } from "../../lib/avatarItems";
import { challengeText, monthLabel } from "../../lib/challenge";
import { CHARACTERS } from "../../lib/characters";
import { worldLine, type Scene } from "../../lib/classWorld";
import { SOLO_GAMES } from "../../lib/goals";
import { LOCALES } from "../../lib/i18n";
import { type League, placeLine } from "../../lib/league";
import { levelLine } from "../../lib/levels";
import { words as PHRASES } from "../../lib/words/fr";
import { english, sayIn } from "../../lib/say";
import { streakLine } from "../../lib/streak";

const places = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();
const CARDS = ["StreakBadge", "LevelCard", "DueReviewShelf", "ClassLeagueCard", "ClassWorldCard", "LearnPath", "MyGoals", "SoloArcade",
  "MyAnswerReview", "MyChallenge", "MyAvatar"];

describe("the words inside the student home cards", () => {
  it("fills the same places in every language", async () => {
    for (const code of ["fr", "zh", "pt", "es", "ar"]) {
      const { words } = await import("../../lib/words/" + code + ".ts") as { words: Record<string, string> };
      expect(Object.keys(words), code).toEqual(Object.keys(PHRASES));
      for (const [en, text] of Object.entries(words)) {
        // English says "1 day" or "3 days"; the others say the number alone, so they need no plural.
        expect(places(text), code + ": " + en + " → " + text).toBe(places(en.replace("{days}", "{n}")));
        expect(text.trim(), en).not.toBe("");
      }
    }
  });

  it("speaks every language on the menu", () => {
    for (const l of LOCALES) if (l.code !== "en") expect(sayIn(l.code)("Show the numbers"), l.code).not.toBe("Show the numbers");
  });

  it("knows every message a card can show when something goes wrong", () => {
    for (const card of CARDS) {
      const src = readFileSync("src/components/" + card + ".tsx", "utf8");
      const problems = [...src.matchAll(/"((?:Quiz could not|Type the) [^"]+)"/g)].map((m) => m[1]);
      for (const p of problems) if (!p.includes("change the picture")) expect(Object.hasOwn(PHRASES, p), card + ": " + p).toBe(true);
    }
  });

  it("knows the names the API and the picture lists send", () => {
    for (const name of [...CHARACTERS.map((c) => c.name), ...SOLO_GAMES.map((g) => g.label)]) expect(Object.hasOwn(PHRASES, name), name).toBe(true);
    const fr = sayIn("fr");
    expect(fr.known("Bare ground")).toBe("Sol nu");
    expect(fr.known("Our school's own month")).toBe("Our school's own month");
    expect(fr.known("A league needs at least 3 classes of grade 8 with 5 or more students each."))
      .toBe("Une ligue demande au moins 3 classes de niveau 8 avec 5 élèves ou plus chacune.");
    expect(english.known("Bare ground")).toBe("Bare ground");
  });

  it("says whole sentences, with dates in the same language", () => {
    const pt = sayIn("pt");
    expect(streakLine({ current: 3, longest: 5 }, pt)).toBe("Dias seguidos jogando: 3.");
    expect(streakLine({ current: 1, longest: 1 })).toBe("Played 1 day in a row — your best streak yet!");
    expect(challengeText({ month: "2026-12", name: "x", goal: 50, answered: 5, done: false, earned: [] }, pt)).toContain("Faltam 45");
    expect(monthLabel("2026-12", sayIn("es"))).toBe("diciembre de 2026");
    expect(monthLabel("2026-12")).toBe("December 2026");
    expect(levelLine({ xp: 25, level: 1, xpIntoLevel: 25, xpForLevel: 100, xpToNext: 75, percentToNext: 25, rewardType: "xp", stickers: [], answers: 5, top: false }, sayIn("zh")))
      .toBe("再得 75 XP 即可升到 2 级。");
    expect(lockedText({ key: "SPROUT", name: "Sprout", how: "Reach level 2.", unlocked: false }, sayIn("es"))).toBe("Brote: Llega al nivel 2.");
    const scene: Scene = { code: "8B", name: "8B", level: 1, stage: "Bare ground", perStudent: 4, progress: 40, nextName: "First sprouts", nextAt: 10, students: 5, answers: 20 };
    expect(worldLine(scene, sayIn("fr"))).toBe("8B : Sol nu. Encore 6 questions par élève pour atteindre : Premières pousses.");
    const league: League = { grade: 8, days: 7, minStudents: 5, minClasses: 3, standings: [], note: null, season: "2026-11", current: false,
      mine: { rank: 2, code: "8B", name: "8B", students: 20, score: 4.5 } };
    expect(placeLine(league, undefined, sayIn("fr"))).toBe("Ta classe est 2 parmi les classes de niveau 8, avec 4.5 questions répondues par élève en novembre 2026.");
  });
});
