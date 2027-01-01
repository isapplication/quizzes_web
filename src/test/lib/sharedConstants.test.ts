import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  BEAT_MS, COMFORTABLE_DECK, DECK_SHARE, DEFAULT_LEGS, ESCAPE_AWARDS, ESCAPE_MINUTES, GLOBE_PAYOFF, LEG_CHOICES, MAX_ADDS, MAX_ROUTE, MIN_DECK, MIN_ROUTE, PUSH_ANSWERS, RIGHT_SHARE,
  questionsNeeded, ROUTE_SHARE, SECONDS_PER_ANSWER,
} from "../../lib/classEscape";
import { CUBE_MINUTES, CUBE_PAYOFF, CUBE_TEAM_COUNTS, DEFAULT_CUBE_TEAMS, HINTS_UP_TO_GRADE, LARGE_CUBE, SMALL_CUBE, SMALL_CUBE_UP_TO } from "../../lib/cubeLines";
import { DEFAULT_TOWER_TEAMS, LARGE_FLOOR, SMALL_FLOOR, SMALL_FLOOR_UP_TO, TOWER_HINTS_UP_TO_GRADE, TOWER_KINDS, TOWER_MINUTES, TOWER_PAYOFF, TOWER_TEAM_COUNTS } from "../../lib/towerTeams";
import { GLOBE_MINUTES, MAX_STEPS, TREK_SHARE, TREK_STOPS, trekQuestions, trekSteps } from "../../lib/globeSetup";
import { TREKS } from "../../lib/globeTrek";
import { CLASS_ESCAPE_HOW, classEscapeScenes, CUBE_LINES_HOW, GLOBE_TREK_HOW, HOW_TO_PLAY, MAP_TEAMS_HOW, PICTURE_REVEAL_HOW, TOWER_TEAMS_HOW } from "../../lib/howToPlay";
import { boardEstimate, CELLS_PER_PLAYER, DEFAULT_MAP_TEAMS, MAP_MINUTES, MAP_PAYOFF, MAP_SIZES, MAP_TEAM_COUNTS, MAX_CELLS, MIN_CELLS } from "../../lib/mapTeams";
import { COUNTDOWN_MS, DRAWN, parseRaceHost, RUN_MS, SETTLE_MS } from "../../lib/raceFinish";
import {
  BRUSHES_FIRST, BRUSHES_RETURN, DEFAULT_END_QUESTION, FINISH_WINDOW_MS, FIRST_TIME_RIGHT, HEADROOM, MAX_END_QUESTION, MAX_PICTURES, MAX_SOURCE, MAX_TITLE,
  PIECE_SIZES, REPLAY_MS, SECONDS_A_QUESTION, VOTE_MS,
} from "../../lib/pictureReveal";
import { ADJUST, DEFAULT_TILES, POINTS, TILE_SIZES } from "../../lib/tileBoard";

/*
 * Numbers the game server owns and the screens repeat. A Vitest test cannot read a Java constant, so this file does
 * the next best thing: it pins the value the web source holds, beside the name of the Java constant it must equal.
 * A change to either side fails here, and the fix is to change both.
 *
 *   quiz-platform/libs/scoring/src/main/java/com/quiz/scoring/TileBoard.java
 *     POINTS, ADJUST, SIZES, DEFAULT_SIZE
 *   quiz-platform/libs/scoring/src/main/java/com/quiz/scoring/Race.java
 *     DRAWN, RUN_MS, COUNTDOWN_MS, SETTLE_MS
 *   quiz-platform/libs/scoring/src/main/java/com/quiz/scoring/Picture.java
 *     SIZES, SECONDS_A_QUESTION, FIRST_TIME_RIGHT, HEADROOM, BRUSHES_FIRST, BRUSHES_RETURN, MAX_PICTURES, VOTE_MS,
 *     FINISH_WINDOW_MS, REPLAY_MS, DEFAULT_END_QUESTION, MAX_TITLE, MAX_SOURCE, MAX_END_QUESTION
 *   quiz-platform/libs/scoring/src/main/java/com/quiz/scoring/Escape.java
 *     PUSH_ANSWERS, SECONDS_PER_ANSWER, RIGHT_SHARE, ROUTE_SHARE, MIN_ROUTE, MAX_ROUTE, DECK_SHARE, LEGS, DEFAULT_LEGS,
 *     LENGTHS, MIN_DECK, COMFORTABLE_DECK, BEAT_MS, MAX_ADDS, KNEW_MOST, PUSHED_HARDEST, KEPT_GOING
 *   quiz-platform/libs/scoring/src/main/java/com/quiz/scoring/MapBoard.java
 *     MIN_TEAMS, MAX_TEAMS, DEFAULT_TEAMS, LENGTHS, CELLS_PER_PLAYER, MIN_CELLS, MAX_CELLS, Size. Not the tiles an answer
 *     earns nor what a cell costs: the game server sends both, and the web never repeats them.
 *   quiz-platform/libs/scoring/src/main/java/com/quiz/scoring/CubeBoard.java
 *   quiz-platform/libs/scoring/src/main/java/com/quiz/scoring/Tower.java
 *   quiz-platform/libs/scoring/src/main/java/com/quiz/scoring/Globe.java
 *     MIN_TEAMS, MAX_TEAMS, DEFAULT_TEAMS, LENGTHS, SMALL, LARGE, SMALL_UP_TO, HINTS_UP_TO_GRADE. Not what a bead costs.
 */

describe("the Tile Board numbers (TileBoard.java)", () => {
  it("is worth TileBoard.POINTS in a team's first turn, and n times that in its n-th", () => {
    expect(POINTS).toBe(100);
    // The teacher's note says the same numbers in words, so it drifts as loudly as the code would.
    expect(HOW_TO_PLAY.TILE_BOARD.students).toContain("first tile is worth " + POINTS + " points");
    expect(HOW_TO_PLAY.TILE_BOARD.students).toContain("its second " + 2 * POINTS);
  });

  it("moves a team by TileBoard.ADJUST when the host presses plus or minus", () => {
    expect(ADJUST).toBe(50);
  });

  it("offers TileBoard.SIZES boards, starting on TileBoard.DEFAULT_SIZE", () => {
    expect(TILE_SIZES.map((s) => s.value)).toEqual([6, 12, 20]);
    expect(DEFAULT_TILES).toBe(12);
    expect(TILE_SIZES.some((s) => s.value === DEFAULT_TILES)).toBe(true);
  });
});

describe("the Race finish numbers (Race.java)", () => {
  it("draws Race.DRAWN competitors, and sums the rest up in one line", () => {
    expect(DRAWN).toBe(30);
  });

  it("holds the gate for Race.COUNTDOWN_MS, runs for Race.RUN_MS and settles for Race.SETTLE_MS", () => {
    expect(COUNTDOWN_MS).toBe(3000);
    expect(RUN_MS).toBe(25000);
    expect(SETTLE_MS).toBe(2000);
  });

  it("falls back to them when the host message leaves them out", () => {
    const race = parseRaceHost({ competitors: [{ id: "a", name: "Ana" }] })!;
    expect([race.countdownMs, race.runMs, race.settleMs]).toEqual([COUNTDOWN_MS, RUN_MS, SETTLE_MS]);
    // A boat with no finish time of its own is home at the end of the run, never before it.
    expect(race.competitors[0].finishMs).toBe(RUN_MS);
  });
});

describe("the Picture reveal numbers (Picture.java)", () => {
  it("offers the canvases of Picture.SIZES", () => {
    expect([...PIECE_SIZES]).toEqual([24, 60, 120]);
  });

  it("estimates with Picture.SECONDS_A_QUESTION, FIRST_TIME_RIGHT and HEADROOM, and pays BRUSHES_FIRST and BRUSHES_RETURN", () => {
    expect(SECONDS_A_QUESTION).toBe(20);
    expect(FIRST_TIME_RIGHT).toBe(0.65);
    expect(HEADROOM).toBe(0.8);
    expect(BRUSHES_FIRST).toBe(2);
    expect(BRUSHES_RETURN).toBe(1);
    // The students' note says the same numbers in words, so it drifts as loudly as the code would.
    expect(PICTURE_REVEAL_HOW.students).toContain("earns " + BRUSHES_FIRST + " brushes the first time and " + BRUSHES_RETURN + " when the question comes back");
  });

  it("votes between up to Picture.MAX_PICTURES for Picture.VOTE_MS, finishes for FINISH_WINDOW_MS and replays for REPLAY_MS", () => {
    expect(MAX_PICTURES).toBe(4);
    expect(VOTE_MS).toBe(15000);
    expect(FINISH_WINDOW_MS).toBe(120000);
    expect(REPLAY_MS).toBe(20000);
    expect(PICTURE_REVEAL_HOW.teacher.join(" ")).toContain("up to " + FINISH_WINDOW_MS / 60000 + " minutes");
  });

  it("ends on Picture.DEFAULT_END_QUESTION and keeps the teacher's lines to MAX_TITLE, MAX_SOURCE and MAX_END_QUESTION", () => {
    expect(DEFAULT_END_QUESTION).toBe("What do you notice?");
    expect([MAX_TITLE, MAX_SOURCE, MAX_END_QUESTION]).toEqual([120, 120, 160]);
  });
});

describe("the Class escape numbers (Escape.java)", () => {
  it("lays a route with Escape.SECONDS_PER_ANSWER, RIGHT_SHARE, ROUTE_SHARE, MIN_ROUTE, MAX_ROUTE and DECK_SHARE", () => {
    expect([SECONDS_PER_ANSWER, RIGHT_SHARE, ROUTE_SHARE, MIN_ROUTE, MAX_ROUTE, DECK_SHARE]).toEqual([20, 0.7, 0.8, 12, 240, 0.8]);
  });

  it("pushes for every Escape.PUSH_ANSWERS right answers, and the notes say the same", () => {
    expect(PUSH_ANSWERS).toBe(3);
    expect(CLASS_ESCAPE_HOW.students).toContain("Every " + PUSH_ANSWERS + " right answers");
  });

  it("offers Escape.LEGS and LENGTHS, and keeps back questions by MIN_DECK and COMFORTABLE_DECK", () => {
    expect([...LEG_CHOICES]).toEqual([2, 3]);
    expect(DEFAULT_LEGS).toBe(3);
    expect([...ESCAPE_MINUTES]).toEqual([3, 5, 10]);
    expect([MIN_DECK, COMFORTABLE_DECK]).toEqual([4, 11]);
    expect(CLASS_ESCAPE_HOW.teacher[0]).toContain(questionsNeeded(2) + " questions with a right answer for 2 legs and " + questionsNeeded(3) + " for 3");
  });

  it("opens a shared question for Escape.BEAT_MS, adds MAX_ADDS minutes at most, and knows the three award keys", () => {
    expect(BEAT_MS).toBe(30000);
    expect(classEscapeScenes().map((s) => s.teacher).join(" ")).toContain("for " + BEAT_MS / 1000 + " seconds");
    expect(MAX_ADDS).toBe(2);
    expect([...ESCAPE_AWARDS]).toEqual(["KNEW_MOST", "PUSHED_HARDEST", "KEPT_GOING"]);
  });
});

describe("the Map teams numbers (MapBoard.java)", () => {
  it("plays MIN_TEAMS to MAX_TEAMS teams, DEFAULT_TEAMS to begin with, for one of LENGTHS", () => {
    expect([...MAP_TEAM_COUNTS]).toEqual([2, 3, 4]);
    expect(DEFAULT_MAP_TEAMS).toBe(2);
    expect([...MAP_MINUTES]).toEqual([5, 10]);
    expect(MAP_PAYOFF).toBe("MAP");
    expect(MAP_TEAMS_HOW.teacher[0]).toContain("Choose 2, 3 or 4 teams");
    expect(MAP_TEAMS_HOW.teacher[0]).toContain(MAP_MINUTES.join(" or ") + " minutes");
  });

  it("estimates a board from CELLS_PER_PLAYER and Size, between MIN_CELLS and MAX_CELLS", () => {
    expect([CELLS_PER_PLAYER, MIN_CELLS, MAX_CELLS]).toEqual([4, 60, 240]);
    expect(MAP_SIZES).toEqual({ SMALLER: 0.7, SUGGESTED: 1, BIGGER: 1.3 });
    expect(boardEstimate(30, 4, "SUGGESTED")).toBe(124);
  });
});

describe("the Cube Lines numbers (CubeBoard.java)", () => {
  it("plays MIN_TEAMS to MAX_TEAMS teams, DEFAULT_TEAMS to begin with, for one of LENGTHS, on a SMALL or a LARGE cube", () => {
    expect([...CUBE_TEAM_COUNTS]).toEqual([2, 3, 4]);
    expect(DEFAULT_CUBE_TEAMS).toBe(2);
    expect([...CUBE_MINUTES]).toEqual([5, 10]);
    expect(CUBE_PAYOFF).toBe("CUBE");
    expect([SMALL_CUBE, LARGE_CUBE, SMALL_CUBE_UP_TO, HINTS_UP_TO_GRADE]).toEqual([4, 5, 12, 5]);
    expect(CUBE_LINES_HOW.teacher[0]).toContain("Choose 2, 3 or 4 teams");
    expect(CUBE_LINES_HOW.teacher[0]).toContain(CUBE_MINUTES.join(" or ") + " minutes");
  });
});

describe("the Globe Trek numbers (Globe.java)", () => {
  it("offers Globe.LENGTHS and every Globe.Route with its stops, and knows the payoff by the server's name", () => {
    expect([...GLOBE_MINUTES]).toEqual([5, 10]);
    expect(TREK_STOPS).toEqual({ OCEAN: 5, RIVERS: 6, SILK_ROAD: 5 });
    expect(Object.fromEntries(TREKS.map((t) => [t.code, t.stops.length]))).toEqual(TREK_STOPS);
    expect(GLOBE_PAYOFF).toBe("GLOBE");
    expect(GLOBE_TREK_HOW.teacher[0]).toContain(GLOBE_MINUTES.join(" or ") + " minutes");
    expect(GLOBE_TREK_HOW.teacher[0]).toContain("needs 9 or 10 questions");
    expect([trekQuestions("OCEAN"), trekQuestions("RIVERS"), trekQuestions("SILK_ROAD")]).toEqual([9, 10, 9]);
  });

  it("guesses the steps with Globe.ROUTE_SHARE and Globe.MAX_ROUTE, as GlobeTest lays them", () => {
    expect([TREK_SHARE, MAX_STEPS]).toEqual([0.6, 1_200]);
    expect([trekSteps(25, 300, 30, 5), trekSteps(1, 600, 4, 5), trekSteps(500, 600, 100, 6)]).toEqual([158, 5, 1_200]);
  });
});

describe("the Tower teams numbers (Tower.java)", () => {
  it("plays MIN_TEAMS to MAX_TEAMS teams, DEFAULT_TEAMS to begin with, for one of LENGTHS, on SMALL or LARGE floors of KINDS kinds", () => {
    expect([...TOWER_TEAM_COUNTS]).toEqual([2, 3, 4]);
    expect(DEFAULT_TOWER_TEAMS).toBe(2);
    expect([...TOWER_MINUTES]).toEqual([5, 10]);
    expect(TOWER_PAYOFF).toBe("TOWER");
    expect([SMALL_FLOOR, LARGE_FLOOR, SMALL_FLOOR_UP_TO, TOWER_KINDS.length, TOWER_HINTS_UP_TO_GRADE]).toEqual([2, 3, 4, 3, 5]);
    expect(TOWER_TEAMS_HOW.teacher[0]).toContain("Choose 2, 3 or 4 teams");
    expect(TOWER_TEAMS_HOW.teacher[0]).toContain(TOWER_MINUTES.join(" or ") + " minutes");
  });
});

describe("where the shared numbers are written down", () => {
  /** One place each: a second copy is how the two repos drift apart without anything failing. */
  it("keeps each number in its own feature file and nowhere else in the web source", () => {
    const tile = readFileSync("src/lib/tileBoard.ts", "utf8");
    const race = readFileSync("src/lib/raceFinish.ts", "utf8");
    for (const [file, text, names] of [
      ["tileBoard.ts", tile, ["TileBoard.POINTS", "TileBoard.ADJUST", "TileBoard.SIZES", "TileBoard.DEFAULT_SIZE"]],
      ["raceFinish.ts", race, ["Race.DRAWN", "Race.COUNTDOWN_MS", "Race.RUN_MS", "Race.SETTLE_MS"]],
      ["pictureReveal.ts", readFileSync("src/lib/pictureReveal.ts", "utf8"), ["Picture.SIZES", "Picture.SECONDS_A_QUESTION", "Picture.FIRST_TIME_RIGHT",
        "Picture.HEADROOM", "Picture.BRUSHES_FIRST", "Picture.BRUSHES_RETURN", "Picture.MAX_PICTURES", "Picture.VOTE_MS", "Picture.FINISH_WINDOW_MS",
        "Picture.REPLAY_MS", "Picture.DEFAULT_END_QUESTION", "Picture.MAX_TITLE", "Picture.MAX_SOURCE", "Picture.MAX_END_QUESTION"]],
      ["classEscape.ts", readFileSync("src/lib/classEscape.ts", "utf8"), ["Escape.PUSH_ANSWERS", "Escape.SECONDS_PER_ANSWER", "Escape.RIGHT_SHARE", "Escape.ROUTE_SHARE",
        "Escape.MIN_ROUTE", "Escape.MAX_ROUTE", "Escape.DECK_SHARE", "Escape.LEGS", "Escape.DEFAULT_LEGS", "Escape.LENGTHS", "Escape.MIN_DECK", "Escape.COMFORTABLE_DECK",
        "Escape.BEAT_MS", "Escape.MAX_ADDS", "Escape.KNEW_MOST", "Escape.PUSHED_HARDEST", "Escape.KEPT_GOING"]],
      ["mapTeams.ts", readFileSync("src/lib/mapTeams.ts", "utf8"), ["Payoff.MAP", "MapBoard.MIN_TEAMS", "MapBoard.MAX_TEAMS", "MapBoard.DEFAULT_TEAMS", "MapBoard.LENGTHS",
        "MapBoard.CELLS_PER_PLAYER", "MapBoard.MIN_CELLS", "MapBoard.MAX_CELLS", "MapBoard.Size"]],
      ["cubeLines.ts", readFileSync("src/lib/cubeLines.ts", "utf8"), ["Payoff.CUBE", "CubeBoard.MIN_TEAMS", "CubeBoard.MAX_TEAMS", "CubeBoard.DEFAULT_TEAMS", "CubeBoard.LENGTHS",
        "CubeBoard.SMALL", "CubeBoard.LARGE", "CubeBoard.SMALL_UP_TO", "CubeBoard.HINTS_UP_TO_GRADE"]],
      ["globeSetup.ts", readFileSync("src/lib/globeSetup.ts", "utf8"), ["Globe.Route", "Globe.LENGTHS", "Globe.ROUTE_SHARE", "Globe.MAX_ROUTE", "Globe.questionsNeeded", "Globe.steps"]],
      ["towerTeams.ts", readFileSync("src/lib/towerTeams.ts", "utf8"), ["Payoff.TOWER", "Tower.MIN_TEAMS", "Tower.MAX_TEAMS", "Tower.DEFAULT_TEAMS", "Tower.LENGTHS",
        "Tower.SMALL", "Tower.LARGE", "Tower.SMALL_UP_TO", "Tower.KINDS", "Tower.HINTS_UP_TO_GRADE"]],
      ["soloPuzzle.ts", readFileSync("src/lib/soloPuzzle.ts", "utf8"), ["SoloPuzzle.FEWEST_QUESTIONS"]],
    ] as const) {
      for (const name of names) expect(text, file + " should name " + name).toContain(name);
    }
    // The run's length was written twice in raceFinish.ts before; the constant is now the only copy.
    expect(race.match(/25000|25_000/g) ?? []).toHaveLength(1);
    expect(tile.match(/\b50\b/g) ?? []).toHaveLength(1);
  });
});
