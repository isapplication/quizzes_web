import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HOW_TO_PLAY, PICTURE_REVEAL_HOW } from "../../lib/howToPlay";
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
    ] as const) {
      for (const name of names) expect(text, file + " should name " + name).toContain(name);
    }
    // The run's length was written twice in raceFinish.ts before; the constant is now the only copy.
    expect(race.match(/25000|25_000/g) ?? []).toHaveLength(1);
    expect(tile.match(/\b50\b/g) ?? []).toHaveLength(1);
  });
});
