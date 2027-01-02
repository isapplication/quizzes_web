import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * In "How sure are we?" a team's name badge and its mark on the mountain show one colour. The general badge uses the
 * school's answer colours, this game has its own six, so the badge has to take the game's: on the phone and on the class screen.
 */
const css = readFileSync("src/theme/how-sure.css", "utf8");

describe("team colours in How sure are we?", () => {
  it.each([1, 2, 3, 4, 5, 6])("sets team %i's colour for its mark and its badge in the same rule", (team) => {
    const coloured = css.split("\n").filter((line) => line.includes(`.hs-t${team}`) && line.includes("--t:"));
    expect(coloured.length).toBe(2); // the plain colour, and the one for browsers with relative colours
    for (const rule of coloured) expect(rule).toContain(`.hs-t${team}, .hs-teams .team-${team} {`);
  });

  it("paints the badge with that colour", () => {
    expect(css).toMatch(/\.hs-teams \.team-badge \{ --team-bg: var\(--t\); \}/);
  });

  it.each(["src/components/PlayerGame.tsx", "src/components/live/HostScreen.tsx"])("is switched on in %s", (screen) => {
    expect(readFileSync(screen, "utf8")).toMatch(/<GameLook [^>]*"hs-teams"/);
  });
});
