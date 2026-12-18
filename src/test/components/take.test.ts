import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TakeBoard, TakeRail } from "../../components/live/TakeBoard";
import { TakePick } from "../../components/live/TakePick";
import type { ClassTake, PickAck } from "../../lib/take";

const klass: ClassTake = { game: "CHEST_QUEST", unit: "gold", total: 2340, index: 3, waiting: 8, opened: 12, moved: 34 };

const ack: PickAck = {
  index: 3, accepted: true, message: null, choice: 1, kind: "GOLD_MEDIUM", gained: 25, holding: 145, shield: false,
  reveal: ["GOLD_SMALL", "GOLD_MEDIUM", "TAKE_BIG"],
};

const pickHtml = (props: Partial<Parameters<typeof TakePick>[0]>) => renderToStaticMarkup(createElement(TakePick, {
  game: "CHEST_QUEST", unit: "gold", band: "e35", sent: null, ack: null, onPick: () => undefined, ...props,
}));
const boardHtml = (props: Parameters<typeof TakeBoard>[0]) => renderToStaticMarkup(createElement(TakeBoard, props));

const buttons = (html: string) => html.match(/<button[\s\S]*?<\/button>/g) ?? [];

describe("a student's pick", () => {
  it("is three real buttons, each named in words, with the picture drawn for nobody to read", () => {
    const out = pickHtml({});
    expect(buttons(out)).toHaveLength(3);
    expect(out).toContain('aria-label="Pick a chest"');
    expect(out).toContain(">Chest 1<");
    expect(out).toContain(">Chest 3<");
    for (const b of buttons(out)) {
      expect(b).toContain('type="button"');
      expect(b).toContain('aria-pressed="false"');
      expect(b).not.toContain("disabled");
      expect(b).toContain('class="take-art" viewBox="0 0 100 100" aria-hidden="true"');
    }
    expect(out).not.toMatch(/#[0-9a-f]{3,6}|rgb\(/i);
  });

  it("tells a slow student they lose nothing by waiting", () => {
    expect(pickHtml({})).toContain("your pick is made for you and you lose nothing");
  });

  it("offers codes in Code Breaker, and collect, shield or take in Gem Rush", () => {
    const codes = pickHtml({ game: "CODE_BREAKER", unit: "credits" });
    expect(codes).toContain('aria-label="Guess the code"');
    expect(codes).toContain(">Code 2<");
    const rush = pickHtml({ game: "GEM_RUSH", unit: "gems" });
    expect(buttons(rush).map((b) => b.match(/take-opt-label">([^<]+)</)?.[1])).toEqual(["Collect", "Shield", "Take"]);
    // The take is said to reach the whole class: there is no classmate to choose, in this game or any other.
    expect(rush).toContain("A little from the whole class");
    expect(rush).not.toMatch(/<select|<input|Choose a (player|classmate)/i);
  });

  it("locks the three once one is pressed, and marks the student's own in words", () => {
    const out = pickHtml({ sent: 2 });
    const all = buttons(out);
    expect(all.every((b) => b.includes("disabled"))).toBe(true);
    expect(all[2]).toContain('aria-pressed="true"');
    expect(all[2]).toContain("Your pick");
    expect(all[0]).not.toContain("Your pick");
    expect(out).toContain('role="status"');
    expect(out).not.toContain("you lose nothing");
  });

  it("says what the pick gave and what the other two held", () => {
    const out = pickHtml({ sent: 1, ack });
    expect(out).toContain("A chest of 25 gold!");
    expect(out).toContain("The other two held a little gold and a big take.");
    const all = buttons(out);
    expect(all[0]).toContain("A little gold");
    expect(all[1]).toContain("A good pile of gold");
    expect(all[1]).toContain("Your pick");
    expect(all[2]).toContain("A big take");
  });

  it("says a take came from the class, and names nobody", () => {
    const out = pickHtml({ sent: 2, ack: { ...ack, choice: 2, kind: "TAKE_BIG", gained: 30, holding: 150 } });
    expect(out).toContain("A big take: 30 gold from the class");
    expect(out).not.toMatch(/Player|avatar|1st|2nd|from [A-Z][a-z]+ [A-Z]\./);
  });

  it("rings the right code once the guess is in, and treats a wrong guess as nothing lost", () => {
    const out = pickHtml({ game: "CODE_BREAKER", unit: "credits", sent: 0,
      ack: { ...ack, choice: 0, kind: "LOCKED", gained: 0, holding: 15, reveal: ["LOCKED", "LOCKED", "CRACKED"] } });
    expect(out).toContain("Not the code this time. Nothing lost: what you hold is yours.");
    expect(out).toContain("The code was number 3.");
    const all = buttons(out);
    expect(all[2]).toContain("take-ring");
    expect(all[2]).toContain("The right code");
    expect(all[0]).not.toContain("take-ring");
  });

  it("keeps Gem Rush's own words on its buttons after the choice, since nothing was hidden", () => {
    const out = pickHtml({ game: "GEM_RUSH", unit: "gems", sent: 1,
      ack: { ...ack, choice: 1, kind: "SHIELD", gained: 10, holding: 130, shield: true, reveal: null } });
    expect(out).toContain("Shield up, and 10 gems. The next take passes you by.");
    expect(buttons(out)[0]).toContain("25 gems");
    expect(buttons(out)[1]).toContain("Your pick");
  });
});

describe("the classroom screen of a collect-and-take game", () => {
  it("shows three labelled numbers and no player", () => {
    const out = boardHtml({ take: klass, band: "m68" });
    expect(out).toContain('aria-label="Chest Quest, the class&#x27;s numbers"');
    expect(out).toContain("<dt>The class holds</dt><dd>2,340 gold</dd>");
    expect(out).toContain("<dt>Picks made</dt><dd>12 of 20</dd>");
    // What the takes moved is a figure for the whole round: it shows once every pick is in, not with each one.
    expect(out).toContain("<dt>Moved by takes this round</dt><dd>When every pick is in</dd>");
    expect(boardHtml({ take: { ...klass, waiting: 0, opened: 20 }, band: "m68" }))
      .toContain("<dt>Moved by takes this round</dt><dd>34 gold</dd>");
    expect(out).toContain('class="take-emblem" viewBox="0 0 100 100" aria-hidden="true"');
    expect(out).not.toMatch(/Player|avatar|1st|2nd|<li|<img/i);
    expect(out).not.toMatch(/#[0-9a-f]{3,6}|rgb\(/i);
  });

  it("shows only what the class holds before the game and at its end", () => {
    for (const variant of ["lobby", "final"] as const) {
      const out = boardHtml({ take: klass, band: "k2", variant });
      expect(out).toContain("The class holds");
      expect(out).not.toContain("Picks made");
      expect(out).not.toContain("Moved by takes");
    }
  });

  it("counts credits and gems in their own games", () => {
    expect(boardHtml({ take: { ...klass, game: "CODE_BREAKER", unit: "credits" }, band: "h912" })).toContain("2,340 credits");
    expect(boardHtml({ take: { ...klass, game: "GEM_RUSH", unit: "gems", moved: 1, waiting: 0, opened: 20 }, band: "h912" }))
      .toContain("<dd>1 gem</dd>");
  });

  it("keeps the class's total on screen while a question is open", () => {
    const out = renderToStaticMarkup(createElement(TakeRail, { take: klass }));
    expect(out).toContain("The class holds");
    expect(out).toContain("2,340 gold");
  });
});
