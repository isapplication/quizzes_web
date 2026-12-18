import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  type BrawlState, brawlAnnouncement, brawlLobbyLine, brawlOutcome, brawlPlayerText, brawlStatus, combatLobbyLine,
  energyPercent, energyText, lampUnits, litCueTimes, MAX_LAMPS, MONSTERS, monsterLabel, parseCombat, type TagState,
  tagAnnouncement, tagOutcome, tagPercent, tagPlayerText, tagStatus, tagTeamLabel, TOUGHNESS,
} from "../../lib/combat";

const brawl = (over: Partial<BrawlState> = {}): BrawlState => ({
  game: "MONSTER_BRAWL", monster: "BLOB", monsterLabel: "Blobby", toughness: "NORMAL",
  energy: 40, left: 22, taken: 18, hit: 8, scored: true, beaten: false, ...over,
});

const tag = (over: Partial<TagState> = {}): TagState => ({
  game: "LASER_TAG", lit: 12, scored: true,
  teams: [
    { team: 1, name: "Falcons", lit: 7, total: 23 },
    { team: 2, name: "Owls", lit: 5, total: 8 },
  ],
  ...over,
});

describe("the Combat games: reading the game server's field", () => {
  it("ignores anything that is not one of the two games", () => {
    expect(parseCombat(null)).toBeNull();
    expect(parseCombat("MONSTER_BRAWL")).toBeNull();
    expect(parseCombat({ game: "SOMETHING_ELSE" })).toBeNull();
    expect(parseCombat({ theme: "SKYLINE", goal: 48 })).toBeNull();
  });

  it("reads a Monster Brawl field, and falls back where a value is missing or strange", () => {
    const b = parseCombat({ game: "MONSTER_BRAWL", monster: "SPROUT", monsterLabel: "Sprout", toughness: "HARD",
      energy: 51, left: 15, taken: 36, hit: 10, scored: true, beaten: false });
    expect(b).toMatchObject({ game: "MONSTER_BRAWL", monster: "SPROUT", toughness: "HARD", energy: 51, left: 15 });
    const odd = parseCombat({ game: "MONSTER_BRAWL", monster: "DRAGON", toughness: "IMPOSSIBLE", energy: -3, hit: -9 });
    // An unknown monster or toughness never breaks the screen: it reads as the gentlest default.
    expect(odd).toMatchObject({ monster: "BLOB", monsterLabel: "Blobby", toughness: "NORMAL", energy: 0, hit: 0 });
  });

  it("reads a Laser Tag field and names a team the server left unnamed", () => {
    const t = parseCombat({ game: "LASER_TAG", lit: 9, scored: true,
      teams: [{ team: 1, name: "Owls", lit: 4, total: 10 }, { team: 2, lit: -1, total: 5 }, null] });
    expect(t?.game).toBe("LASER_TAG");
    expect((t as TagState).teams).toHaveLength(2);
    expect((t as TagState).teams[1]).toMatchObject({ name: "Team 2", lit: 0, total: 5 });
  });

  it("names every monster a teacher can pick", () => {
    expect(MONSTERS.map((m) => m.value)).toEqual(["BLOB", "SPROUT", "PEBBLE", "CLOUD"]);
    for (const m of MONSTERS) expect(monsterLabel(m.value)).toBe(m.label);
    // The toughness levels are the three the scoring model knows (Combat.Toughness).
    expect(TOUGHNESS.map((t) => [t.value, t.percent])).toEqual([["EASY", 50], ["NORMAL", 70], ["HARD", 85]]);
  });
});

describe("Monster Brawl: what the screens say", () => {
  it("draws the monster's energy as a share and writes it out as well", () => {
    expect(energyPercent(brawl())).toBeCloseTo(55);
    expect(energyText(brawl())).toBe("22 / 40");
    expect(energyPercent(brawl({ energy: 0, left: 0 }))).toBe(0);
    expect(energyPercent(brawl({ left: 99 }))).toBe(100);
  });

  it("says what the round did, and what is left", () => {
    expect(brawlStatus(brawl())).toBe("−8 energy this round · 22 to go");
    expect(brawlStatus(brawl({ hit: 0 }))).toBe("No energy off this round · 22 to go");
    expect(brawlStatus(brawl({ beaten: true, left: 0 }))).toContain("Blobby is out of energy");
  });

  it("ends on what the class did, never on a loss", () => {
    expect(brawlOutcome(brawl({ beaten: true, left: 0, taken: 40 }))).toBe("The class beat Blobby!");
    expect(brawlOutcome(brawl())).toBe("So close: the class took 18 energy off Blobby, 22 to go");
  });

  it("tells a player what the class did, and never what they did wrong", () => {
    expect(brawlPlayerText(brawl())).toBe("The class took 8 energy off Blobby");
    expect(brawlPlayerText(brawl({ hit: 0 }))).toBe("Blobby held on this round");
    // A poll or a slide scores nothing: the phone says nothing rather than "no energy".
    expect(brawlPlayerText(brawl({ scored: false }))).toBeNull();
  });

  it("names nobody: not in the status line, the announcement or the lobby line", () => {
    const words = [brawlStatus(brawl()), brawlAnnouncement(brawl()), brawlOutcome(brawl()), brawlLobbyLine(brawl())].join(" ");
    expect(words).toContain("the class");
    expect(words.toLowerCase()).not.toContain("player");
    expect(brawlLobbyLine(brawl())).toBe("Monster Brawl · Blobby, 40 energy (Normal, 70%)");
    expect(combatLobbyLine(brawl())).toBe(brawlLobbyLine(brawl()));
  });
});

describe("Laser Tag: what the screens say", () => {
  it("counts targets by team, in words as well as colour", () => {
    expect(tagTeamLabel(tag().teams[0])).toBe("Falcons, 23 targets");
    expect(tagTeamLabel({ team: 3, name: "Bats", lit: 1, total: 1 })).toBe("Bats, 1 target");
    expect(tagStatus(tag())).toBe("12 targets lit this round");
    expect(tagStatus(tag({ lit: 0 }))).toBe("No targets lit this round");
    expect(tagLobbyLineOf(tag())).toBe("Laser Tag · 2 teams lighting targets");
  });

  it("draws the leading team full height and the others against it", () => {
    expect(tagPercent(tag().teams[0], tag())).toBe(100);
    expect(Math.round(tagPercent(tag().teams[1], tag()))).toBe(35);
  });

  it("never draws more lamps than the board holds, and always lights at least one new one", () => {
    const many = tag({ teams: [{ team: 1, name: "Falcons", lit: 1, total: 400 }] });
    const units = lampUnits(many.teams[0], many);
    expect(units.old + units.fresh).toBeLessThanOrEqual(MAX_LAMPS);
    expect(units.fresh).toBeGreaterThanOrEqual(1);
    const none = lampUnits({ team: 2, name: "Owls", lit: 0, total: 0 }, many);
    expect(none.old + none.fresh).toBe(0);
  });

  it("tells a player what their team did, and never names the one who missed", () => {
    expect(tagPlayerText(tag(), 1)).toBe("Your team lit 7 targets");
    expect(tagPlayerText(tag({ teams: [{ team: 1, name: "Falcons", lit: 0, total: 23 }] }), 1))
      .toBe("No targets this time: the ones you lit stay lit");
    expect(tagPlayerText(tag({ scored: false }), 1)).toBeNull();
    expect(tagPlayerText(tag(), 9)).toBeNull();
    expect(tagAnnouncement(tag())).toBe("Falcons lit 7 targets, 23 in all. Owls lit 5 targets, 8 in all.");
    // Once the game is over there is no round left to speak of: totals only.
    expect(tagOutcome(tag())).toBe("Falcons lit 23 targets. Owls lit 8 targets.");
  });

  it("plays one cue per team that lit something, one after another", () => {
    expect(litCueTimes(tag())).toEqual([0, 400]);
    expect(litCueTimes(tag({ teams: [{ team: 1, name: "Falcons", lit: 0, total: 3 }] }))).toEqual([]);
  });
});

/** The lobby line, through the shared entry point, so a new game cannot be forgotten there. */
function tagLobbyLineOf(t: TagState): string {
  return combatLobbyLine(t);
}

describe("what the Combat screens may never do", () => {
  it("has no player name, id or avatar anywhere in the model or either picture", () => {
    const files = ["src/lib/combat.ts", "src/components/live/MonsterBrawl.tsx", "src/components/live/LaserTag.tsx"];
    for (const f of files) {
      const text = readFileSync(f, "utf8");
      // C2: these games are the class against a monster, or team against team. A player never appears on them.
      expect(text, f).not.toMatch(/\bplayerId\b|\bnameOf\b|CharacterAvatar|PlayerBadge/);
    }
  });

  it("keeps the words gentle: nothing a class reads is violent or gory", () => {
    const beaten = brawl({ beaten: true, left: 0, taken: 40 });
    const said = [
      brawlStatus(brawl()), brawlStatus(beaten), brawlAnnouncement(brawl()), brawlAnnouncement(beaten),
      brawlOutcome(brawl()), brawlOutcome(beaten), brawlPlayerText(brawl()) ?? "", brawlPlayerText(beaten) ?? "",
      brawlLobbyLine(brawl()), tagStatus(tag()), tagAnnouncement(tag()), combatLobbyLine(tag()),
      tagPlayerText(tag(), 1) ?? "", tagTeamLabel(tag().teams[0]),
    ].join(" ");
    expect(said).not.toMatch(/\bblood\b|\bkill(ed|s)?\b|\bdead\b|\bweapon\b|\bgun\b|\bshoot\b|\bwound|\bhurt\b|\battack/i);
  });
});
