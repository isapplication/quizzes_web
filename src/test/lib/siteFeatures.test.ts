import { describe, expect, it } from "vitest";
import {
  ACTIVITY_NAMES,
  CONSENT_GAME_COUNT,
  FEATURE_GROUPS,
  GAME_MODE_COUNT,
  LIVE_MODES,
  QUESTION_TYPE_NAMES,
  STATS,
} from "../../lib/siteFeatures";
import { QTYPES } from "../../lib/questionTypes";
import { CONFIDENCE_MODES, GAME_MODES } from "../../components/Stage";
import { readFileSync } from "node:fs";

/**
 * The public site used to carry hand-typed counts that drifted from the code: it said six ways to play when
 * the server had eight, and sixteen question types when it had nineteen. These tests fail if that happens
 * again, so a new game mode or question type cannot ship with the home page still saying the old number.
 */
describe("the public site's feature lists", () => {
  it("names every question type the server has, once, in the server's order", () => {
    expect(QUESTION_TYPE_NAMES).toHaveLength(QTYPES.length);
    expect(new Set(QUESTION_TYPE_NAMES).size).toBe(QTYPES.length);
    expect(QUESTION_TYPE_NAMES.every((n) => n.trim() !== "")).toBe(true);
  });

  it("keeps assignment activities out of the question types", () => {
    for (const activity of ACTIVITY_NAMES) {
      expect(QUESTION_TYPE_NAMES).not.toContain(activity);
    }
  });

  it("lists every live game mode the server has, once", () => {
    const modes = LIVE_MODES.map((m) => m.mode);
    expect(new Set(modes).size).toBe(modes.length);
    expect(modes).toEqual(
      expect.arrayContaining(["CLASSIC", "TEAM", "ACCURACY", "LECTURE", "UNPLUGGED", "TILE_BOARD", "HOW_SURE", "BUILD", "RELAY", "EXPLORE"]),
    );
    expect(modes).toHaveLength(11);
  });

  it("counts every game a teacher can host, consent games included", () => {
    expect(GAME_MODE_COUNT).toBe(GAME_MODES.length);
    expect(GAME_MODE_COUNT).toBe(19);
    expect(CONSENT_GAME_COUNT).toBe(8);
  });

  it("says the rest need a yes wherever only the open modes are drawn under the full count", () => {
    for (const page of ["page.tsx", "features/page.tsx"]) {
      expect(readFileSync("src/app/(public)/" + page, "utf8"), page).toMatch(/<ModeGrid \/>\s*<ConsentModesNote \/>/);
    }
  });

  it("names the modes that take bets and power-ups, and never says every mode does", () => {
    const home = readFileSync("src/app/(public)/page.tsx", "utf8").replace(/\s+/g, " ");
    const names = CONFIDENCE_MODES.map((m) => GAME_MODES.find((g) => g.value === m)?.label);
    expect(home).toContain("In " + names.slice(0, -1).join(", ") + " and " + names.at(-1) + ": confidence bets or power-ups");
    expect(home).not.toMatch(/any mode:/i);
  });

  it("draws exactly one mode as the stand-out card", () => {
    expect(LIVE_MODES.filter((m) => m.hot)).toHaveLength(1);
  });

  it("counts the modes and the question types from the lists themselves, never by hand", () => {
    const numbers = STATS.map((s) => s.n);
    expect(numbers).toContain(String(GAME_MODE_COUNT));
    expect(numbers).toContain(String(QUESTION_TYPE_NAMES.length));
  });

  it("titles the asking group with the real number of question types", () => {
    const ask = FEATURE_GROUPS.find((g) => g.id === "ask");
    expect(ask?.title).toBe(QUESTION_TYPE_NAMES.length + " ways to ask");
  });

  it("gives every group an id of its own, a sentence and something in it", () => {
    const ids = FEATURE_GROUPS.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const group of FEATURE_GROUPS) {
      expect(group.title.trim()).not.toBe("");
      expect(group.line.trim()).not.toBe("");
      expect(group.items.length).toBeGreaterThanOrEqual(4);
      expect(group.items.every((i) => i.trim() !== "")).toBe(true);
    }
  });

  it("never names the parent company: IS Quiz is its own brand", () => {
    const everything = JSON.stringify([FEATURE_GROUPS, LIVE_MODES, STATS, QUESTION_TYPE_NAMES]);
    expect(everything).not.toMatch(/International Schooling/i);
  });
});
