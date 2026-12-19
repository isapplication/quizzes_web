import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StrikePick } from "../../components/live/StrikePick";
import { StrikeWalls } from "../../components/live/StrikeWalls";
import {
  afterStrikePick, applyStrikePicks, type ClassStrike, lastMoveText, parseClassStrike, parsePlayerStrike,
  parseStrikeAck, type PlayerStrike, type StrikeAck, strikeGave, waitingText,
} from "../../lib/strike";

/*
 * Strike and Shield on the screens (consent-gated-games-plan.md C5). What is checked here is mostly what must never
 * appear: a classmate's name anywhere, a target to choose, or a score moved by a strike.
 */

const WALLS = [
  { team: 1, name: "Red", wall: 10, of: 10, shields: 0, walls: 0 },
  { team: 2, name: "Blue", wall: 7, of: 10, shields: 2, walls: 1 },
];

function player(over: Partial<PlayerStrike> = {}): PlayerStrike {
  return {
    unit: "blocks", team: 1, of: 10, wall: 10, shields: 0, banked: 0, pick: 3, walls: WALLS, last: null, ...over,
  };
}

function klass(over: Partial<ClassStrike> = {}): ClassStrike {
  return { unit: "blocks", of: 10, index: 3, waiting: 0, opened: 4, moved: 2, walls: WALLS, ...over };
}

describe("reading the server's strike messages", () => {
  it("reads a player's own field, with every wall and its own pick", () => {
    const s = parsePlayerStrike({
      unit: "blocks", team: 2, of: 10, wall: 7, shields: 2, banked: 1, pick: 3,
      walls: WALLS, last: { index: 2, kind: "STRIKE", reached: 1, fell: 1 },
    });
    expect(s?.team).toBe(2);
    expect(s?.wall).toBe(7);
    expect(s?.walls).toHaveLength(2);
    expect(s?.last).toEqual({ index: 2, kind: "STRIKE", reached: 1, fell: 1 });
  });

  it("is null when there is no strike field, as on a plain-look device", () => {
    expect(parsePlayerStrike(undefined)).toBeNull();
    expect(parsePlayerStrike({ unit: "blocks" })).toBeNull();
    expect(parseClassStrike(null)).toBeNull();
  });

  it("falls back to a team's number when the server sent no name, and drops a row with no team", () => {
    const c = parseClassStrike({ unit: "blocks", of: 10, walls: [{ team: 3, wall: 4 }, { wall: 9 }] });
    expect(c?.walls).toHaveLength(1);
    expect(c?.walls[0]).toMatchObject({ team: 3, name: "Team 3", wall: 4, of: 10 });
  });

  it("keeps the walls where they are while a question's picks are still out", () => {
    const now = klass({ waiting: 0, moved: 2 });
    const waiting = applyStrikePicks(now, { index: 4, waiting: 3, opened: 5 });
    expect(waiting?.walls).toBe(now.walls);
    expect(waiting?.waiting).toBe(3);
    // The walls come once, with the last pick of the question.
    const moved = applyStrikePicks(waiting, { index: 4, waiting: 0, opened: 5, moved: 4, walls: [{ team: 1, name: "Red", wall: 6, of: 10 }] });
    expect(moved?.walls[0].wall).toBe(6);
    expect(moved?.moved).toBe(4);
  });

  it("reads a pick's answer, and a pick that opened itself", () => {
    const ack = parseStrikeAck({ type: "pickAck", index: 3, accepted: true, choice: 1, kind: "SHIELD", auto: true });
    expect(ack).toMatchObject({ accepted: true, kind: "SHIELD", auto: true });
    expect(afterStrikePick(player(), ack).pick).toBeNull();
  });
});

describe("what the words say, and what they never say", () => {
  it("tells a student what their own pick did, and never which team it reached", () => {
    const struck: StrikeAck = { index: 3, accepted: true, message: null, choice: 0, kind: "STRIKE", auto: false };
    expect(strikeGave(struck)).toBe("Your strike is on its way to the other walls.");
    expect(strikeGave({ ...struck, choice: 1, kind: "SHIELD" })).toContain("shield");
    expect(strikeGave({ ...struck, choice: 1, kind: "SHIELD", auto: true })).toContain("Time was up");
    expect(lastMoveText({ index: 3, kind: "STRIKE", reached: 2, fell: 1 }))
      .toBe("Your strike reached 2 walls, and one of them came down.");
    expect(lastMoveText({ index: 3, kind: "SHIELD", reached: 0, fell: 0 })).toBe("Your shield went up.");
  });

  it("says on the classroom screen that the walls wait for every pick", () => {
    expect(waitingText(klass({ waiting: 2, opened: 5 }))).toBe("The walls move when every pick is in. 5 of 7 picks in.");
    expect(waitingText(klass({ waiting: 0, opened: 0, moved: 0 }))).toContain("right answer earns a pick");
    expect(waitingText(klass({ waiting: 0, opened: 4, moved: 0 }))).toBe("Every pick was a shield: no wall moved.");
    expect(waitingText(klass({ waiting: 0, opened: 4, moved: 1 }))).toBe("One wall was struck.");
  });
});

describe("the screens", () => {
  it("offers two buttons and no target at all", () => {
    const html = renderToStaticMarkup(createElement(StrikePick, {
      strike: player(), band: "e35" as const, sent: null, ack: null, onPick: () => {},
    }));
    expect(html).toContain("Strike");
    expect(html).toContain("Shield");
    // Two buttons, and nothing that could be a classmate or a team to aim at.
    expect(html.match(/<button/g)).toHaveLength(2);
    expect(html).not.toContain("Blue");
    expect(html).toContain("a shield goes up for you");
  });

  it("shows every team's wall on the classroom screen and no player", () => {
    const html = renderToStaticMarkup(createElement(StrikeWalls, { strike: klass(), band: "e35" as const }));
    expect(html).toContain("Red");
    expect(html).toContain("Blue");
    expect(html).toContain("7 of 10 blocks");
    expect(html).toContain("2 shields");
    expect(html).toContain("1 wall down");
    // Teams and numbers only: nothing here can name a student, because the server sends none.
    expect(html).not.toMatch(/Player|student/i);
  });

  it("says the walls start full in the lobby and nothing about a team being out", () => {
    const html = renderToStaticMarkup(createElement(StrikeWalls, {
      strike: klass({ walls: [{ team: 1, name: "Red", wall: 10, of: 10, shields: 0, walls: 0 }] }),
      band: "e35" as const, variant: "lobby" as const,
    }));
    expect(html).toContain("Every team starts behind a wall of 10 blocks.");
    expect(html).not.toMatch(/out|eliminated|beaten|loser/i);
  });
});
