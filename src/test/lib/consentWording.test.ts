import { readFileSync } from "node:fs";
import { join } from "node:path";
import { consentCategory } from "@/lib/consentGames";
import { describe, expect, it } from "vitest";

/**
 * Staff record a parent's yes; a student old enough at their school says yes on /choices, and any student takes a yes back
 * there (GameConsentController). The public page must say the same, no more and no less.
 */
describe("how consent works on the public games page", () => {
  const page = readFileSync(join(process.cwd(), "src/app/(public)/games/page.tsx"), "utf8");

  it("says who records a parent's yes and who may say yes themselves", () => {
    expect(page).toContain("a teacher or school admin records it for each student");
    expect(page).toContain("From a grade the school chooses, students can say yes themselves on their home page");
  });

  it("says how a yes is taken back", () => {
    expect(page).toContain("a student takes their yes back on their home page");
    expect(page).toContain("a teacher or school admin removes it");
  });

  it("does not promise a screen for parents, or an answer kept in the profile", () => {
    expect(page).not.toMatch(/parents? (can )?(sign|log) in|withdraw consent from their profile/i);
  });

  it("names every game a yes covers, on the public page and to the staff who record it", () => {
    const page = readFileSync("src/app/(public)/games/page.tsx", "utf8");
    for (const value of ["COMBAT", "TAKE", "DEDUCTION"] as const) {
      const shown = [...page.matchAll(new RegExp('name: "([^"]+)", cat: "' + value + '"', "g"))].map((m) => m[1]);
      expect(consentCategory(value).games, value).toEqual(shown);
    }
    // Each Combat game works its own way, so the description explains every one.
    for (const game of consentCategory("COMBAT").games) expect(consentCategory("COMBAT").about).toContain(game);
  });
});
