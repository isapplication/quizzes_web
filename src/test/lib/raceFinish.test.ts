import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RacePhoneCard, RaceResults } from "../../components/live/RaceResults";
import {
  boatProgress, boatsText, finishedLine, inFrontLine, phoneBoatsLine, reportRaceLine, leaderAt, markOf, parseRaceHost, parseRacePhone, parseRaceSummary, phonePlaceLine, phoneRightLine,
  placeWord, raceAllowed, type RaceBoat,
} from "../../lib/raceFinish";

/* Race finish on the screens: the server draws the result; what is checked is how it is read, staged and worded. */

const boat = (id: string, place: number | null, finishMs: number): RaceBoat => ({ id, name: id, team: 0, boats: 2, right: 1, place, finishMs });

describe("race finish", () => {
  it("is offered only for Classic, Team and Accuracy", () => {
    for (const m of ["CLASSIC", "TEAM", "ACCURACY"]) expect(raceAllowed(m)).toBe(true);
    for (const m of ["LECTURE", "TILE_BOARD", "BUILD", "UNPLUGGED"]) expect(raceAllowed(m)).toBe(false);
  });

  it("reads the host message, with places null when hidden", () => {
    const r = parseRaceHost({ ranked: false, team: false, scored: 4, startedAt: 10, look: 7, competitors: [{ id: "a", name: "Ana", boats: 3, right: 2, place: null, finishMs: 25000 }], total: 1 });
    expect(r?.ranked).toBe(false);
    expect(r?.competitors[0].place).toBeNull();
    expect(parseRaceHost(null)).toBeNull();
    expect(parseRaceHost({})).toBeNull();
  });

  it("starts boats at 0 and brings each exactly home at its own finish time", () => {
    const b = boat("x", 1, 17000);
    expect(boatProgress(b, 0, 5)).toBe(0);
    expect(boatProgress(b, 17000, 5)).toBe(1);
    expect(boatProgress(b, 24000, 5)).toBe(1);
    for (let t = 0; t < 17000; t += 500) {
      const p = boatProgress(b, t, 5);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(1);
    }
  });

  it("never lets a later finisher be home before an earlier one", () => {
    const first = boat("a", 1, 17000);
    const last = boat("b", 2, 25000);
    for (let t = 17000; t < 25000; t += 500) {
      expect(boatProgress(first, t, 9)).toBe(1);
      expect(boatProgress(last, t, 9)).toBeLessThan(1);
    }
  });

  it("names no leader before the gate opens", () => {
    expect(leaderAt([boat("a", 1, 17000)], 0, 1)).toBeNull();
    expect(leaderAt([boat("a", 1, 17000)], 5000, 1)?.id).toBe("a");
  });

  it("marks boats with a letter as well as a class", () => {
    expect(markOf(0)).toEqual({ cls: "rf-m1", letter: "A" });
    expect(markOf(6).cls).toBe("rf-m1");
  });

  it("words places and boats", () => {
    expect(placeWord(1)).toBe("1st");
    expect(placeWord(12)).toBe("12th");
    expect(placeWord(22)).toBe("22nd");
    expect(boatsText(1)).toBe("1 boat");
    expect(boatsText(3)).toBe("3 boats");
  });

  it("shows a phone no place when places are hidden, and right answers always", () => {
    const hidden = parseRacePhone({ ranked: false, scored: 5, boats: 3, right: 2 })!;
    expect(phonePlaceLine(hidden)).toBe("Every boat made it!");
    expect(phoneRightLine(hidden)).toBe("You got 2 of 5 right.");
    const shown = parseRacePhone({ ranked: true, scored: 5, boats: 3, right: 2, place: 2 })!;
    expect(phonePlaceLine(shown)).toContain("2nd");
  });

  it("shows two results side by side, and none when places are hidden", () => {
    const sum = parseRaceSummary({ ranked: true, scored: 4, competitors: 3, winners: [{ place: 1, name: "Ana", boats: 3 }], knew: [{ rank: 1, name: "Ben", right: 4, scored: 4 }] })!;
    const html = renderToStaticMarkup(createElement(RaceResults, { race: sum }));
    expect(html).toContain("Race winners");
    expect(html).toContain("Most right answers");
    expect(html).toContain("Ana");
    expect(html).toContain("Ben");
    const none = renderToStaticMarkup(createElement(RaceResults, { race: { ...sum, ranked: false } }));
    expect(none).toContain("The whole class finished!");
    expect(none).not.toContain("Ana");
  });

  it("renders the phone card before and after", () => {
    const p = parseRacePhone({ ranked: true, scored: 3, boats: 2, right: 1 })!;
    expect(renderToStaticMarkup(createElement(RacePhoneCard, { race: p, done: false }))).toContain("Look up!");
    expect(renderToStaticMarkup(createElement(RacePhoneCard, { race: { ...p, place: 1 }, done: true }))).toContain("1 of 3");
  });

  it("words the lines the screens and report show", () => {
    const winner = parseRaceHost({ competitors: [], ranked: true })!;
    expect(winner.ranked).toBe(true);
    expect(finishedLine([{ name: "Ana" }])).toBe("The boats have finished! Ana came first.");
    expect(finishedLine([])).toBe("The boats have finished!");
    expect(inFrontLine("Ana")).toBe("In front: Ana");
    expect(reportRaceLine({})).toBe("This game ended with a race finish. The race changes no points and no marks.");
    expect(reportRaceLine({ ranked: true, winner: "Ana" })).toContain("Race winner: Ana");
    expect(phoneBoatsLine({ ranked: true, team: false, scored: 4, boats: 3, right: 2 })).toBe("You have 3 boats (1 free and 2 for right answers).");
    expect(phoneBoatsLine({ ranked: true, team: true, scored: 4, boats: 2, right: 1, teamName: "Owls" })).toBe("Your team Owls has 2 boats (1 free and 1 for right answers).");
  });

  it("uses theme variables only, and honours reduced motion", () => {
    const css = readFileSync("src/theme/race-finish.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(rgb|hsl)a?\(/);
    expect(css).toContain("prefers-reduced-motion");
  });
});
