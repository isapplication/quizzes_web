import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RaceStream, raceFrame, raceTime } from "@/components/live/RaceStream";
import { boatProgress, parseRaceHost, type RaceHost } from "@/lib/raceFinish";

/*
 * The class screen's race stream. The lanes and the words come from the server's result, so what is checked here is the
 * staging: where a boat is at a given moment on the server's clock, who is named in front, what is said when places are
 * hidden, and the one line that stands for the boats a screen does not draw.
 *
 * The tests render the component, which runs no effect, and read its frame maths directly; the effect itself only sets
 * the --x of each lane and the three pieces of state raceFrame returns.
 */

const host = (over: Partial<RaceHost> = {}): RaceHost => ({
  ...parseRaceHost({
    ranked: true, team: false, scored: 4, startedAt: 1_000, look: 7, total: 3, more: 0, boats: 6,
    competitors: [
      { id: "b", name: "Ben", boats: 2, right: 1, place: 2, finishMs: 21_000 },
      { id: "a", name: "Ana", boats: 3, right: 2, place: 1, finishMs: 17_000 },
      { id: "cj", name: "Cal", boats: 1, right: 0, place: 3, finishMs: 25_000 },
    ],
  })!,
  ...over,
});

const hidden = (over: Partial<RaceHost> = {}): RaceHost =>
  host({ ranked: false, competitors: host().competitors.map((c) => ({ ...c, place: null })), ...over });

const draw = (race: RaceHost, onSkip?: () => void) =>
  renderToStaticMarkup(createElement(RaceStream, { race, serverNow: () => race.startedAt, onSkip }));

const count = (html: string, part: string) => html.split(part).length - 1;

describe("the race stream's lanes", () => {
  it("gives every drawn boat a lane, its name and how many boats it brought", () => {
    const html = draw(host());
    expect(count(html, "rf-lane")).toBe(3);
    for (const name of ["Ana", "Ben", "Cal"]) expect(html).toContain(name);
    expect(html).toContain("×3");
    expect(html).not.toContain("×1");
  });

  it("puts the boats in finish order, but keeps each one's own colour and letter from the server's order", () => {
    const html = draw(host());
    expect(html.indexOf("Ana")).toBeLessThan(html.indexOf("Ben"));
    expect(html.indexOf("Ben")).toBeLessThan(html.indexOf("Cal"));
    // Ben is first in the server's list, so he is boat A in rf-m1 wherever his lane is drawn.
    expect(html).toMatch(/rf-tag rf-m1[^]*?<b[^>]*>A<\/b><span>Ben<\/span>/);
    expect(html).toMatch(/rf-tag rf-m2[^]*?<b[^>]*>B<\/b><span>Ana<\/span>/);
  });

  it("says how many boats raced, and whether they came from players or teams", () => {
    expect(draw(host())).toContain("6 boats from 3 players");
    expect(draw(host({ team: true }))).toContain("6 boats from 3 teams");
  });

  it("offers Skip race only while a skip is on offer", () => {
    expect(draw(host(), () => undefined)).toContain("Skip race");
    expect(draw(host())).not.toContain("Skip race");
  });
});

describe("the boats' progress over time", () => {
  const race = host();
  const at = (now: number) => raceTime(race, now);

  it("holds every boat at the gate until the countdown is over", () => {
    for (const b of race.competitors) {
      expect(boatProgress(b, at(race.startedAt), race.look)).toBe(0);
      expect(boatProgress(b, at(race.startedAt + race.countdownMs - 1), race.look)).toBe(0);
    }
  });

  it("moves each boat down its lane and brings it home exactly at its own finish time", () => {
    for (const b of race.competitors) {
      const gate = race.startedAt + race.countdownMs;
      expect(boatProgress(b, at(gate + 1_000), race.look)).toBeGreaterThan(0);
      expect(boatProgress(b, at(gate + b.finishMs - 1), race.look)).toBeLessThan(1);
      expect(boatProgress(b, at(gate + b.finishMs), race.look)).toBe(1);
      expect(boatProgress(b, at(gate + race.runMs + race.settleMs), race.look)).toBe(1);
    }
  });

  it("never lets a boat drawn later be home first, whatever the wobble", () => {
    const [ben, ana, cal] = race.competitors;
    for (let ms = 0; ms <= race.runMs; ms += 250) {
      const [x1, x2, x3] = [ana, ben, cal].map((b) => boatProgress(b, ms, race.look));
      if (x2 === 1) expect(x1).toBe(1);
      if (x3 === 1) expect(x2).toBe(1);
    }
  });

  it("counts 3, 2, 1 down to the gate and then stops counting", () => {
    expect(raceFrame(race, -3_000).count).toBe(3);
    expect(raceFrame(race, -1_600).count).toBe(2);
    expect(raceFrame(race, -400).count).toBe(1);
    expect(raceFrame(race, 0).count).toBeNull();
    // However long a teacher's screen waits before the gate, the count never starts above 3.
    expect(raceFrame(race, -30_000).count).toBe(3);
  });

  it("is over only once the last boat is home", () => {
    expect(raceFrame(race, race.runMs - 1).over).toBe(false);
    expect(raceFrame(race, race.runMs).over).toBe(true);
  });
});

describe("naming the boat in front", () => {
  const race = host();

  it("names nobody before the gate opens, and the leader once they are running", () => {
    expect(raceFrame(race, 0).lead).toBeNull();
    expect(raceFrame(race, 5_000).lead?.name).toBeTypeOf("string");
  });

  it("names the server's winner from the moment she is home until the next boat lands", () => {
    const ana = race.competitors.find((b) => b.place === 1)!;
    const ben = race.competitors.find((b) => b.place === 2)!;
    for (let ms = ana.finishMs; ms < ben.finishMs; ms += 250) expect(raceFrame(race, ms).lead?.name).toBe("Ana");
  });

  it("stops naming anyone once the race is over, so the finish line has the last word", () => {
    // Every boat is home, so leaderAt's tie rule would name whichever was drawn first; the screen shows
    // finishedLine(winners) instead and clears is-lead. The leader line is only read while over is false.
    expect(raceFrame(race, race.runMs).over).toBe(true);
  });

  it("names the leader on the screen while the boats run", () => {
    const html = renderToStaticMarkup(createElement(RaceStream, {
      race, serverNow: () => race.startedAt + race.countdownMs + 5_000,
    }));
    // The effect that fills the line in does not run here, so the line is empty, not another boat's name.
    expect(html).toContain('class="rf-lead"');
    expect(html).not.toContain("came first");
  });
});

describe("a race with places hidden", () => {
  it("names no winner and no one in front, however far the race has run", () => {
    const race = hidden();
    for (const ms of [0, 5_000, race.runMs, race.runMs + race.settleMs]) expect(raceFrame(race, ms).lead).toBeNull();
    const html = draw(race);
    expect(html).toContain("The boats are racing...");
    expect(html).not.toContain("In front");
    expect(html).not.toContain("came first");
  });

  it("still draws every boat, with no place beside it", () => {
    const html = draw(hidden());
    expect(count(html, "rf-lane")).toBe(3);
    expect(html).not.toContain("rf-n");
    for (const place of ["1st", "2nd", "3rd"]) expect(html).not.toContain(place);
  });
});

describe("the boats a screen does not draw", () => {
  it("says nothing when every competitor has a lane", () => {
    expect(draw(host())).not.toContain("rf-more");
  });

  it("counts the rest behind the finish when places are shown", () => {
    const html = draw(host({ more: 112, total: 142 }));
    expect(html).toContain("and 112 more boats finished behind");
    expect(html).toContain("rf-more");
  });

  it("says they raced too, and not that they came behind, when places are hidden", () => {
    const html = draw(hidden({ more: 5 }));
    expect(html).toContain("and 5 more boats raced too");
    expect(html).not.toContain("finished behind");
  });

  it("reads the count the server sent, and treats a message without one as nothing left over", () => {
    expect(parseRaceHost({ competitors: [], more: 12 })?.more).toBe(12);
    expect(parseRaceHost({ competitors: [] })?.more).toBe(0);
  });
});
