import { describe, expect, it } from "vitest";
import { dirOf, LOCALES, missingKeys, parseLocale, translate } from "../../lib/i18n";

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
});
