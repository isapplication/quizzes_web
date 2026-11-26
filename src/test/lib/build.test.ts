import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  announcement, blockCueTimes, blockUnits, BUILD_GOALS, buildingLabel, type BuildState, goalLinePercent, goalOutcome,
  heightPercent, lobbyLine, MAX_UNITS, parseBuild, progressText, skyBlocks, statusLine, teamAddedText, toGo,
} from "../../lib/build";

const state = (over: Partial<BuildState> = {}): BuildState => ({
  theme: "SKYLINE", goalLevel: "NORMAL", goal: 48, classTotal: 31, added: 12, scored: true, reached: false,
  teams: [
    { team: 1, name: "Falcons", added: 7, total: 23 },
    { team: 2, name: "Owls", added: 5, total: 8 },
  ],
  ...over,
});

describe("Build Together: what the screens say", () => {
  it("reads the game server's build field and ignores anything else", () => {
    expect(parseBuild(null)).toBeNull();
    expect(parseBuild("BUILD")).toBeNull();
    const b = parseBuild({ goalLevel: "HARD", goal: 51, classTotal: 15, added: 15, scored: true, reached: false,
      teams: [{ team: 1, name: "Owls", added: 10, total: 10 }, { team: 2, added: -3, total: 5 }, null] });
    expect(b?.goalLevel).toBe("HARD");
    expect(b?.teams).toHaveLength(2);
    expect(b?.teams[1]).toMatchObject({ name: "Team 2", added: 0, total: 5 });
    expect(parseBuild({ goalLevel: "IMPOSSIBLE" })?.goalLevel).toBe("NORMAL");
  });

  it("writes the status line after a round", () => {
    expect(statusLine(state())).toBe("+12 blocks this round · 17 to go");
    expect(statusLine(state({ added: 1 }))).toBe("+1 block this round · 17 to go");
    expect(statusLine(state({ added: 0 }))).toBe("No new blocks this round · 17 to go");
    expect(statusLine(state({ classTotal: 50, reached: true }))).toBe("+12 blocks this round · the class reached the goal!");
    expect(toGo(state({ classTotal: 60 }))).toBe(0);
  });

  it("announces each team and the class for screen readers", () => {
    expect(announcement(state())).toBe("Falcons added 7 blocks, 23 in all. Owls added 5 blocks, 8 in all. Class 31 of 48.");
  });

  it("labels every building with its team's name and blocks, so colour is never the only cue", () => {
    expect(buildingLabel({ team: 1, name: "Falcons", added: 0, total: 23 })).toBe("Falcons, 23 blocks");
    expect(buildingLabel({ team: 2, name: "Owls", added: 1, total: 1 })).toBe("Owls, 1 block");
    expect(progressText(state())).toBe("31 / 48");
  });

  it("celebrates the class either way at the end", () => {
    expect(goalOutcome(state({ classTotal: 50, reached: true }))).toBe("Your class reached the goal!");
    expect(goalOutcome(state({ classTotal: 42 }))).toBe("So close: 42 of 48 blocks");
  });

  it("tells a player what their team added, and never speaks of losing blocks", () => {
    expect(teamAddedText(state(), 1)).toBe("Your team added 7 blocks");
    const none = state({ teams: [{ team: 1, name: "Falcons", added: 0, total: 23 }] });
    expect(teamAddedText(none, 1)).toBe("No new blocks this time: your building stays as tall");
    expect(teamAddedText(state({ scored: false }), 1)).toBeNull();     // a poll adds nothing to say
    expect(teamAddedText(state(), 9)).toBeNull();
  });

  it("puts the goal line where the class reaches the goal on average, and scales buildings to the sky", () => {
    // 48 blocks over 2 teams: the line at 24 blocks; the sky is 25% taller (30 blocks).
    expect(skyBlocks(state())).toBe(30);
    expect(goalLinePercent(state())).toBeCloseTo(80);
    expect(heightPercent(23, state())).toBeCloseTo(76.67, 1);
    expect(heightPercent(0, state())).toBe(0);
    // A building above the sky grows the sky, so nothing is cut off.
    const tall = state({ teams: [{ team: 1, name: "Falcons", added: 10, total: 90 }, { team: 2, name: "Owls", added: 0, total: 8 }] });
    expect(skyBlocks(tall)).toBe(90);
    expect(heightPercent(90, tall)).toBe(100);
    expect(goalLinePercent(tall)).toBeLessThan(100);
  });

  it("draws at most a few dozen block units however long the game, with the new ones on top", () => {
    const b = state();
    expect(blockUnits(b.teams[0], b)).toEqual({ old: 16, fresh: 7, per: 1 });
    const long = state({ goal: 1680, teams: [{ team: 1, name: "Falcons", added: 10, total: 400 }] });
    const units = blockUnits(long.teams[0], long);
    expect(units.per).toBeGreaterThan(1);
    expect(units.old + units.fresh).toBeLessThanOrEqual(MAX_UNITS + 1);
    expect(units.fresh).toBeGreaterThanOrEqual(1);
  });

  it("spaces the block sounds over about two seconds, one per team that added blocks", () => {
    expect(blockCueTimes(state())).toEqual([0, 400]);
    expect(blockCueTimes(state({ teams: [{ team: 1, name: "A", added: 0, total: 3 }] }))).toEqual([]);
    const six = state({ teams: Array.from({ length: 6 }, (_, i) => ({ team: i + 1, name: "T" + i, added: 3, total: 3 })) });
    expect(blockCueTimes(six).at(-1)).toBeLessThanOrEqual(2000);
  });

  it("offers Easy, Normal and Hard goals, and says the goal in the lobby", () => {
    expect(BUILD_GOALS.map((g) => [g.value, g.percent])).toEqual([["EASY", 50], ["NORMAL", 70], ["HARD", 85]]);
    expect(lobbyLine(state())).toBe("Build Together · Goal: 48 blocks (Normal, 70%)");
  });
});

describe("Build Together: motion", () => {
  const css = readFileSync(new URL("../../theme/game-looks.css", import.meta.url), "utf8");
  const sky = css.slice(css.indexOf("Build Together: the Skyline theme"));
  /** The body of one `@media (prefers-reduced-motion: …)` block in the Skyline rules. */
  const media = (pref: string) => {
    const start = sky.indexOf(`@media (prefers-reduced-motion: ${pref})`);
    const close = sky.indexOf("\n}", start);
    return start < 0 ? "" : sky.slice(start, close + 2);
  };

  it("drops new blocks in only where motion is welcome", () => {
    expect(media("no-preference")).toMatch(/\.sky-block\.is-new\s*\{[^}]*animation:\s*sky-drop/);
  });

  it("only fades new blocks in with reduced motion: nothing moves", () => {
    const reduced = media("reduce");
    expect(reduced).toMatch(/\.sky-block\.is-new\s*\{[^}]*animation:\s*gl-fade/);
    expect(reduced).not.toMatch(/translate|sky-drop|scale|rotate/);
    expect(css).toMatch(/@keyframes gl-fade\s*\{\s*from\s*\{\s*opacity:\s*0;\s*\}\s*\}/);
  });

  it("never animates blocks outside those two media queries", () => {
    const outside = sky.replace(media("no-preference"), "").replace(media("reduce"), "");
    expect(outside).not.toMatch(/\.sky-block[^{]*\{[^}]*animation/);
  });
});
