import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HuntPick } from "../../components/live/HuntPick";
import { HuntRail, HuntRevealPanel, HuntSite } from "../../components/live/HuntSite";
import {
  applyHuntReveal, type ClassHunt, hostNextLabel, type HuntAck, huntFor, type HuntReveal, parsePlayerHunt, type PlayerHunt,
} from "../../lib/hunt";
import { FORBIDDEN } from "../huntWords";

const SITE = [
  { key: "4101", name: "Bold Bronto", digs: 2, pile: 45 },
  { key: "4102", name: "Swift Stego", digs: 2, pile: 70 },
  { key: "4103", name: "Tiny Rex", digs: 1, pile: 20 },
];

const digger: PlayerHunt = {
  unit: "fossils", holding: 120, round: 2, key: "4101", name: "Bold Bronto", card: "DIGGER", painted: 0, guess: null,
  pick: 4, last: null, site: SITE, reveal: null,
};
const trickster: PlayerHunt = { ...digger, key: "4102", name: "Swift Stego", card: "TRICKSTER", painted: 15 };

const klass: ClassHunt = {
  unit: "fossils", total: 2340, round: 2, index: 4, waiting: 8, opened: 12, ends: false, revealed: false, site: SITE, reveal: null,
};

const ack: HuntAck = {
  index: 4, accepted: true, message: null, choice: 0, kind: "DIG", gained: 20, holding: 140, painted: 0, guess: null, auto: false,
};

const found: HuntReveal = {
  round: 2, tricksters: [{ key: "4102", name: "Swift Stego", found: true, painted: 30 }], guesses: 9, right: 4, own: null,
};
const notFound: HuntReveal = { ...found, tricksters: [{ key: "4102", name: "Swift Stego", found: false, painted: 30 }], right: 1 };
const several: HuntReveal = { ...found, tricksters: [
  { key: "4102", name: "Swift Stego", found: true, painted: 30 }, { key: "4103", name: "Tiny Rex", found: false, painted: 15 },
] };

const pickHtml = (props: Partial<Parameters<typeof HuntPick>[0]>) => renderToStaticMarkup(createElement(HuntPick, {
  hunt: digger, band: "e35", sent: null, ack: null, guessing: false, reveal: null, onPick: () => undefined,
  onGuessing: () => undefined, ...props,
}));
const siteHtml = (props: Parameters<typeof HuntSite>[0]) => renderToStaticMarkup(createElement(HuntSite, props));

const buttons = (html: string) => html.match(/<button[\s\S]*?<\/button>/g) ?? [];
/** What a person reads: the markup's text, without its tags. */
const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ");

describe("a student's card and pick", () => {
  it("shows the dinosaur name and the card the game dealt for this round", () => {
    const out = pickHtml({});
    expect(out).toContain("This round you are <b>Bold Bronto</b>");
    expect(out).toContain("You are a digger.");
    expect(out).toContain('aria-label="Fossil Hunt"');
    expect(pickHtml({ hunt: trickster })).toContain("You hold the Trickster card this round.");
  });

  it("gives a digger two real buttons: dig, or guess the Trickster", () => {
    const out = pickHtml({});
    const all = buttons(out);
    expect(all.map((b) => b.match(/hunt-opt-label">([^<]+)</)?.[1])).toEqual(["Dig", "Guess the Trickster"]);
    for (const b of all) {
      expect(b).toContain('type="button"');
      expect(b).not.toContain("disabled");
      // The picture is drawn for nobody to read.
      expect(b).toMatch(/class="hunt-opt-art" aria-hidden="true"/);
    }
    expect(all[0]).toContain('aria-keyshortcuts="1"');
    expect(all[1]).toContain('aria-keyshortcuts="2"');
    expect(out).toContain("Take your time");
    expect(out).not.toContain("Dig and paint");
    expect(out).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(/i);
    expect(out).not.toContain("dangerouslySetInnerHTML");
  });

  it("gives a Trickster dig, or dig and paint, and shows the paint set aside so far", () => {
    const out = pickHtml({ hunt: trickster });
    expect(buttons(out).map((b) => b.match(/hunt-opt-label">([^<]+)</)?.[1])).toEqual(["Dig", "Dig and paint"]);
    expect(out).toContain("Painted fossils set aside so far: 15. They wait for the reveal.");
    expect(out).not.toContain("Guess the Trickster");
    expect(out).toContain("The game dealt it to you");
  });

  it("lists every dinosaur but the player's own to guess, each a button with its digs and pile", () => {
    const out = pickHtml({ guessing: true });
    expect(out).toContain("Which dinosaur holds the Trickster card?");
    const names = buttons(out).map((b) => b.match(/hunt-dino-name">([^<]+)</)?.[1]).filter(Boolean);
    expect(names).toEqual(["Swift Stego", "Tiny Rex"]);
    expect(out).toContain("2 digs · 70 fossils");
    expect(out).toContain("An ordinary dig is never more than 30 fossils.");
    expect(out).toContain("Back to dig or guess");
    // The list is dinosaur names only: no classmate, no avatar, nothing to type a name into.
    expect(out).not.toMatch(/<select|<input|<img|avatar|Player \d/i);
    // Another player sees their own dinosaur left out instead.
    const other = pickHtml({ guessing: true, hunt: { ...digger, key: "4103", name: "Tiny Rex" } });
    expect(buttons(other).map((b) => b.match(/hunt-dino-name">([^<]+)</)?.[1]).filter(Boolean)).toEqual(["Bold Bronto", "Swift Stego"]);
  });

  it("locks the list once a guess is pressed, and marks it in words", () => {
    const out = pickHtml({ guessing: true, sent: { choice: 1, target: "4102" } });
    const all = buttons(out);
    expect(all.every((b) => b.includes("disabled"))).toBe(true);
    expect(all[0]).toContain('aria-pressed="true"');
    expect(all[0]).toContain("Your guess");
    expect(all[1]).toContain('aria-pressed="false"');
    expect(out).toContain("One moment…");
    expect(out).not.toContain("Take your time");
  });

  it("shows the guess that stands, and that a new one replaces it", () => {
    const out = pickHtml({ hunt: { ...digger, guess: { key: "4103", name: "Tiny Rex" } } });
    expect(out).toContain("Your guess this round: Tiny Rex. A new guess replaces it.");
  });

  it("says what the pick did in a live region that was already on the page", () => {
    expect(pickHtml({})).toContain('<div class="hunt-live" aria-live="polite"></div>');
    const dug = pickHtml({ hunt: { ...digger, pick: null, holding: 140 }, ack });
    expect(dug).toMatch(/aria-live="polite"><p class="hunt-gave">You dug 20 fossils\.<\/p>/);
    expect(buttons(dug)).toHaveLength(0);
    const painted = pickHtml({ hunt: { ...trickster, pick: null, painted: 30 }, ack: { ...ack, choice: 1, kind: "PAINT", painted: 30 } });
    expect(painted).toContain("You dug 20 fossils and painted 15. The painted ones wait for the reveal.");
    expect(painted).toContain("Painted fossils set aside so far: 30.");
    const guessed = pickHtml({ hunt: { ...digger, pick: null, guess: { key: "4102", name: "Swift Stego" } },
      ack: { ...ack, choice: 1, kind: "GUESS", gained: 0, holding: 120, guess: { key: "4102", name: "Swift Stego" } } });
    expect(guessed).toContain("Your guess is in: Swift Stego. It stays secret until the round ends.");
  });

  it("says so when a pick the student left opened itself as a dig", () => {
    const out = pickHtml({ hunt: { ...digger, pick: null }, ack: { ...ack, auto: true, gained: 15 } });
    expect(out).toContain("Your pick opened itself as a dig: 15 fossils.");
  });

  it("shows the reveal with the player's own outcome: a right guess, a wrong one, and a Trickster found or not", () => {
    const own = { card: "DIGGER" as const, name: "Bold Bronto", guess: null, gained: 0, crumbled: 0, holding: 160 };
    const phone = { ...found, tricksters: [{ key: "4102", name: "Swift Stego", found: true, painted: null }] };
    const right = pickHtml({ hunt: { ...digger, pick: null }, reveal: { ...phone, own: { ...own, guess: { key: "4102", name: "Swift Stego", right: true }, gained: 40 } } });
    expect(right).toContain("The Trickster was Swift Stego.");
    expect(right).toContain("4 of 9 guesses found it.");
    expect(right).toContain("Your guess was right: Swift Stego held the Trickster card. +40 fossils.");
    expect(right).toContain("You now hold 160 fossils.");
    // The round is over: no pick is offered beside the reveal.
    expect(buttons(right)).toHaveLength(0);

    const wrong = pickHtml({ hunt: { ...digger, pick: null }, reveal: { ...phone, own: { ...own, guess: { key: "4103", name: "Tiny Rex", right: false }, holding: 120 } } });
    expect(wrong).toContain("Not this time: Tiny Rex was a digger. You keep everything you hold.");

    const mineT = { ...own, card: "TRICKSTER" as const, name: "Swift Stego" };
    const kept = pickHtml({ hunt: { ...trickster, pick: null }, reveal: { ...phone, tricksters: [{ key: "4102", name: "Swift Stego", found: false, painted: null }],
      own: { ...mineT, gained: 30, holding: 190 } } });
    expect(kept).toContain("Your dinosaur was not found, so your 30 painted fossils are yours to keep.");
    const crumbled = pickHtml({ hunt: { ...trickster, pick: null }, reveal: { ...phone, own: { ...mineT, crumbled: 30 } } });
    expect(crumbled).toContain("Your dinosaur was found, so your 30 painted fossils crumbled. You keep everything you dug.");
    // After the reveal the card line is gone: the reveal says how the round came out.
    expect(crumbled).not.toContain("You hold the Trickster card this round.");
  });

  it("draws nothing at all on a plain-look device", () => {
    // The server sends a plain-look device no `hunt` field, so there is nothing to read.
    expect(parsePlayerHunt(({ type: "joined", plain: true } as Record<string, unknown>).hunt)).toBeNull();
    expect(pickHtml({ hunt: null })).toBe("");
    // And if one ever arrived, the device still draws none of it: not the name, the card, the pick or the reveal.
    expect(huntFor(true, digger)).toBeNull();
    expect(huntFor(false, digger)).toBe(digger);
    expect(pickHtml({ hunt: huntFor(true, trickster), reveal: found, ack })).toBe("");
    // The player's screen draws every hunt thing from that guarded value, never from the raw state.
    const source = readFileSync("src/components/PlayerGame.tsx", "utf8");
    const render = source.slice(source.indexOf("const shownHunt"));
    expect(render).toContain("huntFor(plain, hunt)");
    expect(render).not.toMatch(/[^\w.]hunt(\.|\?\.|\s*&&)/);
  });

  it("draws nothing between rounds, when no dinosaur is dealt and nothing waits", () => {
    expect(pickHtml({ hunt: { ...digger, key: null, name: null, card: null, pick: null } })).toBe("");
  });
});

describe("the classroom screen of Fossil Hunt", () => {
  it("lists the dig site by dinosaur name, in the order it came, with digs and piles in words", () => {
    const out = siteHtml({ hunt: klass, band: "m68" });
    expect(out).toContain("The dig site");
    const rows = out.match(/<li class="hunt-dig-row">[\s\S]*?<\/li>/g) ?? [];
    expect(rows.map((r) => r.match(/hunt-dino-name">([^<]+)</)?.[1])).toEqual(["Bold Bronto", "Swift Stego", "Tiny Rex"]);
    expect(words(rows[1])).toContain("Swift Stego 2 digs 70 fossils");
    expect(out).toContain("<dt>The class holds</dt><dd>2,340 fossils</dd>");
    expect(out).toContain("<dt>Picks made</dt><dd>12 of 20</dd>");
    expect(out).toContain("An ordinary dig is never more than 30 fossils.");
    expect(out).toContain('aria-label="Fossil Hunt, the class&#x27;s numbers"');
    // No student is on it, no dinosaur is marked out, and nothing says a guess was made.
    expect(out).not.toMatch(/Player|avatar|<img|<input|hunt-tag|Trickster was/i);
    expect(words(out)).not.toMatch(/guess/i);
    expect(out).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(/i);
  });

  it("says the reveal comes when every pick is in, while the round's last picks are out", () => {
    expect(siteHtml({ hunt: { ...klass, ends: true }, band: "m68" })).toContain("The reveal comes when every pick is in");
    expect(siteHtml({ hunt: klass, band: "m68" })).not.toContain("The reveal comes");
    expect(siteHtml({ hunt: { ...klass, ends: true, revealed: true, reveal: found }, band: "m68" })).not.toContain("The reveal comes");
  });

  it("labels the host's button for the reveal only then", () => {
    expect(hostNextLabel({ ...klass, ends: true }, "Next question")).toBe("Reveal the Trickster");
    expect(hostNextLabel(klass, "Next question")).toBe("Next question");
    expect(hostNextLabel({ ...klass, ends: true, revealed: true, reveal: found }, "Show the podium")).toBe("Show the podium");
    // The host screen takes its label from that one place, and the press is the ordinary "next".
    const source = readFileSync("src/components/live/HostScreen.tsx", "utf8");
    expect(source).toMatch(/const goNext = \(\) => send\("next"/);
    expect(source).toMatch(/onClick=\{goNext\}>\s*\{say\.known\(crewNextLabel\(crew, hostNextLabel\(hunt, lastQuestion \? finishLabel\(ranked, mode\) : "Next question"\)\)\)\}/);
  });

  it("names the Trickster's dinosaur when it was found, and says its paint crumbled", () => {
    const out = siteHtml({ hunt: { ...klass, ends: true, revealed: true, reveal: found, waiting: 0, opened: 20 }, band: "e35" });
    expect(words(out)).toContain("The Trickster was Swift Stego. 4 of 9 guesses found it. Found! Its 30 painted fossils crumbled.");
    // The dinosaur is marked on the site in words, and the picks are over.
    expect(out).toContain('<span class="hunt-dino-name">Swift Stego</span><span class="hunt-tag">Trickster</span>');
    expect((out.match(/hunt-tag/g) ?? []).length).toBe(1);
    expect(out).not.toContain("Picks made");
  });

  it("says the paint counts when the Trickster was not found", () => {
    const out = renderToStaticMarkup(createElement(HuntRevealPanel, { reveal: notFound }));
    expect(words(out)).toContain("The Trickster was Swift Stego. 1 of 9 guesses found it. Not found this round. Its 30 painted fossils count.");
  });

  it("lists each Trickster when there are several", () => {
    const out = siteHtml({ hunt: { ...klass, ends: true, revealed: true, reveal: several }, band: "h912" });
    const said = words(out);
    expect(said).toContain("The Tricksters were Swift Stego and Tiny Rex.");
    expect(said).toContain("4 of 9 guesses found a Trickster.");
    expect(said).toContain("Swift Stego was found: its 30 painted fossils crumbled.");
    expect(said).toContain("Tiny Rex was not found: its 15 painted fossils count.");
    expect((out.match(/hunt-tag/g) ?? []).length).toBe(2);
  });

  it("keeps the named leaderboard out of the dig site: a reveal's board is the host screen's to draw", () => {
    const after = applyHuntReveal({ ...klass, ends: true }, { type: "reveal", round: 2,
      tricksters: [{ key: "4102", name: "Swift Stego", found: true, painted: 30 }], guesses: 9, right: 4, site: SITE, total: 2400,
      leaderboard: [{ rank: 1, id: "u1", name: "Layla Haddad", score: 300 }, { rank: 2, id: "u2", name: "Omar Aziz", score: 280 }] });
    const out = siteHtml({ hunt: after!, band: "m68" });
    expect(out).toContain("2,400 fossils");
    expect(out).not.toMatch(/Layla|Omar|u1|u2/);
    // Inside a round the host screen shows the site and no named board; the board follows a reveal.
    const source = readFileSync("src/components/live/HostScreen.tsx", "utf8");
    expect(source).toContain("{(!hunt || (hunt.revealed && closed.leaderboard.length > 0)) && (");
  });

  it("shows only what the class holds before the game, and the last reveal with it at the end", () => {
    const lobby = siteHtml({ hunt: { ...klass, total: 0 }, band: "k2", variant: "lobby" });
    expect(lobby).toContain("<dt>The class holds</dt><dd>0 fossils</dd>");
    expect(lobby).not.toContain("Picks made");
    expect(lobby).not.toContain("The dig site");
    const end = siteHtml({ hunt: { ...klass, ends: true, revealed: true, reveal: found }, band: "k2", variant: "final" });
    expect(end).toContain("The Trickster was Swift Stego.");
    expect(end).not.toContain("The dig site");
    expect(siteHtml({ hunt: klass, band: "k2", variant: "final" })).not.toContain("Trickster");
  });

  it("keeps the class's total on screen while a question is open", () => {
    const out = renderToStaticMarkup(createElement(HuntRail, { hunt: klass }));
    expect(out).toContain("The class holds");
    expect(out).toContain("2,340 fossils");
  });
});

describe("every Fossil Hunt screen", () => {
  it("uses none of the words this game must never say", () => {
    const own = { card: "DIGGER" as const, name: "Bold Bronto", guess: null, gained: 0, crumbled: 0, holding: 160 };
    const screens = [
      pickHtml({}), pickHtml({ hunt: trickster }), pickHtml({ guessing: true }), pickHtml({ guessing: true, sent: { choice: 1, target: "4102" } }),
      pickHtml({ sent: { choice: 0, target: null } }),
      pickHtml({ hunt: { ...digger, pick: null }, ack }), pickHtml({ hunt: { ...digger, pick: null }, ack: { ...ack, auto: true } }),
      pickHtml({ hunt: { ...trickster, pick: null }, ack: { ...ack, choice: 1, kind: "PAINT", painted: 30 } }),
      pickHtml({ hunt: { ...digger, pick: null }, ack: { ...ack, choice: 1, kind: "GUESS", gained: 0, guess: { key: "4102", name: "Swift Stego" } } }),
      pickHtml({ hunt: { ...digger, pick: null }, reveal: { ...found, own: { ...own, guess: { key: "4102", name: "Swift Stego", right: true }, gained: 40 } } }),
      pickHtml({ hunt: { ...digger, pick: null }, reveal: { ...found, own: { ...own, guess: { key: "4103", name: "Tiny Rex", right: false } } } }),
      pickHtml({ hunt: { ...digger, pick: null }, reveal: { ...notFound, own } }),
      pickHtml({ hunt: { ...trickster, pick: null }, reveal: { ...found, own: { ...own, card: "TRICKSTER", name: "Swift Stego", crumbled: 30 } } }),
      pickHtml({ hunt: { ...trickster, pick: null }, reveal: { ...notFound, own: { ...own, card: "TRICKSTER", name: "Swift Stego", gained: 30 } } }),
      pickHtml({ hunt: { ...digger, pick: null }, reveal: { ...several, own } }),
      siteHtml({ hunt: klass, band: "m68" }), siteHtml({ hunt: { ...klass, ends: true }, band: "m68" }),
      siteHtml({ hunt: { ...klass, site: [] }, band: "m68" }),
      siteHtml({ hunt: { ...klass, ends: true, revealed: true, reveal: found }, band: "m68" }),
      siteHtml({ hunt: { ...klass, ends: true, revealed: true, reveal: notFound }, band: "m68" }),
      siteHtml({ hunt: { ...klass, ends: true, revealed: true, reveal: several }, band: "m68" }),
      siteHtml({ hunt: klass, band: "k2", variant: "lobby" }),
      siteHtml({ hunt: { ...klass, revealed: true, reveal: found }, band: "k2", variant: "final" }),
      renderToStaticMarkup(createElement(HuntRail, { hunt: klass })),
    ];
    for (const html of screens) {
      expect(html.length).toBeGreaterThan(40);
      expect(words(html)).not.toMatch(FORBIDDEN);
      expect(words(html)).not.toMatch(/International Schooling|\bIS\b/);
    }
  });

  it("never draws a student beside a dinosaur, a guess or the Trickster card", () => {
    // The two components take no player, no name list and no leaderboard: there is no prop to put a student in.
    for (const file of ["src/components/live/HuntPick.tsx", "src/components/live/HuntSite.tsx"]) {
      const source = readFileSync(file, "utf8");
      const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
      expect(code, file).not.toMatch(/nameOf|shownName|leaderboard|playerId|Ranked|CharacterAvatar|PlayerBadge/);
      expect(code, file).not.toContain("dangerouslySetInnerHTML");
    }
  });
});
