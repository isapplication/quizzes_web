import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ackText, afterHuntPick, afterHuntReveal, applyHuntPicks, applyHuntReveal, cardAbout, cardLine, type ClassHunt, digHint,
  digsText, finalRevealLine, fossils, guessesLine, guessPrompt, guessTargets, hostNextLabel, type HuntAck, huntHoldingText,
  huntLobbyLine, huntOptions, noCardNote, huntOutcome, huntPicksText, huntPrompt, type HuntReveal, isHuntGame, isHuntKind, ownHolding,
  ownOutcome, paintedLine, parseClassHunt, parseHuntAck, parsePlayerHunt, parseReveal, parseSite, pickRefused, picksMade,
  type PlayerHunt, revealLines, revealTitle, revealWaitNote, siteAnnouncement, siteButtonLabel, siteFacts, siteRowText,
  siteStatus, standingGuess, tricksterOutcome, waitingNote, YOU_ARE,
} from "../../lib/hunt";
import { CONSENT_CATEGORIES, consentCategory, gamesList } from "../../lib/consentGames";
import { demoScenes, HOW_TO_PLAY } from "../../lib/howToPlay";
import { FORBIDDEN } from "../huntWords";

const SITE = [
  { key: "4101", name: "Bold Bronto", digs: 2, pile: 45 },
  { key: "4102", name: "Swift Stego", digs: 2, pile: 70 },
  { key: "4103", name: "Tiny Rex", digs: 1, pile: 20 },
];

const mine = (over: Partial<PlayerHunt> = {}): PlayerHunt => ({
  unit: "fossils", holding: 120, round: 2, key: "4101", name: "Bold Bronto", card: "DIGGER", painted: 0, guess: null,
  pick: null, last: null, site: SITE, reveal: null, ...over,
});

const klass = (over: Partial<ClassHunt> = {}): ClassHunt => ({
  unit: "fossils", total: 2340, round: 2, index: 4, waiting: 8, opened: 12, ends: false, revealed: false, site: SITE,
  reveal: null, ...over,
});

const ack = (over: Partial<HuntAck> = {}): HuntAck => ({
  index: 4, accepted: true, message: null, choice: 0, kind: "DIG", gained: 20, holding: 140, painted: 0, guess: null,
  auto: false, ...over,
});

const reveal = (over: Partial<HuntReveal> = {}): HuntReveal => ({
  round: 2, tricksters: [{ key: "4102", name: "Swift Stego", found: true, painted: 30 }], guesses: 9, right: 4, own: null, ...over,
});

describe("Fossil Hunt: reading the game server's fields", () => {
  it("reads nothing where there is no hunt: another mode, or a plain-look device", () => {
    expect(parsePlayerHunt(undefined)).toBeNull();
    expect(parsePlayerHunt(null)).toBeNull();
    expect(parsePlayerHunt("fossils")).toBeNull();
    expect(parsePlayerHunt([])).toBeNull();
    expect(parseClassHunt(undefined)).toBeNull();
    expect(parseReveal(null)).toBeNull();
    expect(isHuntGame("FOSSIL_HUNT")).toBe(true);
    expect(isHuntGame("GEM_RUSH")).toBe(false);
  });

  it("reads a player's own field: their dinosaur, their card, a waiting pick and the site", () => {
    const h = parsePlayerHunt({ unit: "fossils", holding: 120, round: 2, key: "4101", name: "Bold Bronto", card: "DIGGER",
      painted: 0, guess: { key: "4102", name: "Swift Stego" }, pick: 4, last: { index: 3, kind: "DIG", gained: 25 }, site: SITE });
    expect(h).toEqual(mine({ guess: { key: "4102", name: "Swift Stego" }, pick: 4, last: { index: 3, kind: "DIG", gained: 25 } }));
  });

  it("falls back where a value is missing or strange, and never shows a negative holding", () => {
    const h = parsePlayerHunt({ holding: -5, card: "WIZARD", painted: "x", pick: "soon", guess: { key: "4102" },
      last: { index: 1, kind: "JACKPOT", gained: 999 }, site: "none" });
    expect(h).toEqual({ unit: "fossils", holding: 0, round: 0, key: null, name: null, card: null, painted: 0, guess: null,
      pick: null, last: null, site: [], reveal: null });
    // Between rounds the server sends null for the name and the card, and the first question's index is 0.
    expect(parsePlayerHunt({ key: null, name: null, card: null, pick: 0 })).toMatchObject({ key: null, name: null, card: null, pick: 0 });
    expect(parsePlayerHunt({})).toMatchObject({ holding: 0, site: [], pick: null });
  });

  it("keeps the site in the order it came, and drops a row that has no key or no name", () => {
    expect(parseSite([SITE[2], { key: "x" }, { name: "No Key" }, null, SITE[0]]).map((r) => r.name)).toEqual(["Tiny Rex", "Bold Bronto"]);
    // The game server sends keys as whole numbers, and a row whose key is not one is dropped.
    expect(parseSite([{ key: 4211, name: "Swift Bronto", digs: 2, pile: 40 }]))
      .toEqual([{ key: "4211", name: "Swift Bronto", digs: 2, pile: 40 }]);
    expect(parseSite([{ key: "4109", name: "Shy Raptor" }])).toEqual([{ key: "4109", name: "Shy Raptor", digs: 0, pile: 0 }]);
    expect(parseSite(undefined)).toEqual([]);
  });

  it("keeps only dinosaur names and numbers from a site row, whatever else a message carries", () => {
    const rows = parseSite([{ key: "4101", name: "Bold Bronto", digs: 2, pile: 45, playerId: "u-17", student: "Layla", guessedBy: ["Omar"] }]);
    expect(Object.keys(rows[0]).sort()).toEqual(["digs", "key", "name", "pile"]);
  });

  it("reads the classroom screen's field, and shows a reveal only while the round is revealed", () => {
    const raw = { unit: "fossils", total: 2340, round: 2, index: 4, waiting: 8, opened: 12, ends: false, revealed: false, site: SITE };
    expect(parseClassHunt(raw)).toEqual(klass());
    const old = { round: 1, tricksters: [{ key: "4109", name: "Shy Raptor", found: false, painted: 15 }], guesses: 3, right: 0 };
    expect(parseClassHunt({ ...raw, reveal: old })?.reveal).toBeNull();
    expect(parseClassHunt({ ...raw, ends: true, revealed: true, reveal: old })?.reveal?.tricksters[0].name).toBe("Shy Raptor");
    // The podium every device shares carries the unit and the total, and nothing else.
    expect(parseClassHunt({ unit: "fossils", total: 900 })).toEqual(klass({ total: 900, round: 0, index: -1, waiting: 0, opened: 0, site: [] }));
  });

  it("moves the counts as picks come in, and the dig site only when every pick is in", () => {
    const out = applyHuntPicks(klass(), { type: "picks", index: 4, waiting: 5, opened: 15 });
    expect(out).toEqual(klass({ waiting: 5, opened: 15 }));
    const moved = [{ key: "4101", name: "Bold Bronto", digs: 3, pile: 70 }];
    expect(applyHuntPicks(klass(), { type: "picks", index: 4, waiting: 0, opened: 20, site: moved, total: 2600 }))
      .toEqual(klass({ waiting: 0, opened: 20, site: moved, total: 2600 }));
    expect(applyHuntPicks(null, { index: 4, waiting: 0, opened: 20 })).toBeNull();
  });

  it("takes a reveal into the classroom screen's state: revealed, with the site and total as they now stand", () => {
    const site = [{ key: "4102", name: "Swift Stego", digs: 3, pile: 60 }];
    const out = applyHuntReveal(klass({ ends: true }), { type: "reveal", round: 2,
      tricksters: [{ key: "4102", name: "Swift Stego", found: true, painted: 30 }], guesses: 9, right: 4, site, total: 2500,
      leaderboard: [{ rank: 1, id: "u1", name: "Layla", score: 300 }] });
    expect(out?.revealed).toBe(true);
    expect(out?.ends).toBe(true);
    expect(out?.site).toEqual(site);
    expect(out?.total).toBe(2500);
    expect(out?.reveal).toEqual(reveal());
    // The named board is the host screen's to draw: nothing of it is kept beside the dinosaurs.
    expect(JSON.stringify(out)).not.toContain("Layla");
    expect(applyHuntReveal(null, { round: 2, tricksters: [] })).toBeNull();
  });

  it("reads a reveal for one device, with how its own guess came out", () => {
    const r = parseReveal({ type: "reveal", round: 2, tricksters: [{ key: "4102", name: "Swift Stego", found: true }], guesses: 9, right: 4,
      own: { card: "DIGGER", name: "Bold Bronto", guess: { key: "4102", name: "Swift Stego", right: true }, gained: 40, crumbled: 0, holding: 160 } });
    expect(r).toEqual({ round: 2, tricksters: [{ key: "4102", name: "Swift Stego", found: true, painted: null }], guesses: 9, right: 4,
      own: { card: "DIGGER", name: "Bold Bronto", guess: { key: "4102", name: "Swift Stego", right: true }, gained: 40, crumbled: 0, holding: 160 } });
    // Missing counts read as none, a right count is never more than the guesses, and a Trickster with no name is dropped.
    expect(parseReveal({ tricksters: [{ key: "4102" }], right: 7, guesses: 3 })).toEqual({ round: 0, tricksters: [], guesses: 3, right: 3, own: null });
    expect(parseReveal({})?.own).toBeNull();
  });

  it("reads a pick's answer, and tells this game's kinds from the collect-and-take games'", () => {
    expect(parseHuntAck({ type: "pickAck", index: 4, accepted: true, choice: 0, kind: "DIG", gained: 20, holding: 140, painted: 0, guess: null }))
      .toEqual(ack());
    expect(parseHuntAck({ index: 4, accepted: true, choice: 1, kind: "GUESS", gained: 0, holding: 120, guess: { key: "4102", name: "Swift Stego" } }).guess)
      .toEqual({ key: "4102", name: "Swift Stego" });
    expect(parseHuntAck({ index: 4, accepted: true, choice: 0, kind: "DIG", auto: true }).auto).toBe(true);
    expect(parseHuntAck({ index: 4, accepted: true, kind: "GOLD_SMALL" }).kind).toBeNull();
    expect(isHuntKind("PAINT")).toBe(true);
    expect(isHuntKind("TAKE_BIG")).toBe(false);
    expect(isHuntKind(undefined)).toBe(false);
  });

  it("keeps the server's own words for a refused pick, and says what to do when it sent none", () => {
    const no = parseHuntAck({ index: 4, accepted: false, reason: "You can't guess your own dinosaur. Pick another one." });
    expect(no.accepted).toBe(false);
    expect(pickRefused(no)).toBe("You can't guess your own dinosaur. Pick another one.");
    expect(pickRefused(parseHuntAck({ index: 4, accepted: false, message: "The class has moved on.", reason: "late" }))).toBe("The class has moved on.");
    expect(pickRefused(parseHuntAck({ index: 4, accepted: false }))).toBe("Your pick did not reach the game. Press it once more.");
  });

  it("takes an accepted pick into what the player holds, and leaves a refused one alone", () => {
    const before = mine({ pick: 4 });
    expect(afterHuntPick(before, ack())).toEqual(mine({ holding: 140, pick: null, last: { index: 4, kind: "DIG", gained: 20 } }));
    expect(afterHuntPick(before, ack({ accepted: false }))).toBe(before);
    const guessed = afterHuntPick(before, ack({ choice: 1, kind: "GUESS", gained: 0, holding: 120, guess: { key: "4102", name: "Swift Stego" } }));
    expect(guessed.guess).toEqual({ key: "4102", name: "Swift Stego" });
    expect(guessed.holding).toBe(120);
    const painted = afterHuntPick(mine({ card: "TRICKSTER", pick: 4 }), ack({ choice: 1, kind: "PAINT", painted: 30 }));
    expect(painted.painted).toBe(30);
    // An answer about an earlier pick does not close the one that is waiting now.
    expect(afterHuntPick(mine({ pick: 5 }), ack()).pick).toBe(5);
  });

  it("ends the round on the reveal: the new holding, and nothing left waiting", () => {
    const r = reveal({ own: { card: "DIGGER", name: "Bold Bronto", guess: null, gained: 0, crumbled: 0, holding: 160 } });
    expect(afterHuntReveal(mine({ pick: 4, painted: 15, guess: { key: "4102", name: "Swift Stego" } }), r))
      .toEqual(mine({ holding: 160, pick: null, painted: 0, guess: null }));
    expect(afterHuntReveal(mine(), reveal()).holding).toBe(120);
  });
});

describe("Fossil Hunt: what the screens say", () => {
  it("counts fossils and digs in words", () => {
    expect(fossils(1)).toBe("1 fossil");
    expect(fossils(25)).toBe("25 fossils");
    expect(fossils(1250)).toBe("1,250 fossils");
    expect(digsText(1)).toBe("1 dig");
    expect(digsText(0)).toBe("0 digs");
    expect(huntHoldingText(mine())).toBe("120 fossils");
    expect(siteRowText(SITE[1])).toBe("2 digs · 70 fossils");
    expect(huntLobbyLine()).toContain("Fossil Hunt");
  });

  it("says the card as something the game dealt, never as something about the student", () => {
    expect(YOU_ARE).toBe("This round you are");
    expect(cardLine("DIGGER")).toBe("You are a digger.");
    expect(cardLine("TRICKSTER")).toBe("You hold the Trickster card this round.");
    expect(cardLine(null)).toBeNull();
    expect(cardAbout("TRICKSTER")).toContain("The game dealt it to you");
    expect(cardAbout("DIGGER")).toContain("guess which one");
    expect(cardAbout(null)).toBeNull();
  });

  it("reads a dinosaur key as the whole number the game server sends", () => {
    // The server's keys are numbers on the wire; a client that only read text dropped every row of the dig site.
    expect(parsePlayerHunt({ key: 4211, name: "Swift Bronto", card: "DIGGER" })).toMatchObject({ key: "4211" });
    expect(parseReveal({ round: 1, tricksters: [{ key: 4102, name: "Swift Stego", found: true }], guesses: 2, right: 1 })
      ?.tricksters[0].key).toBe("4102");
    expect(parsePlayerHunt({ guess: { key: 4102, name: "Swift Stego" } })?.guess?.key).toBe("4102");
  });

  it("gives a digger Dig or Guess, and a Trickster Dig or Dig and paint, in the server's order", () => {
    expect(huntPrompt()).toBe("Make your pick");
    expect(huntOptions("DIGGER").map((o) => o.label)).toEqual(["Dig", "Guess the Trickster"]);
    expect(huntOptions("TRICKSTER").map((o) => o.label)).toEqual(["Dig", "Dig and paint"]);
    expect(huntOptions("TRICKSTER")[1].text).toContain("15 painted fossils");
    // No card yet (they joined after the round was dealt): the dig alone, and a line that says why.
    expect(huntOptions(null).map((o) => o.label)).toEqual(["Dig"]);
    expect(noCardNote()).toContain("next round");
    expect(guessPrompt()).toBe("Which dinosaur holds the Trickster card?");
    expect(waitingNote()).toContain("you lose nothing");
  });

  it("never offers a player their own dinosaur to guess", () => {
    expect(guessTargets(mine()).map((r) => r.name)).toEqual(["Swift Stego", "Tiny Rex"]);
    expect(guessTargets(mine({ key: "4103" })).map((r) => r.name)).toEqual(["Bold Bronto", "Swift Stego"]);
    // Between rounds there is no dinosaur of their own to leave out.
    expect(guessTargets(mine({ key: null }))).toHaveLength(3);
  });

  it("says the clue the same way everywhere", () => {
    expect(digHint()).toBe("An ordinary dig is never more than 30 fossils.");
  });

  it("shows the guess that stands, and a Trickster's paint so far", () => {
    expect(standingGuess({ key: "4101", name: "Bold Bronto" })).toBe("Your guess this round: Bold Bronto. A new guess replaces it.");
    expect(standingGuess(null)).toBeNull();
    expect(paintedLine({ card: "TRICKSTER", painted: 30 })).toBe("Painted fossils set aside so far: 30. They wait for the reveal.");
    expect(paintedLine({ card: "TRICKSTER", painted: 0 })).toBe("No painted fossils set aside yet.");
    expect(paintedLine({ card: "DIGGER", painted: 30 })).toBeNull();
    expect(paintedLine({ card: null, painted: 0 })).toBeNull();
  });

  it("says what a pick did: a dig, a dig and paint, a guess, or one that opened itself", () => {
    expect(ackText(ack())).toBe("You dug 20 fossils.");
    expect(ackText(ack({ gained: 1 }))).toBe("You dug 1 fossil.");
    expect(ackText(ack({ choice: 1, kind: "PAINT", gained: 25, painted: 15 }))).toBe("You dug 25 fossils and painted 15. The painted ones wait for the reveal.");
    expect(ackText(ack({ choice: 1, kind: "GUESS", gained: 0, guess: { key: "4102", name: "Swift Stego" } })))
      .toBe("Your guess is in: Swift Stego. It stays secret until the round ends.");
    expect(ackText(ack({ choice: 1, kind: "GUESS", gained: 0 }))).toBe("Your guess is in. It stays secret until the round ends.");
    expect(ackText(ack({ auto: true, gained: 15 }))).toBe("Your pick opened itself as a dig: 15 fossils.");
    expect(ackText(ack({ accepted: false }))).toBeNull();
    expect(ackText(ack({ kind: null }))).toBeNull();
  });

  it("names the Trickster's dinosaur at the reveal, and how many guesses found it", () => {
    expect(revealTitle(reveal())).toBe("The Trickster was Swift Stego.");
    expect(guessesLine(reveal())).toBe("4 of 9 guesses found it.");
    expect(guessesLine(reveal({ guesses: 1, right: 1 }))).toBe("1 of 1 guess found it.");
    expect(guessesLine(reveal({ guesses: 0, right: 0 }))).toBe("Nobody made a guess this round.");
    expect(revealTitle(reveal({ tricksters: [] }))).toBe("The round is over.");
  });

  it("says a found Trickster's paint crumbled and one not found counts", () => {
    expect(revealLines(reveal())).toEqual(["The Trickster was Swift Stego.", "4 of 9 guesses found it.", "Found! Its 30 painted fossils crumbled."]);
    const kept = reveal({ tricksters: [{ key: "4102", name: "Swift Stego", found: false, painted: 30 }], right: 1 });
    expect(revealLines(kept)).toEqual(["The Trickster was Swift Stego.", "1 of 9 guesses found it.", "Not found this round. Its 30 painted fossils count."]);
    // A phone's reveal carries no paint figure, and the words then stand without one.
    expect(tricksterOutcome({ key: "4102", name: "Swift Stego", found: true, painted: null }, false)).toBe("Found! Its painted fossils crumbled.");
    expect(tricksterOutcome({ key: "4102", name: "Swift Stego", found: false, painted: null }, false)).toBe("Not found this round. Its painted fossils count.");
    expect(tricksterOutcome({ key: "4102", name: "Swift Stego", found: false, painted: 1 }, false)).toBe("Not found this round. Its 1 painted fossil counts.");
    expect(tricksterOutcome({ key: "4102", name: "Swift Stego", found: true, painted: 0 }, false)).toBe("Found! It painted no fossils.");
  });

  it("lists each Trickster when a round has several", () => {
    const r = reveal({ tricksters: [
      { key: "4102", name: "Swift Stego", found: true, painted: 30 },
      { key: "4101", name: "Bold Bronto", found: false, painted: 15 },
      { key: "4103", name: "Tiny Rex", found: false, painted: 0 },
    ] });
    expect(revealLines(r)).toEqual([
      "The Tricksters were Swift Stego, Bold Bronto and Tiny Rex.",
      "4 of 9 guesses found a Trickster.",
      "Swift Stego was found: its 30 painted fossils crumbled.",
      "Bold Bronto was not found: its 15 painted fossils count.",
      "Tiny Rex was not found. It painted no fossils this round.",
    ]);
    expect(revealTitle(reveal({ tricksters: r.tricksters.slice(0, 2) }))).toBe("The Tricksters were Swift Stego and Bold Bronto.");
  });

  it("tells a player how their own round came out, and shames no wrong guess", () => {
    const own = (o: Partial<NonNullable<HuntReveal["own"]>>) => reveal({ tricksters: [{ key: "4102", name: "Swift Stego", found: true, painted: null }],
      own: { card: "DIGGER", name: "Bold Bronto", guess: null, gained: 0, crumbled: 0, holding: 160, ...o } });
    expect(ownOutcome(own({ guess: { key: "4102", name: "Swift Stego", right: true }, gained: 40 })))
      .toBe("Your guess was right: Swift Stego held the Trickster card. +40 fossils.");
    expect(ownOutcome(own({ guess: { key: "4103", name: "Tiny Rex", right: false } })))
      .toBe("Not this time: Tiny Rex was a digger. You keep everything you hold.");
    expect(ownOutcome(own({}))).toBe("You made no guess this round.");
    expect(ownHolding(own({}))).toBe("You now hold 160 fossils.");
    expect(ownOutcome(reveal())).toBeNull();
    expect(ownHolding(reveal())).toBeNull();
  });

  it("tells a Trickster that paint not found is kept, and that a found one keeps everything they dug", () => {
    const own = (found: boolean, o: Partial<NonNullable<HuntReveal["own"]>>) => reveal({
      tricksters: [{ key: "4102", name: "Swift Stego", found, painted: null }],
      own: { card: "TRICKSTER", name: "Swift Stego", guess: null, gained: 0, crumbled: 0, holding: 160, ...o } });
    expect(ownOutcome(own(false, { gained: 30 }))).toBe("Your dinosaur was not found, so your 30 painted fossils are yours to keep.");
    expect(ownOutcome(own(false, {}))).toBe("Your dinosaur was not found. You painted no fossils this round.");
    expect(ownOutcome(own(true, { crumbled: 30 }))).toBe("Your dinosaur was found, so your 30 painted fossils crumbled. You keep everything you dug.");
    expect(ownOutcome(own(true, {}))).toBe("Your dinosaur was found. You painted no fossils, and you keep everything you dug.");
  });

  it("puts the reveal in one short line for a game that ended inside a round", () => {
    expect(finalRevealLine(reveal())).toBe("The Trickster was Swift Stego.");
    expect(finalRevealLine(reveal({ own: { card: "DIGGER", name: "Bold Bronto", guess: { key: "4102", name: "Swift Stego", right: true },
      gained: 40, crumbled: 0, holding: 160 } })))
      .toBe("The Trickster was Swift Stego. Your guess was right: Swift Stego held the Trickster card. +40 fossils.");
  });

  it("gives the classroom screen its numbers: what the class holds and the picks made", () => {
    expect(picksMade(klass())).toBe("12 of 20");
    expect(huntPicksText(klass())).toBe("Picks made 12 of 20");
    expect(huntPicksText(klass({ waiting: 0, opened: 0 }))).toBe("No picks this question");
    expect(siteFacts(klass())).toEqual([{ label: "The class holds", value: "2,340 fossils" }, { label: "Picks made", value: "12 of 20" }]);
    expect(siteFacts(klass({ waiting: 0, opened: 0 }))[1].value).toBe("None this question");
    // Once the round is revealed its picks are over.
    expect(siteFacts(klass({ revealed: true, reveal: reveal() }))).toEqual([{ label: "The class holds", value: "2,340 fossils" }]);
    expect(huntOutcome(klass())).toBe("The class finished with 2,340 fossils between them.");
  });

  it("asks the host for the reveal only while the round's last question is closed and not yet revealed", () => {
    expect(hostNextLabel(klass({ ends: true }), "Next question")).toBe("Reveal the Trickster");
    expect(hostNextLabel(klass({ ends: true, revealed: true }), "Next question")).toBe("Next question");
    expect(hostNextLabel(klass(), "Next question")).toBe("Next question");
    expect(hostNextLabel(klass({ ends: true, revealed: true }), "Show the podium")).toBe("Show the podium");
    // Any other game keeps its own label.
    expect(hostNextLabel(null, "Next question")).toBe("Next question");
    expect(siteButtonLabel(klass())).toBe("See the dig site");
    expect(siteButtonLabel(klass({ ends: true, revealed: true }))).toBe("See the reveal");
  });

  it("says when the reveal comes, while the round's last picks are out", () => {
    expect(revealWaitNote(klass({ ends: true }))).toContain("The reveal comes when every pick is in");
    expect(revealWaitNote(klass())).toBeNull();
    expect(revealWaitNote(klass({ ends: true, revealed: true }))).toBeNull();
  });

  it("reads the round out a few times at most, not once a pick", () => {
    expect(siteAnnouncement(klass({ waiting: 20, opened: 0 }))).toBe(siteAnnouncement(klass({ waiting: 8, opened: 12 })));
    expect(siteAnnouncement(klass())).toBe("20 picks to make.");
    expect(siteAnnouncement(klass({ waiting: 0, opened: 20 }))).toBe("All 20 picks are in. The dig site is up to date. The class holds 2,340 fossils.");
    expect(siteAnnouncement(klass({ waiting: 0, opened: 0 }))).toBe("No picks this question. The class holds 2,340 fossils.");
    expect(siteAnnouncement(klass({ ends: true, revealed: true, reveal: reveal() })))
      .toBe("The Trickster was Swift Stego. 4 of 9 guesses found it. Found! Its 30 painted fossils crumbled.");
    expect(siteStatus(klass())).toBe("Picks made 12 of 20");
    expect(siteStatus(klass({ waiting: 0, opened: 20 }))).toBe("Picks made 20 of 20 · the dig site is up to date");
    // The reveal panel names the dinosaur; the line over it does not say it a second time.
    expect(siteStatus(klass({ ends: true, revealed: true, reveal: reveal() }))).toBe("This round's reveal");
  });

  it("uses no word that makes a classmate a target or shames a card, anywhere", () => {
    const several = reveal({ tricksters: [
      { key: "4102", name: "Swift Stego", found: true, painted: 30 }, { key: "4101", name: "Bold Bronto", found: false, painted: 15 },
    ] });
    const owns: NonNullable<HuntReveal["own"]>[] = [
      { card: "DIGGER", name: "Tiny Rex", guess: { key: "4102", name: "Swift Stego", right: true }, gained: 40, crumbled: 0, holding: 160 },
      { card: "DIGGER", name: "Tiny Rex", guess: { key: "4101", name: "Bold Bronto", right: false }, gained: 0, crumbled: 0, holding: 120 },
      { card: "DIGGER", name: "Tiny Rex", guess: null, gained: 0, crumbled: 0, holding: 120 },
      { card: "TRICKSTER", name: "Swift Stego", guess: null, gained: 0, crumbled: 30, holding: 120 },
      { card: "TRICKSTER", name: "Swift Stego", guess: null, gained: 30, crumbled: 0, holding: 150 },
    ];
    const cards = ["DIGGER", "TRICKSTER", null] as const;
    const how = HOW_TO_PLAY.FOSSIL_HUNT;
    const consent = consentCategory("DEDUCTION");
    const said = [
      huntLobbyLine(), YOU_ARE, huntPrompt(), guessPrompt(), digHint(), waitingNote(),
      ...cards.flatMap((c) => [cardLine(c) ?? "", cardAbout(c) ?? "", ...huntOptions(c).flatMap((o) => [o.label, o.text])]),
      standingGuess({ key: "4101", name: "Bold Bronto" }) ?? "", paintedLine({ card: "TRICKSTER", painted: 30 }) ?? "",
      paintedLine({ card: "TRICKSTER", painted: 0 }) ?? "",
      ...(["DIG", "PAINT", "GUESS"] as const).flatMap((kind) => [ackText(ack({ kind })) ?? "", ackText(ack({ kind, auto: true })) ?? ""]),
      pickRefused(ack({ accepted: false })),
      ...revealLines(reveal()), ...revealLines(several), ...revealLines(reveal({ guesses: 0, right: 0, tricksters: [] })),
      ...owns.flatMap((own) => [ownOutcome(reveal({ own })) ?? "", ownHolding(reveal({ own })) ?? "", finalRevealLine(reveal({ own }))]),
      ...[klass(), klass({ ends: true }), klass({ waiting: 0, opened: 20 }), klass({ ends: true, revealed: true, reveal: reveal() })]
        .flatMap((h) => [siteStatus(h), siteAnnouncement(h), huntPicksText(h), revealWaitNote(h) ?? "", siteButtonLabel(h),
          hostNextLabel(h, "Next question"), huntOutcome(h), ...siteFacts(h).flatMap((f) => [f.label, f.value])]),
      ...how.teacher, how.students, how.tip,
      ...demoScenes("FOSSIL_HUNT").flatMap((s) => [s.title, s.teacher, s.student ?? ""]),
      consent.label, consent.about, consent.withYes, consent.withoutYes, consent.covers ?? "",
    ].join(" ");
    expect(said.length).toBeGreaterThan(2000);
    expect(said).not.toMatch(FORBIDDEN);
    // The product is "Quiz": no school is named in it.
    expect(said).not.toMatch(/International Schooling|\bIS\b/);
    // A guess is about a dinosaur, in every line that mentions one.
    expect(said).not.toMatch(/guess(es|ed)? (a|your|which) (classmate|student|player|friend)/i);
  });

  it("catches the words it is there to catch", () => {
    for (const bad of ["You are the liar", "Do not lie", "a cheater", "the impostor", "the imposter", "our prime suspect", "I accuse you",
      "vote out a player", "eliminated", "You were caught", "busted", "steal their fossils", "rob the site", "attack", "the victim", "a traitor",
      "deceive the class"]) {
      expect(bad, bad).toMatch(FORBIDDEN);
    }
    // Ordinary words that only look like them are left alone.
    for (const fine of ["believe", "client", "probably", "robot", "earlier"]) expect(fine, fine).not.toMatch(FORBIDDEN);
  });

  it("writes the mode's card and the host's note in the same safe words", () => {
    const stage = readFileSync("src/components/Stage.tsx", "utf8");
    const card = stage.slice(stage.indexOf('value: "FOSSIL_HUNT"'), stage.indexOf("];", stage.indexOf('value: "FOSSIL_HUNT"')));
    expect(card).toContain('label: "Fossil Hunt"');
    expect(card).toContain("A guess names a dinosaur, never a classmate");
    expect(card).not.toMatch(FORBIDDEN);
    const form = readFileSync("src/components/HostGame.tsx", "utf8");
    const note = form.slice(form.indexOf("{hunting && ("), form.indexOf("{brawling && (")).replace(/\s+/g, " ");
    expect(note).toContain("nobody guesses or names a classmate");
    expect(note).toContain("Only signed-in students can join");
    expect(note).not.toMatch(FORBIDDEN);
    // The same forced rules as the collect-and-take games: signed-in only, and the right answer always shown.
    // Trust No One shares the Deduction switch and the rules, so the gate reads the Deduction modes as a group.
    expect(form).toContain("const gated = combat || taking || deducing;");
    expect(form).toContain("showCorrect: unplugged ? null : picking || showCorrect");
  });

  it("has only theme colours in its styles, and a visible focus ring on every button of the pick", () => {
    const css = readFileSync("src/theme/game-looks.css", "utf8");
    const mineCss = css.slice(css.indexOf("/* Fossil Hunt"));
    expect(mineCss.length).toBeGreaterThan(500);
    expect(mineCss).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
    expect(mineCss).toContain(".hunt-opt:focus-visible, .hunt-dino:focus-visible, .hunt-back:focus-visible { outline: 4px solid var(--stage-ink)");
    // Long dinosaur names wrap instead of pushing a phone sideways.
    expect(mineCss).toMatch(/\.hunt-opt-label, \.hunt-dino-name \{[^}]*overflow-wrap: anywhere/);
    expect(mineCss).toMatch(/\.hunt-guess-list \{[^}]*minmax\(min\(100%, 13em\), 1fr\)/);
  });
});

describe("the Deduction games' consent", () => {
  it("is a category of its own, with its own switch and its own yes", () => {
    expect(CONSENT_CATEGORIES.map((c) => c.value)).toEqual(["COMBAT", "TAKE", "DEDUCTION", "RANDOM_REWARD", "PROFILE"]);
    const c = consentCategory("DEDUCTION");
    expect(c.label).toBe("Deduction games");
    expect(gamesList(c)).toBe("Fossil Hunt and Trust No One");
  });

  it("says in plain words what a yes covers", () => {
    const c = consentCategory("DEDUCTION");
    expect(c.covers).toContain("deals one or a few students a \"Trickster\" card");
    expect(c.covers).toContain("which dinosaur name holds it");
    expect(c.covers).toContain("Nobody guesses or names a classmate");
    expect(c.covers).toContain("guesses stay secret until the round ends");
    expect(c.about).toContain(c.covers ?? "missing");
    expect(c.withoutYes).toContain("still plays every question");
    expect(c.withoutYes).toContain("never dealt the Trickster or Decoy card");
    expect(c.withoutYes).toContain("the class is never told");
  });
});
