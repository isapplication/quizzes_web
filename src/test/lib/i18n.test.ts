import { describe, expect, it } from "vitest";
import { dirOf, LOCALES, MESSAGES, missingKeys, parseLocale, translate } from "../../lib/i18n";

describe("interface languages", () => {
  it("has every message in every language", () => {
    for (const l of LOCALES) expect(missingKeys(l.code), l.name).toEqual([]);
  });
  it("reads a language from a stored or browser value", () => {
    expect(parseLocale("es-MX")).toBe("es");
    expect(parseLocale("AR")).toBe("ar");
    expect(parseLocale("fr")).toBeNull();
    expect(parseLocale(null)).toBeNull();
  });
  it("writes Arabic right to left and the rest left to right", () => {
    expect(dirOf("ar")).toBe("rtl");
    expect(dirOf("en")).toBe("ltr");
    expect(dirOf("hi")).toBe("ltr");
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
    for (const l of LOCALES) expect(translate(l.code, "errSave")).toContain("Quizplayo");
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
});
