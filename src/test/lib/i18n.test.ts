import { readFileSync } from "node:fs";
import { FEATURE_GROUPS, STATS } from "../../lib/siteFeatures";
import { describe, expect, it } from "vitest";
import { dirOf, LOCALES, MESSAGES, missingKeys, parseLocale, SERVED, servedLocales, translate } from "../../lib/i18n";

describe("interface languages", () => {
  it("has every message in every language", () => {
    for (const l of LOCALES) expect(missingKeys(l.code), l.name).toEqual([]);
  });
  it("reads a language from a stored or browser value", () => {
    expect(parseLocale("en-US")).toBe("en");
    expect(parseLocale("EN")).toBe("en");
    expect(parseLocale("de")).toBeNull();
    expect(parseLocale(null)).toBeNull();
  });
  it("writes Arabic right to left and the rest left to right", () => {
    expect(dirOf("ar")).toBe("rtl");
    expect(dirOf("en")).toBe("ltr");
    expect(dirOf("es")).toBe("ltr");
  });
  it("fills in names and keeps an unknown placeholder visible", () => {
    expect(translate("en", "playingAs", { name: "Sam" })).toBe("You're playing as Sam: your result is saved.");
    expect(translate("es", "playingAs", { name: "Sam" })).toContain("Sam");
    expect(translate("ar", "playingAs")).toContain("{name}");
  });
  it("keeps the PIN length and the number of players' characters the same in every language", () => {
    for (const l of LOCALES) expect(translate(l.code, "pinProblem")).toContain("6");
    for (const l of LOCALES) expect(translate(l.code, "nicknameHint")).toMatch(/2.*20/);
  });
  it("keeps every placeholder in every language (P23)", () => {
    const vars = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join(",");
    for (const key of Object.keys(MESSAGES.en) as (keyof typeof MESSAGES.en)[]) {
      for (const l of LOCALES) expect(vars(MESSAGES[l.code][key]), l.code + " " + key).toBe(vars(MESSAGES.en[key]));
    }
  });
  it("speaks the student's language on the assignment and home (P23)", () => {
    expect(translate("es", "questionOf", { n: "2", total: "8" })).toBe("Pregunta 2 de 8");
    expect(translate("ar", "handIn")).toBe("سلّم");
    expect(translate("hi", "nextQuestion")).toBe("अगला प्रश्न");
    for (const l of LOCALES) expect(translate(l.code, "errSave")).toContain("Quiz");
  });
  it("Part run P23 phase 2: the home page cards have a title in every language", () => {
    expect(translate("en", "monthChallenge", { name: "Reading week" })).toBe("Reading week challenge");
    expect(translate("es", "monthChallenge", { name: "Reading week" })).toBe("Reto de Reading week");
    for (const l of LOCALES) {
      expect(translate(l.code, "myCourses")).toBeTruthy();
      expect(translate(l.code, "classLeague")).toBeTruthy();
      expect(translate(l.code, "classWorld")).toBeTruthy();
      expect(translate(l.code, "mySkills")).toBeTruthy();
    }
  });
  it("Part run P23 phase 3: the live game's shared screens speak the student's language", () => {
    for (const l of LOCALES) {
      expect(translate(l.code, "joiningGame", { pin: "123 456" })).toContain("123 456");
      expect(translate(l.code, "reconnecting")).toBeTruthy();
      expect(translate(l.code, "leaveConfirm")).toBeTruthy();
      expect(translate(l.code, "youreIn")).toBeTruthy();
    }
  });
  it("Part run P25: the shared whiteboard is named in every language", () => {
    for (const l of LOCALES) expect(translate(l.code, "sharedBoard")).toBeTruthy();
  });
  it("Part run P23 phase 4: the classroom screen's own chrome speaks the teacher's language", () => {
    for (const l of LOCALES) {
      expect(translate(l.code, "hideNames")).toBeTruthy();
      expect(translate(l.code, "showNames")).toBeTruthy();
      expect(translate(l.code, "endGameBtn")).toBeTruthy();
      expect(translate(l.code, "endGameConfirm")).toBeTruthy();
      expect(translate(l.code, "backToQuizzes")).toBeTruthy();
      expect(translate(l.code, "openSharedBoard")).toBeTruthy();
    }
  });

  it("leaves no French, Chinese or Portuguese text in English by mistake", () => {
    const same: Record<string, string[]> = {
      fr: ["correct", "questionCount", "plusPoints", "pointsCount", "points", "questionsNav", "stepLabel", "prizeItem", "prizeRare"],
      zh: [], pt: ["points", "prizeItem"],
    };
    for (const [code, allowed] of Object.entries(same)) {
      const words = MESSAGES[code as "fr"];
      const left = (Object.keys(MESSAGES.en) as (keyof typeof MESSAGES.en)[]).filter((k) => words[k] === MESSAGES.en[k]);
      expect(left.filter((k) => !allowed.includes(k)), code).toEqual([]);
    }
  });

  it("starts in English, never in the browser's own language", () => {
    const hook = readFileSync("src/lib/useLocale.ts", "utf8");
    expect(hook).toContain('parseLocale(stored) ?? "en"');
    expect(hook).not.toContain("navigator");
  });

  it("serves English only for now: no menu, and a saved choice of another language falls back", () => {
    expect(LOCALES.map((l) => l.code)).toEqual(["en", "fr", "zh", "pt", "es", "ar"]);
    expect(SERVED.map((l) => l.code)).toEqual(["en"]);
    expect(parseLocale("en-GB")).toBe("en");
    for (const l of LOCALES) if (l.code !== "en") expect(parseLocale(l.code), l.code).toBeNull();
    expect(parseLocale("hi-IN")).toBeNull();
    const page = readFileSync("src/components/LanguagePicker.tsx", "utf8");
    expect(page).toContain("if (SERVED.length < 2) return null;");
  });

  it("turns on the languages the setting names, always with English, and leaves out what is not written", () => {
    expect(servedLocales(undefined).map((l) => l.code)).toEqual(["en"]);
    expect(servedLocales("fr, AR").map((l) => l.code)).toEqual(["en", "fr", "ar"]);
    expect(servedLocales("hi de").map((l) => l.code)).toEqual(["en"]);
  });

  it("is not advertised in other languages on the public site while only English is served", () => {
    expect(STATS.some((x) => x.t.startsWith("Languages"))).toBe(false);
    const site = JSON.stringify(FEATURE_GROUPS) + readFileSync("src/app/(public)/compare/page.tsx", "utf8");
    expect(site).not.toMatch(/Hindi|हिन्दी|Français|Español|العربية|right-to-left/);
  });
});
