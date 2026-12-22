import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONSENT_CATEGORIES, consentCategory, gamesList } from "../../lib/consentGames";
import { FEATURE_HELP } from "../../lib/howToPlay";

// Step 0 of items 6 to 8 (consent-gated-games-items-6-8-plan.md): the gate for two new categories. The school switch
// (/admin/consent-games) and the teacher's yes list (/teacher/game-consent) both map over CONSENT_CATEGORIES, so a
// category listed here is on both screens, in every theme.
describe("the prize packs and student profiles consent categories", () => {
  it("are listed for the school switch and the teacher's list, after the existing three", () => {
    const values = CONSENT_CATEGORIES.map((c) => c.value);
    expect(values.slice(3)).toEqual(["RANDOM_REWARD", "PROFILE"]);
    expect(consentCategory("RANDOM_REWARD").label).toBe("Prize packs and the prize wheel");
    expect(consentCategory("PROFILE").label).toBe("Student profiles");
    expect(gamesList(consentCategory("RANDOM_REWARD"))).toBe("Prize packs and the prize wheel");
  });

  it("are used by the two consent pages, which map over the whole list", () => {
    const admin = readFileSync("src/app/admin/consent-games/page.tsx", "utf8");
    const teacher = readFileSync("src/app/teacher/game-consent/page.tsx", "utf8");
    expect(admin).toContain("CONSENT_CATEGORIES.map");
    expect(teacher).toContain("CONSENT_CATEGORIES.map");
  });

  it("promise that nobody is left out and that nothing is bought", () => {
    for (const v of ["RANDOM_REWARD", "PROFILE"] as const) {
      const c = consentCategory(v);
      expect(c.withoutYes, v).toContain("still plays every question");
      expect(c.withoutYes, v).toContain("the class is never told");
    }
    expect(consentCategory("RANDOM_REWARD").about).toContain("never bought");
    expect(consentCategory("PROFILE").about).toContain("never on the open internet");
  });
});

describe("help for prize packs and student profiles", () => {
  it("has one entry for each new category, in plain and kind words", () => {
    expect(FEATURE_HELP.map((f) => f.title)).toEqual(["Prize packs and the prize wheel", "Student profiles"]);
    const rewards = FEATURE_HELP[0];
    const all = rewards.points.join(" ");
    expect(all).toContain("free");
    expect(all).toContain("earned by playing");
    expect(all).toContain("never bought");
    expect(all).toContain("Cosmetic only");
    const profiles = FEATURE_HELP[1].points.join(" ");
    expect(profiles).toContain("inside the school");
    expect(profiles).toContain("Hidden until the student chooses to share it");
  });

  it("is shown on the teacher's help page and the public games page", () => {
    expect(readFileSync("src/app/teacher/how-to-play/page.tsx", "utf8")).toContain("[...FEATURE_HELP, CHOICE_HELP].map");
    expect(readFileSync("src/app/(public)/games/page.tsx", "utf8")).toContain("FEATURE_HELP.map");
  });
});
