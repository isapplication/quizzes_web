import { describe, expect, it } from "vitest";
import { combine } from "../../lib/combineReports";
import { commonGroups } from "../../lib/compareClasses";
import { gameAttempts, gameLabel, reportableGame } from "../../lib/liveReports";

const game = { gameId: "g1", quizTitle: "Fractions", classCode: "8B", status: "ENDED", players: 3, createdAt: "2026-12-03T09:00:00Z",
  endedAt: "2026-12-03T09:20:00Z", mode: "CLASSIC", quizKey: "q1" };

describe("live games in combined reports (Part run P14)", () => {
  it("keeps only ended, scored games with players", () => {
    expect(reportableGame(game)).toBe(true);
    expect(reportableGame({ ...game, status: "LOBBY" })).toBe(false);
    expect(reportableGame({ ...game, players: 0 })).toBe(false);
    expect(reportableGame({ ...game, mode: "LECTURE" })).toBe(false);
    expect(reportableGame({ ...game, mode: "TEAM" })).toBe(true);
    expect(gameLabel(game)).toBe("Fractions (live game, 3 Dec)");
  });

  it("turns players into finished attempts that combine with an assignment's", () => {
    const attempts = gameAttempts({ endedAt: game.endedAt, players: [{ name: "Ana", guest: false, score: 900, correct: 3, questions: 4 }], questions: [] });
    expect(attempts[0].finishedAt).toBe(game.endedAt);
    const rows = combine([
      { title: "Homework", attempts: [{ name: "ana", guest: false, score: 1, correct: 1, questions: 2, finishedAt: "x" }] },
      { title: gameLabel(game), attempts },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0].percents).toEqual([50, 75]);
    expect(rows[0].average).toBe(63);
  });

  it("groups a game with an assignment of the same quiz in another class", () => {
    const groups = commonGroups([
      { assignmentId: "a1", title: "Fractions", classCode: "8A", quizKey: "q1", finished: 10 },
      { assignmentId: "g1", title: "Fractions", classCode: "8B", quizKey: "q1", finished: 3, kind: "game" },
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].assignments.map((a) => a.kind ?? "assignment")).toEqual(["assignment", "game"]);
  });
});
