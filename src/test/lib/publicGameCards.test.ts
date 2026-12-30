import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** No consent game has a student act against a classmate (consent-gated-games-plan.md C2 to C6), so no public page may say one does. */
describe("the consent games on the public pages", () => {
  const games = readFileSync("src/app/(public)/games/page.tsx", "utf8");
  const cards = [...games.matchAll(/\{ name: "([^"]+)", cat: "\w+", text: "([^"]+)"(?:, mode: "\w+")? \}/g)].map((m) => ({ name: m[1], text: m[2] }));

  it("lists all eight by the names the app uses", () => {
    expect(cards.map((c) => c.name)).toEqual(["Monster Brawl", "Laser Tag", "Strike and Shield", "Chest Quest", "Code Breaker",
      "Gem Rush", "Fossil Hunt", "Trust No One"]);
  });

  it("never says a student targets, robs or knocks out another", () => {
    for (const text of [...cards.map((c) => c.text), readFileSync("src/app/(public)/compare/page.tsx", "utf8")]) {
      expect(text).not.toMatch(/\bsteal|\braid|\brival|\bopponent|last \w+ standing|someone else/i);
    }
  });

  it("says a take reaches the whole class", () => {
    for (const n of ["Chest Quest", "Code Breaker", "Gem Rush"]) expect(cards.find((c) => c.name === n)?.text, n).toContain("the whole class");
  });
});
