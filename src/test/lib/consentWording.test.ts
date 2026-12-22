import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Only school staff can record or withdraw a consent (GameConsentController), so the public page must not say otherwise. */
describe("how consent works on the public games page", () => {
  const page = readFileSync(join(process.cwd(), "src/app/(public)/games/page.tsx"), "utf8");

  it("says staff record consent and withdraw it", () => {
    expect(page).toContain("a teacher or school admin records it for each student");
    expect(page).toContain("a teacher or school admin removes the consent");
  });

  it("does not promise a consent screen students do not have", () => {
    expect(page).not.toMatch(/student gives consent|says yes or no|withdraw consent from their profile/i);
  });
});
