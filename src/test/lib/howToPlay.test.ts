import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ARCADE_GAMES } from "../../lib/arcade";
import { CONFIDENCE_PRESET } from "../../lib/confidencePreset";
import { arcadeHowTo, arcadeScenes, CLASS_ESCAPE_HELP, CLASS_ESCAPE_HOW, classEscapeScenes, CUBE_LINES_HELP, CUBE_LINES_HOW, cubeLinesScenes, HOW_TO_PLAY, MAP_TEAMS_HELP, MAP_TEAMS_HOW, mapTeamsScenes, howToPlayGame, PICTURE_REVEAL_HELP, PICTURE_REVEAL_HOW, pictureRevealScenes, RACE_FINISH_HELP, TOWER_TEAMS_HELP, TOWER_TEAMS_HOW, towerTeamsScenes, GLOBE_TREK_HELP, GLOBE_TREK_HOW, globeTrekScenes } from "../../lib/howToPlay";
import { PRESENTATION_PRESET } from "../../lib/presentationPreset";
import { raceAllowed } from "../../lib/raceFinish";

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

  it("tells Cube Lines and Tower alone in their own words, with no build break in them", () => {
    for (const [game, piece] of [["CUBE", "bead"], ["TOWER", "block"]] as const) {
      const how = arcadeHowTo(game, 5);
      const scenes = arcadeScenes(game, 5);
      expect(how.teacher).toHaveLength(4);
      expect(how.students).toContain(piece);
      expect(scenes.map((s) => s.kind)).toEqual(["join", "question", "result", "end"]);
      const told = [...how.teacher, how.students, how.tip, ...scenes.flatMap((s) => [s.title, s.teacher, s.student ?? ""])].join(" ");
      expect(told).not.toMatch(/build break|water|opponent|\bwins?\b/i);
      expect(told).toContain("never take anything away");
    }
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

/*
 * The rule at the top of howToPlay.ts: a new way of playing ships with its own "how to play", its own moments, and a
 * place on "Every way to play" (/teacher/how-to-play), where a teacher can try it before a class sees it. These are the
 * newest four. The quiz cube loader is not a way of playing — it is the loading picture — so it needs no note.
 */
describe("the newest ways to play each carry their own how-to-play", () => {
  const page = readFileSync("src/app/teacher/how-to-play/page.tsx", "utf8");

  it.each(["TILE_BOARD", "HOW_SURE"] as const)("%s has a note, its own moments and a card on the page", (mode) => {
    const how = HOW_TO_PLAY[mode];
    expect(how.teacher.length).toBeGreaterThanOrEqual(3);
    expect(how.students.length).toBeGreaterThan(20);
    expect(how.tip.length).toBeGreaterThan(20);
    // The mode has a card of its own in GAME_MODES, which is what the page lists.
    expect(readFileSync("src/components/Stage.tsx", "utf8")).toContain('value: "' + mode + '"');
    // Every mode on the page gets its note and its demo, and a button to try it with the teacher's own quiz.
    expect(page).toContain("HOW_TO_PLAY[m.value]");
    expect(page).toContain("demoScenes(m.value)");
    expect(page).toContain("Test it yourself");
  });

  it("gives Picture reveal a note, a demo, help and a self-test of its own, since a payoff is not a mode", () => {
    expect(Object.keys(HOW_TO_PLAY)).not.toContain("PICTURE");
    expect(PICTURE_REVEAL_HOW.teacher).toHaveLength(4);
    expect(PICTURE_REVEAL_HOW.students.length).toBeGreaterThan(20);
    expect(PICTURE_REVEAL_HOW.tip.length).toBeGreaterThan(20);
    // What a teacher must know before switching it on: nobody is ranked, nothing is random, and it can be played without a finger.
    expect(PICTURE_REVEAL_HELP.points.join(" ")).toMatch(/Nobody is ranked/);
    expect(PICTURE_REVEAL_HELP.points.join(" ")).toMatch(/needs no consent/);
    expect(PICTURE_REVEAL_HELP.points.join(" ")).toMatch(/keyboard, a switch or read-aloud/);
    expect(pictureRevealScenes()).toHaveLength(4);
    // A running game with the payoff shows this note, not the plain round's.
    expect(howToPlayGame("OWN_PACE", false, "PICTURE")).toBe(PICTURE_REVEAL_HOW);
    expect(howToPlayGame("OWN_PACE", false)).toBe(HOW_TO_PLAY.OWN_PACE);
    expect(page).toContain("PICTURE_REVEAL_HELP.summary");
    expect(page).toContain("how={PICTURE_REVEAL_HOW} scenes={pictureRevealScenes()}");
    expect(page).toContain("tryPicture()");
  });

  it("gives Class escape a note, a demo, help and a self-test that can finish", () => {
    expect(Object.keys(HOW_TO_PLAY)).not.toContain("ESCAPE");
    expect(CLASS_ESCAPE_HOW.teacher).toHaveLength(4);
    expect(CLASS_ESCAPE_HOW.tip.length).toBeGreaterThan(20);
    // What a teacher must know before switching it on.
    expect(CLASS_ESCAPE_HELP.points.join(" ")).toMatch(/nobody loses/);
    expect(CLASS_ESCAPE_HELP.points.join(" ")).toMatch(/needs no consent/);
    expect(CLASS_ESCAPE_HELP.points.join(" ")).toMatch(/also written in words/);
    expect(classEscapeScenes()).toHaveLength(4);
    expect(howToPlayGame("OWN_PACE", false, "ESCAPE")).toBe(CLASS_ESCAPE_HOW);
    expect(page).toContain("CLASS_ESCAPE_HELP.summary");
    expect(page).toContain("selfTestLegs(chosen.playableCount)");
    expect(page).toContain("choose a longer quiz above to test this");
  });

  it("gives Map teams a note, a demo, help and a self-test with a student in each team", () => {
    expect(Object.keys(HOW_TO_PLAY)).not.toContain("MAP");
    expect(MAP_TEAMS_HOW.teacher).toHaveLength(4);
    expect(MAP_TEAMS_HOW.tip.length).toBeGreaterThan(20);
    // What a teacher must know before switching it on.
    expect(MAP_TEAMS_HELP.points.join(" ")).toMatch(/cells for each player/);
    expect(MAP_TEAMS_HELP.points.join(" ")).toMatch(/needs no consent/);
    expect(mapTeamsScenes()).toHaveLength(4);
    expect(howToPlayGame("OWN_PACE", false, "MAP")).toBe(MAP_TEAMS_HOW);
    expect(page).toContain("MAP_TEAMS_HELP.summary");
    expect(page).toContain("mapRequest({ ...NEW_MAP, on: true, size: \"SMALLER\" }, [], true)");
  });

  it("gives Cube Lines a note, a demo, help and a self-test with a student in each team", () => {
    expect(Object.keys(HOW_TO_PLAY)).not.toContain("CUBE");
    expect(CUBE_LINES_HOW.teacher).toHaveLength(4);
    expect(CUBE_LINES_HOW.tip.length).toBeGreaterThan(20);
    // What a teacher must know before switching it on.
    expect(CUBE_LINES_HELP.points.join(" ")).toMatch(/keyboard or a screen reader/);
    expect(CUBE_LINES_HELP.points.join(" ")).toMatch(/needs no consent/);
    expect(CUBE_LINES_HELP.points.join(" ")).toMatch(/a shape and a letter as well as a colour/);
    expect(cubeLinesScenes()).toHaveLength(4);
    expect(page).toContain("CUBE_LINES_HELP.summary");
    expect(page).toContain("cubeRequest({ ...NEW_CUBE, on: true, hints: true }, [], true)");
  });

  it("gives Globe Trek a note, a demo, help, a self-test and its globe to look at", () => {
    expect(Object.keys(HOW_TO_PLAY)).not.toContain("GLOBE");
    expect(GLOBE_TREK_HOW.teacher).toHaveLength(4);
    expect(GLOBE_TREK_HOW.tip.length).toBeGreaterThan(20);
    const page = readFileSync("src/app/teacher/how-to-play/page.tsx", "utf8");
    expect(GLOBE_TREK_HELP.points.join(" ")).toMatch(/nobody can lose/);
    expect(GLOBE_TREK_HELP.points.join(" ")).toMatch(/draws no borders/);
    expect(GLOBE_TREK_HELP.points.join(" ")).toMatch(/needs no consent/);
    expect(globeTrekScenes()).toHaveLength(4);
    expect(page).toContain("GLOBE_TREK_HELP.summary");
    expect(page).toContain("globeRequest({ ...NEW_GLOBE, on: true }, true)");
    expect(page).toContain("<TrekPreview />");
  });

  it("gives Tower teams a note, a demo, help and a self-test with a student in each team", () => {
    expect(Object.keys(HOW_TO_PLAY)).not.toContain("TOWER");
    expect(TOWER_TEAMS_HOW.teacher).toHaveLength(4);
    expect(TOWER_TEAMS_HOW.tip.length).toBeGreaterThan(20);
    // What a teacher must know before switching it on.
    expect(TOWER_TEAMS_HELP.points.join(" ")).toMatch(/Nothing falls and nothing is taken/);
    expect(TOWER_TEAMS_HELP.points.join(" ")).toMatch(/keyboard or a screen reader/);
    expect(TOWER_TEAMS_HELP.points.join(" ")).toMatch(/needs no consent/);
    expect(towerTeamsScenes()).toHaveLength(4);
    expect(page).toContain("TOWER_TEAMS_HELP.summary");
    expect(page).toContain("towerRequest({ ...NEW_TOWER, on: true, hints: true }, [], true)");
  });

  it("gives Race finish help of its own, since an ending is not a mode", () => {
    expect(Object.keys(HOW_TO_PLAY)).not.toContain("RACE");
    expect(RACE_FINISH_HELP.summary.length).toBeGreaterThan(20);
    expect(RACE_FINISH_HELP.points.length).toBeGreaterThanOrEqual(4);
    // What a teacher must know before switching it on: it is a chance result, and it changes nothing that counts.
    expect(RACE_FINISH_HELP.points.join(" ")).toMatch(/changes no points/);
    expect(RACE_FINISH_HELP.points.join(" ")).toMatch(/no winner is named/);
    expect(page).toContain("RACE_FINISH_HELP.points");
    expect(page).toContain("RACE_FINISH_HELP.summary");
  });

  it("offers Race finish where a teacher switches it on, for the three modes that may have one", () => {
    const host = readFileSync("src/components/HostGame.tsx", "utf8");
    expect(host).toContain("raceAllowed(mode)");
    for (const mode of ["CLASSIC", "TEAM", "ACCURACY"]) expect(raceAllowed(mode)).toBe(true);
    for (const mode of Object.keys(HOW_TO_PLAY).filter((m) => !["CLASSIC", "TEAM", "ACCURACY"].includes(m))) {
      expect(raceAllowed(mode), mode + " may not end with a race").toBe(false);
    }
  });
});
