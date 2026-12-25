import { describe, expect, it } from "vitest";
import { ARCADE_GAMES } from "../../lib/arcade";
import { CONFIDENCE_PRESET } from "../../lib/confidencePreset";
import { arcadeHowTo, HOW_TO_PLAY, howToPlayGame } from "../../lib/howToPlay";
import { PRESENTATION_PRESET } from "../../lib/presentationPreset";

describe("how to play", () => {
  it("has a complete note for every way a teacher can host a game", () => {
    // The nineteen modes of GameModeValue (Stage.tsx), and the two presets a teacher can also pick.
    const choices = ["CLASSIC", "TEAM", "ACCURACY", "LECTURE", "UNPLUGGED", "TILE_BOARD", "HOW_SURE", "OWN_PACE", "BUILD", "RELAY", "EXPLORE",
      "MONSTER_BRAWL", "LASER_TAG", "STRIKE_SHIELD", "CHEST_QUEST", "CODE_BREAKER", "GEM_RUSH", "FOSSIL_HUNT", "TRUST_NO_ONE",
      CONFIDENCE_PRESET.value,
      PRESENTATION_PRESET.value] as const;
    expect(Object.keys(HOW_TO_PLAY).sort()).toEqual([...choices].sort());
    for (const choice of choices) {
      const how = HOW_TO_PLAY[choice];
      expect(how.teacher.length, choice).toBeGreaterThanOrEqual(3);
      expect(how.teacher.length, choice).toBeLessThanOrEqual(4);
      expect(new Set(how.teacher).size, choice + " repeats a step").toBe(how.teacher.length);
      expect(how.students.length, choice).toBeGreaterThan(20);
      expect(how.tip.length, choice).toBeGreaterThan(20);
    }
  });

  it("picks a running game's note from its mode and its Confidence option", () => {
    expect(howToPlayGame("CLASSIC", true)).toBe(HOW_TO_PLAY.CONFIDENCE);
    expect(howToPlayGame("TEAM", true)).toBe(HOW_TO_PLAY.TEAM);
    expect(howToPlayGame("SOMETHING_NEW", false)).toBe(HOW_TO_PLAY.CLASSIC);
  });

  it("puts each arcade game's own words and the chosen build break into its note", () => {
    for (const game of ARCADE_GAMES) {
      const how = arcadeHowTo(game, 5);
      expect(how.teacher).toHaveLength(4);
      expect(how.students).toContain("every 5 questions");
    }
    expect(arcadeHowTo("PEARL_DIVE", 3).students).toContain("pearls");
    expect(arcadeHowTo("CARAVAN", 3).students).toContain("supplies");
    expect(arcadeHowTo("OASIS", 3).students).toContain("water");
  });
});

describe("the demo of a game", () => {
  it("shows the same four moments for every mode, each with a line for the teacher", async () => {
    const { demoScenes, arcadeScenes, HOW_TO_PLAY: notes } = await import("../../lib/howToPlay");
    for (const choice of Object.keys(notes) as (keyof typeof notes)[]) {
      const scenes = demoScenes(choice);
      expect(scenes.map((s) => s.kind), choice).toEqual(["join", "question", "result", "end"]);
      scenes.forEach((s) => expect(s.teacher.length, choice + " " + s.kind).toBeGreaterThan(20));
    }
    expect(demoScenes("UNPLUGGED").every((s) => s.student === null)).toBe(true);
    expect(demoScenes("TILE_BOARD").every((s) => s.student === null)).toBe(true);
    expect(demoScenes("CLASSIC").every((s) => s.student !== null)).toBe(true);
    expect(demoScenes("TEAM")[0].teacher).toBe(demoScenes("CLASSIC")[0].teacher);
    expect(arcadeScenes("PEARL_DIVE", 5)[2].student).toContain("every 5 questions");
  });

  it("gives every mode but Classic its own moments, so a new mode can't show a Classic demo", async () => {
    const { demoScenes, HOW_TO_PLAY: notes } = await import("../../lib/howToPlay");
    const classic = demoScenes("CLASSIC");
    for (const choice of (Object.keys(notes) as (keyof typeof notes)[]).filter((c) => c !== "CLASSIC")) {
      const scenes = demoScenes(choice);
      const same = scenes.every((s, i) => s.teacher === classic[i].teacher && s.student === classic[i].student
        && s.title === classic[i].title);
      expect(same, choice + " has no moments of its own: add it to SCENE_CHANGES").toBe(false);
    }
  });
});
