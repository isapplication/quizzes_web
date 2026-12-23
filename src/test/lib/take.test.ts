import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  afterPick, amount, applyPicks, classAnnouncement, classFacts, classOutcome, classStatus, type ClassTake, givenLine,
  holdingText, isTakeGame, kindLabel, movedText, openedItself, parseClassTake, parsePickAck, parsePlayerTake, type PickAck,
  pickGave, type PickKind, pickOptions, pickPrompt, picksText, type PlayerTake, revealText, shieldText, takeGameLabel,
  takeLobbyLine, unitOf,
} from "../../lib/take";
import { CONSENT_CATEGORIES, consentCategory, gamesList } from "../../lib/consentGames";

const mine = (over: Partial<PlayerTake> = {}): PlayerTake => ({
  game: "CHEST_QUEST", unit: "gold", holding: 120, given: 0, shield: false, pick: null, last: null, ...over,
});

const klass = (over: Partial<ClassTake> = {}): ClassTake => ({
  game: "CHEST_QUEST", unit: "gold", total: 2340, index: 3, waiting: 8, opened: 12, moved: 34, ...over,
});

const ack = (over: Partial<PickAck> = {}): PickAck => ({
  index: 3, accepted: true, message: null, choice: 1, kind: "GOLD_MEDIUM", gained: 25, holding: 145, shield: false,
  reveal: ["GOLD_SMALL", "GOLD_MEDIUM", "TAKE_BIG"], ...over,
});

const KINDS: PickKind[] = ["GOLD_SMALL", "GOLD_MEDIUM", "GOLD_LARGE", "DOUBLE", "TAKE_SMALL", "TAKE_BIG", "CRACKED", "LOCKED",
  "COLLECT", "SHIELD", "TAKE"];

describe("the collect-and-take games: reading the game server's fields", () => {
  it("ignores anything that is not one of the three games", () => {
    expect(parsePlayerTake(null)).toBeNull();
    expect(parsePlayerTake("CHEST_QUEST")).toBeNull();
    expect(parsePlayerTake({ game: "MONSTER_BRAWL", energy: 40 })).toBeNull();
    expect(parseClassTake(undefined)).toBeNull();
    expect(parseClassTake({ game: "LASER_TAG" })).toBeNull();
    expect(isTakeGame("GEM_RUSH")).toBe(true);
    expect(isTakeGame("CLASSIC")).toBe(false);
  });

  it("reads a player's own field: the holding, what was collected from them, a waiting pick and the last one", () => {
    const t = parsePlayerTake({ game: "GEM_RUSH", unit: "gems", holding: 85, given: 2, shield: true, pick: 4,
      last: { index: 3, kind: "SHIELD", gained: 10 } });
    expect(t).toEqual({ game: "GEM_RUSH", unit: "gems", holding: 85, given: 2, shield: true, pick: 4,
      last: { index: 3, kind: "SHIELD", gained: 10 } });
  });

  it("falls back where a value is missing or strange, and never shows a negative holding", () => {
    const t = parsePlayerTake({ game: "CODE_BREAKER", unit: "dollars", holding: -5, given: "x", pick: "soon",
      last: { index: 1, kind: "JACKPOT", gained: 999 } });
    // An unknown unit reads as the game's own, an unknown kind as no last pick, and a pick that is not a number as none.
    expect(t).toEqual({ game: "CODE_BREAKER", unit: "credits", holding: 0, given: 0, shield: false, pick: null, last: null });
    // The first question's index is 0, and a pick can be waiting on it.
    expect(parsePlayerTake({ game: "CHEST_QUEST", pick: 0 })?.pick).toBe(0);
    expect(unitOf("CHEST_QUEST")).toBe("gold");
    expect(unitOf("GEM_RUSH")).toBe("gems");
  });

  it("reads the classroom screen's field, which holds totals and no player", () => {
    const raw = { game: "CHEST_QUEST", unit: "gold", total: 2340, index: 3, waiting: 8, opened: 12, moved: 34 };
    expect(parseClassTake(raw)).toEqual(klass());
    expect(Object.keys(parseClassTake({ ...raw, taker: "Layla", from: ["Omar"] })!).sort())
      .toEqual(["game", "index", "moved", "opened", "total", "unit", "waiting"]);
  });

  it("moves the counts as picks come in, and keeps the game and its unit", () => {
    const next = applyPicks(klass(), { type: "picks", index: 3, waiting: 7, opened: 13, moved: 46, total: 2365 });
    expect(next).toEqual(klass({ waiting: 7, opened: 13, moved: 46, total: 2365 }));
    // A message with no total leaves the total as it was; one that comes before any `take` field changes nothing.
    expect(applyPicks(klass(), { index: 3, waiting: 0, opened: 20, moved: 46 })?.total).toBe(2340);
    // While picks are out the counts come alone, and neither the total nor what the takes moved changes.
    expect(applyPicks(klass(), { type: "picks", index: 3, waiting: 5, opened: 15 }))
      .toEqual(klass({ waiting: 5, opened: 15 }));
    expect(applyPicks(null, { index: 3, waiting: 7, opened: 13, moved: 46 })).toBeNull();
  });

  it("reads a pick's answer, with what all three held", () => {
    const a = parsePickAck({ type: "pickAck", index: 3, accepted: true, choice: 1, kind: "GOLD_MEDIUM", gained: 25,
      holding: 145, shield: false, reveal: ["GOLD_SMALL", "GOLD_MEDIUM", "TAKE_BIG"] });
    expect(a).toEqual(ack());
    // Gem Rush reveals nothing, and a reveal that is not three known kinds is dropped rather than half shown.
    expect(parsePickAck({ index: 1, accepted: true, choice: 0, kind: "COLLECT", gained: 25, holding: 25 }).reveal).toBeNull();
    expect(parsePickAck({ index: 1, accepted: true, choice: 0, kind: "GOLD_SMALL", reveal: ["GOLD_SMALL", "MYSTERY", "DOUBLE"] }).reveal).toBeNull();
  });

  it("keeps the server's own words for a refused pick", () => {
    const no = parsePickAck({ index: 3, accepted: false, reason: "The class has moved on, so this pick was made for you." });
    expect(no.accepted).toBe(false);
    expect(no.message).toBe("The class has moved on, so this pick was made for you.");
    expect(parsePickAck({ index: 3, accepted: false, message: "Already picked.", reason: "twice" }).message).toBe("Already picked.");
    expect(parsePickAck({ index: 3, accepted: false }).message).toBeNull();
  });

  it("takes an accepted pick into what the player holds, and leaves a refused one alone", () => {
    const before = mine({ pick: 3, given: 2 });
    expect(afterPick(before, ack())).toEqual(mine({ holding: 145, pick: null, given: 2,
      last: { index: 3, kind: "GOLD_MEDIUM", gained: 25 } }));
    expect(afterPick(before, ack({ accepted: false }))).toBe(before);
    expect(afterPick(mine({ game: "GEM_RUSH", unit: "gems", pick: 3 }), ack({ kind: "SHIELD", gained: 10, holding: 130, shield: true, reveal: null })).shield)
      .toBe(true);
  });
});

describe("the collect-and-take games: what the screens say", () => {
  it("counts gold, credits and gems in words", () => {
    expect(amount(25, "gold")).toBe("25 gold");
    expect(amount(1, "gold")).toBe("1 gold");
    expect(amount(1, "credits")).toBe("1 credit");
    expect(amount(15, "credits")).toBe("15 credits");
    expect(amount(1, "gems")).toBe("1 gem");
    expect(amount(1250, "gems")).toBe("1,250 gems");
    expect(holdingText(mine())).toBe("120 gold");
  });

  it("names each game, its pick and its three buttons", () => {
    expect(takeGameLabel("CHEST_QUEST")).toBe("Chest Quest");
    expect(takeGameLabel("CODE_BREAKER")).toBe("Code Breaker");
    expect(takeGameLabel("GEM_RUSH")).toBe("Gem Rush");
    expect(pickPrompt("CHEST_QUEST")).toBe("Pick a chest");
    expect(pickPrompt("CODE_BREAKER")).toBe("Guess the code");
    expect(pickOptions("CHEST_QUEST").map((o) => o.label)).toEqual(["Chest 1", "Chest 2", "Chest 3"]);
    expect(pickOptions("CODE_BREAKER").map((o) => o.label)).toEqual(["Code 1", "Code 2", "Code 3"]);
    // Gem Rush's three are in the order the server numbers them: 0 collect, 1 shield, 2 take.
    expect(pickOptions("GEM_RUSH").map((o) => o.label)).toEqual(["Collect", "Shield", "Take"]);
    expect(pickOptions("GEM_RUSH")[2].text).toBe("A little from the whole class");
    for (const game of ["CHEST_QUEST", "CODE_BREAKER", "GEM_RUSH"] as const) {
      expect(pickOptions(game)).toHaveLength(3);
      expect(takeLobbyLine(game)).toContain(takeGameLabel(game));
    }
  });

  it("says what a pick gave, and that a take came from the class rather than from anyone", () => {
    expect(pickGave("GOLD_MEDIUM", 25, "gold")).toBe("A chest of 25 gold!");
    expect(pickGave("DOUBLE", 40, "gold")).toBe("A double: 40 gold more");
    expect(pickGave("TAKE_SMALL", 12, "gold")).toBe("A small take: 12 gold from the class");
    expect(pickGave("TAKE_BIG", 30, "gold")).toBe("A big take: 30 gold from the class");
    expect(pickGave("CRACKED", 30, "credits")).toBe("That was the code: 30 credits from the class");
    expect(pickGave("COLLECT", 25, "gems")).toBe("You collected 25 gems");
    expect(pickGave("SHIELD", 10, "gems")).toBe("Shield up, and 10 gems. The next take passes you by.");
    expect(pickGave("TAKE", 30, "gems")).toBe("A take: 30 gems from the class");
  });

  it("never makes a wrong guess sound like a loss", () => {
    expect(pickGave("LOCKED", 0, "credits")).toBe("Not the code this time. Nothing lost: what you hold is yours.");
  });

  it("shows what the other two held once the pick is made", () => {
    expect(revealText("CHEST_QUEST", ack())).toBe("The other two held a little gold and a big take.");
    expect(revealText("CODE_BREAKER", ack({ kind: "LOCKED", gained: 0, choice: 0, reveal: ["LOCKED", "LOCKED", "CRACKED"] })))
      .toBe("The code was number 3.");
    // The student found the code: there is nothing more to reveal. And Gem Rush has no hidden choice at all.
    expect(revealText("CODE_BREAKER", ack({ kind: "CRACKED", choice: 2, reveal: ["LOCKED", "LOCKED", "CRACKED"] }))).toBeNull();
    expect(revealText("GEM_RUSH", ack({ kind: "COLLECT", reveal: null }))).toBeNull();
  });

  it("tells a device its own small change in one quiet line, and never who", () => {
    expect(givenLine(mine({ given: 2 }))).toBe("The class's takes collected 2 gold from you.");
    expect(givenLine(mine({ game: "GEM_RUSH", unit: "gems", given: 1 }))).toBe("The class's takes collected 1 gem from you.");
    expect(givenLine(mine())).toBeNull();
  });

  it("marks a shield in Gem Rush only", () => {
    expect(shieldText(mine({ game: "GEM_RUSH", unit: "gems", shield: true }))).toBe("Shield up");
    expect(shieldText(mine({ game: "GEM_RUSH", unit: "gems" }))).toBeNull();
    expect(shieldText(mine({ shield: true }))).toBeNull();
  });

  it("says so when a pick the student left opened itself, as something gained and never lost", () => {
    expect(openedItself("CHEST_QUEST", { index: 2, kind: "GOLD_SMALL", gained: 10 }, "gold")).toBe("Your chest opened by itself: 10 gold");
    expect(openedItself("CODE_BREAKER", { index: 2, kind: "LOCKED", gained: 0 }, "credits")).toBe("Your guess was made for you. Nothing lost.");
    expect(openedItself("GEM_RUSH", { index: 2, kind: "COLLECT", gained: 25 }, "gems")).toBe("Your gems were collected for you: 25 gems");
  });

  it("gives the classroom screen numbers: picks made, what the takes moved, what the class holds", () => {
    expect(picksText(klass())).toBe("12 of 20 picks made");
    expect(picksText(klass({ waiting: 0, opened: 1 }))).toBe("1 of 1 pick made");
    expect(picksText(klass({ waiting: 0, opened: 0 }))).toBe("No picks this round");
    expect(movedText(klass())).toBe("Takes moved 34 gold this round");
    expect(movedText(klass({ moved: 0 }))).toBe("No takes this round");
    // What the takes moved is said once every pick is in, never while one student's pick could be read off it.
    expect(classStatus(klass())).toBe("12 of 20 picks made");
    expect(classStatus(klass({ waiting: 0, opened: 20 }))).toBe("20 of 20 picks made · takes moved 34 gold this round");
    expect(classStatus(klass({ waiting: 0, opened: 20, moved: 0 }))).toBe("20 of 20 picks made · no takes this round");
    expect(classStatus(klass({ waiting: 0, opened: 0, moved: 0 }))).toBe("No picks this round · the class holds 2,340 gold");
    expect(classFacts(klass())).toEqual([
      { label: "The class holds", value: "2,340 gold" },
      { label: "Picks made", value: "12 of 20" },
      { label: "Moved by takes this round", value: "When every pick is in" },
    ]);
    expect(classFacts(klass({ waiting: 0, opened: 20 }))[2]).toEqual({ label: "Moved by takes this round", value: "34 gold" });
    expect(classOutcome(klass())).toBe("The class finished with 2,340 gold between them.");
  });

  it("reads out the round twice at most, not once a pick", () => {
    // While picks are still coming in the line does not change, so a screen reader is not told about each one.
    expect(classAnnouncement(klass({ waiting: 20, opened: 0 }))).toBe(classAnnouncement(klass({ waiting: 8, opened: 12 })));
    expect(classAnnouncement(klass())).toBe("20 picks to make this round.");
    expect(classAnnouncement(klass({ waiting: 0, opened: 20 })))
      .toBe("All 20 picks are in. Takes moved 34 gold this round. The class holds 2,340 gold.");
    expect(classAnnouncement(klass({ waiting: 0, opened: 0, moved: 0 }))).toBe("No picks this round. The class holds 2,340 gold.");
  });

  it("uses no word that makes a classmate a target, anywhere", () => {
    const said = [
      ...KINDS.map((k) => kindLabel(k)), ...KINDS.map((k) => pickGave(k, 12, "gold")),
      ...(["CHEST_QUEST", "CODE_BREAKER", "GEM_RUSH"] as const).flatMap((g) => [
        takeLobbyLine(g), pickPrompt(g), ...pickOptions(g).flatMap((o) => [o.label, o.text]),
        openedItself(g, { index: 1, kind: "COLLECT", gained: 5 }, unitOf(g)),
      ]),
      givenLine(mine({ given: 3 })) ?? "", classStatus(klass()), classAnnouncement(klass()), classOutcome(klass()),
      revealText("CHEST_QUEST", ack()) ?? "", ...CONSENT_CATEGORIES.flatMap((c) => [c.label, c.about, c.withYes, c.withoutYes]),
    ].join(" ");
    expect(said).not.toMatch(/\bsteal|\bstole|\brob(s|bed|bing|ber)?\b|\bhack|\battack|\bvictim|\bthief|\bloot|\braid/i);
    // Every take is said to come "from the class", whatever the game calls it.
    for (const k of ["TAKE_SMALL", "TAKE_BIG", "CRACKED", "TAKE"] as const) {
      expect(pickGave(k, 12, "gold"), k).toMatch(/from the class$/);
    }
  });

  it("has only theme colours in its styles, and a visible focus ring on the pick's buttons", () => {
    const css = readFileSync("src/theme/game-looks.css", "utf8");
    const mineCss = css.slice(css.indexOf("/* The collect-and-take games"));
    expect(mineCss.length).toBeGreaterThan(500);
    expect(mineCss).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
    expect(mineCss).toContain(".take-opt:focus-visible { outline: 4px solid var(--stage-ink)");
    // The captions sit as ink on a light pill, so they read over any stage background.
    expect(mineCss).toContain(".take-pick-gave");
    expect(mineCss).toMatch(/\.take-pick-note, \.take-note \{[^}]*color: var\(--g-ink\); background: color-mix\(in oklab, var\(--g-white\) 88%, transparent\)/);
  });
});

describe("the consent games' categories", () => {
  it("has the categories the API knows, each with its own games", () => {
    // The third, DEDUCTION, is Fossil Hunt's (hunt.test.ts); the last two are the prize packs and profiles (rewardsProfiles.test.ts).
    expect(CONSENT_CATEGORIES.map((c) => c.value)).toEqual(["COMBAT", "TAKE", "DEDUCTION", "RANDOM_REWARD", "PROFILE"]);
    expect(gamesList(consentCategory("COMBAT"))).toBe("Monster Brawl, Laser Tag, and Strike and Shield");
    expect(gamesList(consentCategory("TAKE"))).toBe("Chest Quest, Code Breaker and Gem Rush");
    expect(consentCategory("TAKE").label).toBe("Collect-and-take games");
  });

  it("reads a name that is not a category as the first one, so a hand-typed link still shows a page", () => {
    expect(consentCategory("PIRATES").value).toBe("COMBAT");
    expect(consentCategory(undefined).value).toBe("COMBAT");
  });

  it("tells an admin that a student with no yes is never left out, and never collected from", () => {
    for (const c of CONSENT_CATEGORIES) {
      expect(c.withoutYes, c.value).toContain("still plays every question");
      expect(c.withoutYes, c.value).toContain("the class is never told");
    }
    expect(consentCategory("TAKE").withoutYes).toContain("nothing is ever collected from them");
  });
});
