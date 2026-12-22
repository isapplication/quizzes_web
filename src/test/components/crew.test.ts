import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CrewHints, CrewPhone, ShareHint } from "../../components/live/CrewPhone";
import { CrewRail, CrewRevealPanel, CrewSite } from "../../components/live/CrewSite";
import {
  addHint, afterCrewReveal, afterHintAck, afterVoteAck, applyClassCrewReveal, applyCrewVotes, type ClassCrew, classRevealLines,
  type CrewHint, crewAnnouncement, crewFor, crewStatus, type CrewReveal, finalRevealLine, hintLine, hintNote, hostNextLabel,
  isCrewGame, ownOutcome, parseClassCrew, parseClassReveal, parseCrewHint, parseCrewHints, parseCrewReveal, parseHintAck, parsePlayerCrew,
  parseVoteAck, type PlayerCrew, revealTitle, revealWaitNote, setHintsFor, voteTargets, votesLine,
} from "../../lib/crew";
import { consentCategory, gamesList } from "../../lib/consentGames";
import { HOW_TO_PLAY } from "../../lib/howToPlay";
import { FORBIDDEN } from "../huntWords";

const ALIASES = [
  { key: 4101, name: "Bold Koala" }, { key: 4102, name: "Cosmic Koala" }, { key: 4103, name: "Quiet Otter" }, { key: 4104, name: "Swift Heron" },
];
const wire = (over: Record<string, unknown> = {}) => ({
  unit: "trust", holding: 80, round: 2, key: 4101, name: "Bold Koala", card: "HONEST", crew: ALIASES, voting: false, vote: null,
  hint: { index: 3, can: true, sent: null }, hints: [{ index: 3, key: 4102, name: "Cosmic Koala", option: 1 }], ...over,
});
const own = (over: Partial<PlayerCrew> = {}): PlayerCrew => ({ ...parsePlayerCrew(wire())!, ...over });
const mate: CrewHint = { index: 3, key: "4102", name: "Cosmic Koala", option: 1 };
const reveal = (over: Partial<CrewReveal> = {}): CrewReveal => ({
  round: 2, decoy: { key: "4102", name: "Cosmic Koala" }, votes: 4, right: 3, own: null, ...over,
});
const klass = (over: Partial<ClassCrew> = {}): ClassCrew => ({
  unit: "trust", total: 640, round: 2, index: 5, voting: false, waiting: 0, voted: 0, ends: false, revealed: false,
  crews: [{ crew: 1, aliases: [{ key: "4101", name: "Bold Koala" }, { key: "4102", name: "Cosmic Koala" }] },
    { crew: 2, aliases: [{ key: "4103", name: "Quiet Otter" }, { key: "4104", name: "Swift Heron" }] }],
  reveal: null, ...over,
});
// As the game server sends it (C6.6): each crew's Decoy alias is flat on its row.
const classReveal = { round: 2, crews: [{ crew: 1, key: 4102, name: "Cosmic Koala", votes: 4, right: 3 },
  { crew: 2, key: 4104, name: "Swift Heron", votes: 3, right: 1 }], votes: 7, right: 4 };
const classRevealRead = parseClassReveal(classReveal)!;

const phoneHtml = (props: Partial<Parameters<typeof CrewPhone>[0]> = {}) => renderToStaticMarkup(createElement(CrewPhone, {
  crew: own(), band: "e35", sent: null, reveal: null, hints: [], onVote: () => undefined, ...props,
}));
const siteHtml = (props: Parameters<typeof CrewSite>[0]) => renderToStaticMarkup(createElement(CrewSite, props));
const buttons = (html: string) => html.match(/<button[\s\S]*?<\/button>/g) ?? [];
const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ");

describe("reading the crew field", () => {
  it("reads a player's own alias, card, crew, vote and hints", () => {
    const c = parsePlayerCrew(wire({ vote: { key: 4103, name: "Quiet Otter" }, voting: true }))!;
    expect(c).toMatchObject({ unit: "trust", holding: 80, round: 2, key: "4101", name: "Bold Koala", card: "HONEST", voting: true });
    expect(c.crew.map((a) => a.name)).toEqual(["Bold Koala", "Cosmic Koala", "Quiet Otter", "Swift Heron"]);
    expect(c.vote).toEqual({ key: "4103", name: "Quiet Otter" });
    expect(c.hint).toEqual({ index: 3, can: true, sent: null });
    expect(c.hints).toEqual([mate]);
    expect(parsePlayerCrew(wire({ card: "DECOY" }))!.card).toBe("DECOY");
  });

  it("reads a player with no alias as holding nothing but trust: no card, no crew, no vote", () => {
    const c = parsePlayerCrew({ unit: "trust", holding: 40, round: 0, key: null, name: null, card: null, crew: [], voting: false, vote: null, hint: null, hints: [] })!;
    expect(c).toMatchObject({ key: null, name: null, card: null, crew: [], voting: false, vote: null, hint: null, hints: [] });
    // A card or a vote with no alias to hold it is dropped, not drawn.
    const stray = parsePlayerCrew(wire({ key: null, name: null, card: "DECOY", voting: true, vote: { key: 4102, name: "Cosmic Koala" } }))!;
    expect(stray).toMatchObject({ card: null, voting: false, vote: null, crew: [] });
  });

  it("rejects malformed input rather than drawing it", () => {
    for (const bad of [undefined, null, "crew", 7, [], [wire()]]) expect(parsePlayerCrew(bad)).toBeNull();
    // A key outside 1000 to 9999, a name that is empty and a card that is not one of the two are all dropped.
    const c = parsePlayerCrew(wire({ key: 12, card: "TRICKSTER", crew: [{ key: 4102, name: "" }, { key: 99999, name: "Odd" },
      { key: "4103", name: "Quiet Otter" }, { name: "No key" }, "x", null] }))!;
    expect(c.key).toBeNull();
    expect(c.card).toBeNull();
    expect(parsePlayerCrew(wire({ card: "TRICKSTER" }))!.card).toBeNull();
    expect(parsePlayerCrew(wire({ crew: [{ key: 4102, name: "" }, { key: 99999, name: "Odd" }, { key: "4103", name: "Quiet Otter" }, { name: "No key" }, "x", null] }))!.crew)
      .toEqual([{ key: "4103", name: "Quiet Otter" }]);
    expect(parsePlayerCrew(wire({ hints: [{ index: -1, key: 4102, name: "A", option: 1 }, { index: 1, key: 4102, name: "A", option: 1.5 },
      { index: 1, key: 4102, name: "A" }, { index: 1, key: 4102, name: "A", option: 0 }] }))!.hints).toEqual([{ index: 1, key: "4102", name: "A", option: 0 }]);
    expect(parsePlayerCrew(wire({ hints: "none", hint: { can: true } }))).toMatchObject({ hints: [], hint: null });
  });

  it("is never drawn on a plain-look device, whatever arrives", () => {
    expect(crewFor(true, parsePlayerCrew(wire()))).toBeNull();
    expect(crewFor(false, parsePlayerCrew(wire()))).not.toBeNull();
    expect(parsePlayerCrew(undefined)).toBeNull();
    expect(phoneHtml({ crew: crewFor(true, own()) })).toBe("");
  });

  it("knows the mode", () => {
    expect(isCrewGame("TRUST_NO_ONE")).toBe(true);
    expect(isCrewGame("FOSSIL_HUNT")).toBe(false);
  });
});

describe("hints", () => {
  it("reads a crewHint and a crewHints message, and drops what is malformed", () => {
    expect(parseCrewHint({ type: "crewHint", index: 3, key: 4102, name: "Cosmic Koala", option: 1 })).toEqual(mate);
    expect(parseCrewHint({ type: "crewHint", index: 3, key: 4102, name: "Cosmic Koala" })).toBeNull();
    expect(parseCrewHint({ type: "crewHint", index: "3", key: 4102, name: "Cosmic Koala", option: 1 })).toBeNull();
    const list = parseCrewHints({ type: "crewHints", index: 3, hints: [{ index: 3, key: 4102, name: "Cosmic Koala", option: 1 },
      { index: 2, key: 4103, name: "Quiet Otter", option: 0 }, { index: 3, key: 4103, name: "Quiet Otter" }] })!;
    expect(list.hints).toEqual([mate]);
    expect(parseCrewHints({ type: "crewHints", hints: [] })).toBeNull();
  });

  it("holds one hint per alias per question, and replaces a question's list at the close", () => {
    const first = addHint([], mate);
    expect(addHint(first, { ...mate, option: 2 })).toEqual([{ ...mate, option: 2 }]);
    expect(addHint(first, { ...mate, index: 4 })).toHaveLength(2);
    const closed = setHintsFor(first, 3, [mate, { ...mate, key: "4103", name: "Quiet Otter", option: 0 }]);
    expect(closed).toHaveLength(2);
  });

  it("says a hint as a suggestion by an alias, counting options from 1", () => {
    expect(hintLine(mate)).toBe("Cosmic Koala suggests option 2");
    expect(hintNote()).toContain("only a suggestion");
    expect(hintNote()).toContain("the real one");
    const html = renderToStaticMarkup(createElement(CrewHints, { hints: [mate, { ...mate, key: "4103", name: "Quiet Otter", option: 0 }], band: "e35" }));
    expect(words(html)).toContain("Cosmic Koala suggests option 2");
    expect(words(html)).toContain("Quiet Otter suggests option 1");
    expect(words(html)).not.toMatch(/\b(correct|right answer|is right|is wrong)\b/i);
    expect(renderToStaticMarkup(createElement(CrewHints, { hints: [], band: "e35" }))).toBe("");
  });

  it("reads a hintAck, accepted or refused in the server's words", () => {
    expect(parseHintAck({ type: "hintAck", index: 3, accepted: true, option: 2 })).toMatchObject({ accepted: true, option: 2, message: null });
    const refused = parseHintAck({ type: "hintAck", index: 3, accepted: false, reason: "You have already sent a hint on this question." });
    expect(refused).toMatchObject({ accepted: false, option: null, message: "You have already sent a hint on this question." });
    expect(afterHintAck(own(), parseHintAck({ index: 3, accepted: true, option: 2 })).hint).toEqual({ index: 3, can: false, sent: 2 });
    expect(afterHintAck(own(), refused).hint).toEqual({ index: 3, can: true, sent: null });
  });

  it("offers one button to share, and says what was sent after", () => {
    const before = renderToStaticMarkup(createElement(ShareHint, { sent: null, pending: false, onShare: () => undefined }));
    expect(buttons(before)).toHaveLength(1);
    expect(words(before)).toContain("Share my hint");
    expect(before).not.toContain("disabled");
    // The player chooses no option: there is no list of options here.
    expect(words(before)).not.toMatch(/option \d/);
    const waiting = renderToStaticMarkup(createElement(ShareHint, { sent: null, pending: true, onShare: () => undefined }));
    expect(waiting).toContain("disabled");
    const after = renderToStaticMarkup(createElement(ShareHint, { sent: 1, pending: false, onShare: () => undefined }));
    expect(buttons(after)).toHaveLength(0);
    expect(words(after)).toContain("Hint sent: option 2.");
    expect(after).toContain('aria-live="polite"');
  });
});

describe("restoring hints after a refresh", () => {
  it("reads the pending inbox from joined.crew.hints and result.crew.hints, and shows it like a live hint", () => {
    const inbox = [{ index: 3, key: 4102, name: "Cosmic Koala", option: 1 }, { index: 3, key: 4103, name: "Quiet Otter", option: 0 }];
    for (const field of [wire({ hints: inbox }), wire({ hints: inbox, hint: null })]) {
      const c = parsePlayerCrew(field)!;
      expect(c.hints).toHaveLength(2);
      const shown = c.hints.filter((h) => h.index === 3);
      const html = renderToStaticMarkup(createElement(CrewHints, { hints: shown, band: "e35" }));
      expect(words(html)).toContain("Cosmic Koala suggests option 2");
      expect(words(html)).toContain("Quiet Otter suggests option 1");
    }
    // A later crewHints message for the closed question replaces the restored list.
    const restored = parsePlayerCrew(wire({ hints: inbox }))!.hints;
    expect(setHintsFor(restored, 3, [mate])).toEqual([mate]);
    // The phone seeds its hint list from the crew field on every joined, result and crew message.
    expect(readFileSync("src/components/PlayerGame.tsx", "utf8")).toContain("setCrewHints(c ? c.hints : [])");
  });
});

describe("the phone", () => {
  it("shows the player's own alias, their card and their crew, with their own marked in words", () => {
    const html = phoneHtml();
    expect(words(html)).toContain("This round you are Bold Koala");
    expect(words(html)).toContain("You hold the Honest card this round.");
    expect(words(html)).toContain("Bold Koala (you)");
    expect(words(html)).toContain("Cosmic Koala");
    expect(words(phoneHtml({ crew: own({ card: "DECOY" }) }))).toContain("You hold the Decoy card this round.");
  });

  it("tells the Decoy it is a card the game hands out, and that nothing is lost", () => {
    const said = words(phoneHtml({ crew: own({ card: "DECOY" }) }));
    expect(said).toContain("like a part in a play");
    expect(said).toContain("You lose nothing");
  });

  it("draws nothing for a player with no alias and nothing to say", () => {
    expect(phoneHtml({ crew: own({ key: null, name: null, card: null, crew: [], hints: [] }) })).toBe("");
  });

  it("keeps the player's own alias out of the vote list, and offers Skip", () => {
    const c = own({ voting: true });
    expect(voteTargets(c).map((a) => a.name)).toEqual(["Cosmic Koala", "Quiet Otter", "Swift Heron"]);
    const html = phoneHtml({ crew: c });
    const names = buttons(html).map(words);
    expect(names.some((b) => b.includes("Bold Koala"))).toBe(false);
    expect(names.filter((b) => /Cosmic Koala|Quiet Otter|Swift Heron/.test(b))).toHaveLength(3);
    expect(names.at(-1)).toContain("Skip");
    expect(words(html)).toContain("Which alias holds the Decoy card?");
    expect(words(html)).toContain("stays secret until the reveal");
  });

  it("sends a vote as an alias key and a skip as null, and locks the list while one is on its way", () => {
    const calls: (string | null)[] = [];
    // A static render cannot press a button, so the contract is read off the handler's wiring.
    phoneHtml({ crew: own({ voting: true }), onVote: (t) => calls.push(t) });
    const source = readFileSync("src/components/PlayerGame.tsx", "utf8");
    expect(source).toContain('{ type: "vote", target: target === null ? null : Number(target) }');
    expect(source).toContain('{ type: "hint", index: question.index }');
    const locked = phoneHtml({ crew: own({ voting: true }), sent: { key: "4103" } });
    expect(buttons(locked).every((b) => b.includes("disabled"))).toBe(true);
    expect(words(locked)).toContain("Your vote");
    const skipped = phoneHtml({ crew: own({ voting: true }), sent: { key: null } });
    expect(buttons(skipped).at(-1)).toContain('aria-pressed="true"');
  });

  it("shows the vote that stands, and that a skip is a vote that is in", () => {
    expect(words(phoneHtml({ crew: own({ voting: true, vote: { key: "4103", name: "Quiet Otter" } }) }))).toContain("Your vote: Quiet Otter. You can change it until the reveal.");
    const skipped = afterVoteAck(own({ voting: true }), parseVoteAck({ round: 2, accepted: true, vote: null }));
    expect(skipped).toMatchObject({ vote: null, skipped: true });
    expect(words(phoneHtml({ crew: skipped }))).toContain("You skipped.");
    expect(afterVoteAck(own({ voting: true }), parseVoteAck({ round: 2, accepted: true, vote: { key: 4103, name: "Quiet Otter" } })).vote).toEqual({ key: "4103", name: "Quiet Otter" });
  });

  it("shows the server's reason when a vote is refused", () => {
    const a = parseVoteAck({ type: "voteAck", round: 2, accepted: false, reason: "Choose someone in your crew other than yourself." });
    expect(a).toMatchObject({ accepted: false, vote: null, message: "Choose someone in your crew other than yourself." });
    expect(afterVoteAck(own({ voting: true }), a).vote).toBeNull();
  });

  it("says there is no one to vote for when the crew has no other alias", () => {
    const html = phoneHtml({ crew: own({ voting: true, crew: [{ key: "4101", name: "Bold Koala" }] }) });
    expect(words(html)).toContain("no other alias");
    expect(buttons(html)).toHaveLength(1);
  });

  it("shows the reveal as the Decoy's alias and how many found it, then the player's own outcome", () => {
    const right = reveal({ own: { card: "HONEST", name: "Bold Koala", vote: { key: "4102", name: "Cosmic Koala", right: true }, gained: 40, holding: 120 } });
    const html = phoneHtml({ crew: afterCrewReveal(own({ voting: true }), right), reveal: right });
    expect(words(html)).toContain("The Decoy was Cosmic Koala.");
    expect(words(html)).toContain("3 of 4 found it.");
    expect(words(html)).toContain("Your vote was right: Cosmic Koala held the Decoy card. +40 trust.");
    expect(words(html)).toContain("You now hold 120 trust.");
    expect(buttons(html)).toHaveLength(0);
    const wrong = reveal({ own: { card: "HONEST", name: "Bold Koala", vote: { key: "4103", name: "Quiet Otter", right: false }, gained: 0, holding: 80 } });
    expect(ownOutcome(wrong)).toBe("Not this time: Quiet Otter did not hold the Decoy card. Nothing is lost.");
    expect(ownOutcome(reveal({ own: { card: "HONEST", name: "Bold Koala", vote: null, gained: 0, holding: 80 } }))).toBe("You skipped this round. Nothing is lost.");
    expect(ownOutcome(reveal({ own: { card: "DECOY", name: "Cosmic Koala", vote: null, gained: 0, holding: 80 } }))).toContain("it cost you nothing");
    expect(ownOutcome(reveal())).toBeNull();
  });

  it("leaves no alias, card or vote after the reveal, and keeps the trust", () => {
    const r = reveal({ own: { card: "HONEST", name: "Bold Koala", vote: null, gained: 0, holding: 160 } });
    expect(afterCrewReveal(own({ voting: true, vote: { key: "4103", name: "Quiet Otter" } }), r))
      .toMatchObject({ key: null, name: null, card: null, crew: [], voting: false, vote: null, hint: null, hints: [], holding: 160 });
  });

  it("reads a crewReveal message, with the right votes never more than the votes cast", () => {
    const r = parseCrewReveal({ type: "crewReveal", round: 2, decoy: { key: 4102, name: "Cosmic Koala" }, votes: 5, right: 9,
      own: { card: "DECOY", name: "Cosmic Koala", vote: { key: 4103, name: "Quiet Otter", right: false }, gained: 0, holding: 40 } })!;
    expect(r).toMatchObject({ round: 2, votes: 5, right: 5, decoy: { key: "4102", name: "Cosmic Koala" } });
    expect(r.own).toMatchObject({ card: "DECOY", gained: 0, holding: 40, vote: { key: "4103", right: false } });
    expect(parseCrewReveal({ round: 1, decoy: { key: 5 }, votes: 0, right: 0 })!.decoy).toBeNull();
    expect(revealTitle(parseCrewReveal({ round: 1, votes: 0, right: 0 })!)).toBe("The round is over.");
    expect(votesLine({ votes: 0, right: 0 })).toBe("Nobody voted in this crew this round.");
    expect(parseCrewReveal("x")).toBeNull();
    expect(finalRevealLine(reveal())).toBe("The Decoy was Cosmic Koala. 3 of 4 found it.");
  });
});

describe("the classroom screen", () => {
  it("lists each crew's aliases and nothing else about them", () => {
    const html = siteHtml({ crew: klass(), band: "m68" });
    expect(words(html)).toContain("Crew 1");
    expect(words(html)).toContain("Cosmic Koala");
    expect(words(html)).toContain("Crew 2");
    expect(words(html)).toContain("The class holds 640 trust");
    expect(words(html)).not.toMatch(/hint|suggests|voted for/i);
    expect(siteHtml({ crew: klass({ crews: [] }), band: "m68" })).toContain("The crews are dealt when a round starts.");
  });

  it("reads the classroom field, keeping a reveal only while it is this round's", () => {
    const c = parseClassCrew({ unit: "trust", total: 640, round: 2, index: 5, voting: true, waiting: 3, voted: 9, ends: true, revealed: false,
      crews: [{ crew: 1, aliases: [{ key: 4101, name: "Bold Koala" }, { key: 7, name: "Bad" }] }, { crew: "x", aliases: [] }], reveal: classReveal })!;
    expect(c).toMatchObject({ total: 640, voting: true, waiting: 3, voted: 9, ends: true, revealed: false, reveal: null });
    expect(c.crews).toEqual([{ crew: 1, aliases: [{ key: "4101", name: "Bold Koala" }] }]);
    expect(parseClassCrew({ unit: "trust", total: 10, revealed: true, reveal: classRevealRead })!.reveal).toMatchObject({ votes: 7, right: 4 });
    expect(parseClassCrew({ unit: "trust", total: 10 })!.crews).toEqual([]);
    for (const bad of [null, undefined, "x", []]) expect(parseClassCrew(bad)).toBeNull();
  });

  it("counts the votes in as they come, saying how many and never whose", () => {
    const now = applyCrewVotes(klass({ voting: true, waiting: 10 }), { type: "votes", round: 2, waiting: 4, voted: 6, voter: "someone", target: 4101 })!;
    expect(now).toMatchObject({ waiting: 4, voted: 6, voting: true });
    expect(JSON.stringify(now)).not.toMatch(/someone|voter|target/);
    expect(applyCrewVotes(null, { waiting: 1, voted: 1 })).toBeNull();
  });

  it("shows the reveal once it has come: each crew's Decoy alias and its votes, and the class's totals", () => {
    const now = applyClassCrewReveal(klass({ voting: true }), { type: "crewReveal", ...classReveal, total: 700 })!;
    expect(now).toMatchObject({ revealed: true, voting: false, total: 700 });
    expect(classRevealLines(now.reveal!)).toEqual([
      "Crew 1: the Decoy was Cosmic Koala. 3 of 4 found it.",
      "Crew 2: the Decoy was Swift Heron. 1 of 3 found it.",
      "Across the class, 4 of 7 votes found the Decoy.",
    ]);
    const html = siteHtml({ crew: now, band: "m68" });
    expect(words(html)).toContain("Crew 1: the Decoy was Cosmic Koala. 3 of 4 found it.");
    expect(renderToStaticMarkup(createElement(CrewRevealPanel, { reveal: now.reveal! }))).toContain("hunt-reveal");
    expect(crewStatus(now)).toBe("This round's reveal");
    expect(crewAnnouncement(now)).toContain("Across the class");
    expect(applyClassCrewReveal(klass(), { type: "crewReveal" })).not.toBeNull();
  });

  it("says when the reveal comes while the round's last votes are out, and labels the host's button for it only then", () => {
    const ends = klass({ ends: true, voting: true, waiting: 2, voted: 8 });
    expect(revealWaitNote(ends)).toContain("Reveal the Decoy");
    expect(revealWaitNote(klass())).toBeNull();
    expect(revealWaitNote({ ...ends, revealed: true })).toBeNull();
    expect(hostNextLabel(ends, "Next question")).toBe("Reveal the Decoy");
    expect(hostNextLabel(klass(), "Next question")).toBe("Next question");
    expect(hostNextLabel({ ...ends, revealed: true }, "Show the podium")).toBe("Show the podium");
    expect(hostNextLabel(null, "Next question")).toBe("Next question");
    expect(crewStatus(ends)).toBe("Votes in: 8 of 10");
    expect(crewAnnouncement(ends)).toBe("10 votes to make.");
    expect(crewAnnouncement({ ...ends, waiting: 0, voted: 10 })).toBe("All 10 votes are in.");
    expect(words(siteHtml({ crew: ends, band: "m68" }))).toContain("Votes in 8 of 10");
  });

  it("shows only what the class holds before the game and at its end", () => {
    expect(words(siteHtml({ crew: klass(), band: "k2", variant: "lobby" }))).not.toContain("Crew 1");
    const final = siteHtml({ crew: klass({ revealed: true, reveal: classRevealRead, crews: [] }), band: "k2", variant: "final" });
    expect(words(final)).toContain("Across the class");
    expect(words(final)).not.toContain("The crews");
    expect(words(renderToStaticMarkup(createElement(CrewRail, { crew: klass() })))).toContain("The class holds 640 trust");
  });
});

describe("every Trust No One screen", () => {
  it("uses none of the words this game must never say, and no brand", () => {
    const r = reveal({ own: { card: "DECOY", name: "Bold Koala", vote: { key: "4103", name: "Quiet Otter", right: false }, gained: 0, holding: 80 } });
    const screens = [
      phoneHtml(), phoneHtml({ crew: own({ card: "DECOY" }) }), phoneHtml({ hints: [mate] }), phoneHtml({ crew: own({ voting: true }) }),
      phoneHtml({ crew: own({ voting: true }), sent: { key: "4103" } }), phoneHtml({ crew: own({ voting: true }), sent: { key: null } }),
      phoneHtml({ crew: own({ voting: true, vote: { key: "4103", name: "Quiet Otter" } }) }),
      phoneHtml({ crew: own({ voting: true, crew: [] }) }), phoneHtml({ crew: own({ key: null, name: null, card: null, crew: [] }), reveal: r }),
      phoneHtml({ reveal: r }), phoneHtml({ reveal: reveal({ own: { card: "HONEST", name: "Bold Koala", vote: null, gained: 0, holding: 80 } }) }),
      renderToStaticMarkup(createElement(ShareHint, { sent: null, pending: false, onShare: () => undefined })),
      renderToStaticMarkup(createElement(ShareHint, { sent: 0, pending: false, onShare: () => undefined })),
      renderToStaticMarkup(createElement(CrewHints, { hints: [mate], band: "h912" })),
      siteHtml({ crew: klass(), band: "m68" }), siteHtml({ crew: klass({ ends: true, voting: true, waiting: 1, voted: 4 }), band: "m68" }),
      siteHtml({ crew: klass({ revealed: true, reveal: classRevealRead }), band: "m68" }),
      siteHtml({ crew: klass(), band: "k2", variant: "lobby" }), siteHtml({ crew: klass({ revealed: true, reveal: classRevealRead }), band: "k2", variant: "final" }),
      renderToStaticMarkup(createElement(CrewRail, { crew: klass() })),
    ];
    for (const html of screens) {
      expect(html.length).toBeGreaterThan(40);
      expect(words(html)).not.toMatch(FORBIDDEN);
      expect(words(html)).not.toMatch(/International Schooling|\bIS\b|Something went wrong/);
    }
  });

  it("says every sentence of the game in safe words", () => {
    const how = HOW_TO_PLAY.TRUST_NO_ONE;
    const consent = consentCategory("DEDUCTION");
    const said = [...how.teacher, how.students, how.tip, consent.about, consent.withYes, consent.withoutYes, consent.covers ?? "",
      readFileSync("src/lib/crew.ts", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").split("\n").filter((l) => /"|`/.test(l)).join("\n")];
    for (const line of said) {
      expect(line).not.toMatch(FORBIDDEN);
      expect(line).not.toMatch(/International Schooling|\bIS\b|Something went wrong/);
    }
    expect(gamesList(consent)).toBe("Fossil Hunt and Trust No One");
    expect(consent.covers).toContain("A vote is about an alias, never a classmate");
    expect(how.students).toContain("never a classmate");
  });

  it("never draws a student beside an alias, a hint or a vote", () => {
    // The components take no player, no name list, no leaderboard and no hint sender but an alias: there is no prop to put a student in.
    for (const file of ["src/components/live/CrewPhone.tsx", "src/components/live/CrewSite.tsx", "src/lib/crew.ts"]) {
      const code = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
      expect(code, file).not.toMatch(/nameOf|shownName|leaderboard|playerId|userId|Ranked|CharacterAvatar|PlayerBadge|hideNames/);
      expect(code, file).not.toContain("dangerouslySetInnerHTML");
    }
  });

  it("has only theme colours in its styles", () => {
    const css = readFileSync("src/theme/game-looks.css", "utf8");
    const crewCss = css.slice(css.indexOf("/* Trust No One"));
    expect(crewCss.length).toBeGreaterThan(200);
    expect(crewCss).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
  });

  it("is wired into the phone, the host screen, the mode's card and the consent switch", () => {
    const stage = readFileSync("src/components/Stage.tsx", "utf8");
    expect(stage).toContain('value: "TRUST_NO_ONE", label: "Trust No One"');
    expect(stage).toContain('DEDUCTION_MODES: GameModeValue[] = ["FOSSIL_HUNT", "TRUST_NO_ONE"]');
    const form = readFileSync("src/components/HostGame.tsx", "utf8");
    expect(form).toContain('const crewing = mode === "TRUST_NO_ONE";');
    expect(form).toContain("const picking = taking || hunting || striking || crewing;");
    const note = form.slice(form.indexOf("{crewing && ("), form.indexOf("{brawling && (")).replace(/\s+/g, " ");
    expect(note).toContain("crews of 4 to 6");
    expect(note).toContain("Only signed-in students can join");
    expect(note).toContain("right answer is always shown");
    const host = readFileSync("src/components/live/HostScreen.tsx", "utf8");
    expect(host).toContain('case "votes":');
    expect(host).toContain('case "crewReveal":');
    const player = readFileSync("src/components/PlayerGame.tsx", "utf8");
    for (const type of ["crew", "crewHint", "crewHints", "hintAck", "voteAck", "crewReveal"]) expect(player).toContain(`case "${type}":`);
  });
});
