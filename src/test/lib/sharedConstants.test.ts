import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HOW_TO_PLAY } from "../../lib/howToPlay";
import { COUNTDOWN_MS, DRAWN, parseRaceHost, RUN_MS, SETTLE_MS } from "../../lib/raceFinish";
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

describe("where the shared numbers are written down", () => {
  /** One place each: a second copy is how the two repos drift apart without anything failing. */
  it("keeps each number in its own feature file and nowhere else in the web source", () => {
    const tile = readFileSync("src/lib/tileBoard.ts", "utf8");
    const race = readFileSync("src/lib/raceFinish.ts", "utf8");
    for (const [file, text, names] of [
      ["tileBoard.ts", tile, ["TileBoard.POINTS", "TileBoard.ADJUST", "TileBoard.SIZES", "TileBoard.DEFAULT_SIZE"]],
      ["raceFinish.ts", race, ["Race.DRAWN", "Race.COUNTDOWN_MS", "Race.RUN_MS", "Race.SETTLE_MS"]],
    ] as const) {
      for (const name of names) expect(text, file + " should name " + name).toContain(name);
    }
    // The run's length was written twice in raceFinish.ts before; the constant is now the only copy.
    expect(race.match(/25000|25_000/g) ?? []).toHaveLength(1);
    expect(tile.match(/\b50\b/g) ?? []).toHaveLength(1);
  });
});
