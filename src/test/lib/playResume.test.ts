import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LOCALES, translate } from "../../lib/i18n";
import {
  forgetGame, identityOf, markFinished, recallGame, rememberGame, resumeAfterJoin, type StoreLike,
} from "../../lib/playResume";

const question = { type: "question", index: 2, text: "Q", choices: ["a", "b"] };
const closed = { type: "closed", index: 2, qtype: "QUIZ", correctIndex: 1 };
const result = { type: "result", index: 2, correct: true, points: 800, score: 1800, rank: 1, players: 5 };

describe("which screen a joined player sees (every game mode shares this)", () => {
  it("shows the lobby, with its waiting text, to a player who joins before the game starts", () => {
    expect(resumeAfterJoin({ phase: "LOBBY" })).toEqual({ view: "lobby", running: false });
    expect(resumeAfterJoin({})).toEqual({ view: "lobby", running: false });
  });

  it("puts a player back on an open question, answered or not", () => {
    expect(resumeAfterJoin({ phase: "QUESTION", question, answered: false })).toEqual({ view: "question", running: true });
    expect(resumeAfterJoin({ phase: "QUESTION", question, answered: true })).toEqual({ view: "answered", running: true });
  });

  it("puts a brainstorm's vote round back on the question screen", () => {
    expect(resumeAfterJoin({ phase: "QUESTION", question, answered: true, votes: { voted: false } }).view).toBe("question");
  });

  it("brings back the result of the question just closed, with its answer", () => {
    expect(resumeAfterJoin({ phase: "RESULTS", closedQuestion: question, closed, result }))
      .toEqual({ view: "result", running: true });
  });

  it("says the game is running, and does not show the lobby text, between questions when the result is not known", () => {
    expect(resumeAfterJoin({ phase: "RESULTS" })).toEqual({ view: "lobby", running: true });
    expect(resumeAfterJoin({ phase: "RESULTS", closedQuestion: question, closed })).toEqual({ view: "lobby", running: true });
    expect(resumeAfterJoin({ phase: "INTRO" })).toEqual({ view: "lobby", running: true });
  });

  it("covers a late joiner mid-game between questions and the vote and reveal of Trust No One", () => {
    // A Trust No One vote and reveal are between questions: RESULTS, with the crew field carried alongside.
    const crew = { unit: "trust", voting: true };
    expect(resumeAfterJoin({ phase: "RESULTS", crew, closedQuestion: question, closed, result, rejoined: false }))
      .toEqual({ view: "result", running: true });
    expect(resumeAfterJoin({ phase: "RESULTS", crew, rejoined: false })).toEqual({ view: "lobby", running: true });
  });

  it("shows the podium when the game has finished, and the world when it is a world game", () => {
    expect(resumeAfterJoin({ phase: "PODIUM" })).toEqual({ view: "final", running: true });
    expect(resumeAfterJoin({ phase: "WORLD", worldState: {} })).toEqual({ view: "world", running: true });
  });
});

function memory(): StoreLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
}
const seat = { pin: "123456", gameId: "g1", ticket: "t", name: "Ana", guest: false, who: "u:42" };
const ME = "u:42";

describe("a refreshed /play returns a player to their own game", () => {
  it("restores the remembered game on a bare /play", () => {
    const s = memory();
    rememberGame(s, seat);
    expect(recallGame(s, null, ME)).toEqual(seat);
    expect(recallGame(s, "123456", ME)).toEqual(seat);
  });

  it("lets a ?pin= for another game win, and keeps the remembered one", () => {
    const s = memory();
    rememberGame(s, seat);
    expect(recallGame(s, "999999", ME)).toBeNull();
    expect(recallGame(s, null, ME)).toEqual(seat);
  });

  it("forgets the game when the player leaves", () => {
    const s = memory();
    rememberGame(s, seat);
    forgetGame(s);
    expect(recallGame(s, null, ME)).toBeNull();
    expect(recallGame(s, "123456", ME)).toBeNull();
  });

  it("ignores a finished game on a bare /play and clears it, but still shows its podium for its own PIN", () => {
    const s = memory();
    rememberGame(s, seat);
    markFinished(s);
    expect(recallGame(s, "123456", ME)).toMatchObject({ pin: "123456", finished: true });
    expect(recallGame(s, null, ME)).toBeNull();
    expect(s.data.size).toBe(0);
  });

  it("is kept in the tab's own storage only, under one key, and a rejected rejoin clears it", () => {
    const s = memory();
    rememberGame(s, seat);
    expect([...s.data.keys()]).toEqual(["quiz.play"]);
    forgetGame(s);
    expect(s.data.size).toBe(0);
  });

  it("reads damaged or blocked storage as nothing remembered", () => {
    const s = memory();
    s.setItem("quiz.play", "{not json");
    expect(recallGame(s, null, ME)).toBeNull();
    s.setItem("quiz.play", JSON.stringify({ gameId: "x" }));
    expect(recallGame(s, null, ME)).toBeNull();
    const blocked: StoreLike = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => { throw new Error("blocked"); } };
    expect(recallGame(blocked, null, ME)).toBeNull();
    expect(() => rememberGame(blocked, seat)).not.toThrow();
    expect(() => forgetGame(blocked)).not.toThrow();
  });
});

describe("a seat returns only to the identity it belongs to", () => {
  it("restores for the same signed-in user", () => {
    const s = memory();
    rememberGame(s, seat);
    expect(recallGame(s, null, identityOf("42", true))).toEqual(seat);
  });

  it("does not restore for a different signed-in user, and forgets the seat", () => {
    const s = memory();
    rememberGame(s, seat);
    expect(recallGame(s, null, identityOf("43", true))).toBeNull();
    expect(s.data.size).toBe(0);
  });

  it("does not restore a remembered guest seat for a signed-in user, nor a signed-in seat for a guest", () => {
    const g = memory();
    rememberGame(g, { ...seat, who: "guest", guest: true });
    expect(recallGame(g, null, identityOf("42", true))).toBeNull();
    const u = memory();
    rememberGame(u, seat);
    expect(recallGame(u, null, identityOf(null, false))).toBeNull();
    expect(u.data.size).toBe(0);
  });

  it("restores a guest seat for a guest", () => {
    const s = memory();
    rememberGame(s, { ...seat, who: "guest", guest: true });
    expect(recallGame<typeof seat>(s, null, identityOf(null, false))?.guest).toBe(true);
  });

  it("binds a seat reached by its PIN too, and restores nothing while the identity is not known (the seat is kept)", () => {
    const s = memory();
    rememberGame(s, seat);
    expect(recallGame(s, "123456", "u:43")).toBeNull();
    rememberGame(s, seat);
    expect(identityOf(undefined, true)).toBeNull();
    expect(recallGame(s, null, identityOf(undefined, true))).toBeNull();
    expect(recallGame(s, "123456", null)).toBeNull();
    expect(s.data.size).toBe(1);
  });

  it("does not restore a seat saved with no identity (an older one)", () => {
    const s = memory();
    rememberGame(s, { pin: "123456" });
    expect(recallGame(s, null, ME)).toBeNull();
    expect(s.data.size).toBe(0);
  });
});

describe("the phone and the join page use it", () => {
  const read = (f: string) => readFileSync(f, "utf8");
  it("decides the screen after joined in one place, and swaps the lobby text once the game is running", () => {
    const player = read("src/components/PlayerGame.tsx");
    expect(player).toContain("resumeAfterJoin(m as Record<string, unknown>)");
    expect(player).toContain('running ? t("nextComingUp") : t("lookForName")');
    expect(player).not.toContain('setView(m.phase === "PODIUM" ? "final" : "lobby")');
  });

  it("clears the remembered game on Leave and on a refused rejoin, and marks it finished at the podium", () => {
    const player = read("src/components/PlayerGame.tsx");
    expect(player).toContain("forgetGame(window.sessionStorage)");
    expect(player).toContain("markFinished(window.sessionStorage)");
    expect(player).toContain("rejected.current?.(");
  });

  it("restores on a bare /play from the tab's session storage only", () => {
    const page = read("src/app/play/page.tsx");
    expect(page).toContain("saved(null, who)");
    expect(page).toContain("currentIdentity");
    expect(page).toContain("window.sessionStorage");
    expect(page).not.toContain("localStorage");
  });

  it("has the running-game wording in every language", () => {
    expect(translate("en", "nextComingUp")).toBe("The next question is coming up");
    for (const l of LOCALES) expect(translate(l.code, "nextComingUp")).toBeTruthy();
  });
});
