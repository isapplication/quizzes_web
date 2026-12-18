import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EnergyBar, MonsterBrawl } from "../../components/live/MonsterBrawl";
import { LaserTag, TagRail } from "../../components/live/LaserTag";
import type { BrawlState, TagState } from "../../lib/combat";

const brawl: BrawlState = {
  game: "MONSTER_BRAWL", monster: "BLOB", monsterLabel: "Blobby", toughness: "NORMAL",
  energy: 40, left: 22, taken: 18, hit: 8, scored: true, beaten: false,
};

const tag: TagState = {
  game: "LASER_TAG", lit: 12, scored: true,
  teams: [
    { team: 1, name: "Falcons", lit: 7, total: 23 },
    { team: 2, name: "Owls", lit: 5, total: 8 },
  ],
};

const brawlHtml = (props: Parameters<typeof MonsterBrawl>[0]) => renderToStaticMarkup(createElement(MonsterBrawl, props));
const tagHtml = (props: Parameters<typeof LaserTag>[0]) => renderToStaticMarkup(createElement(LaserTag, props));

describe("Monster Brawl's screen", () => {
  it("says the monster's energy in words beside the picture, and draws the picture for nobody to read", () => {
    const out = brawlHtml({ brawl, band: "e35", lit: true });
    expect(out).toContain('aria-label="Blobby, 22 / 40 energy left"');
    expect(out).toContain("Blobby");
    expect(out).toContain(">−8<");
    // The monster itself is decoration: the words above carry it for a screen reader.
    expect(out).toContain('class="brawl-art" viewBox="0 0 100 100" aria-hidden="true"');
    expect(out).not.toMatch(/#[0-9a-f]{3,6}|rgb\(/i);
  });

  it("gives the energy bar a progress role with the numbers on it", () => {
    const out = renderToStaticMarkup(createElement(EnergyBar, { brawl }));
    expect(out).toContain('role="progressbar"');
    expect(out).toContain('aria-valuemax="40"');
    expect(out).toContain('aria-valuenow="22"');
    expect(out).toContain('aria-valuetext="22 / 40 energy left"');
  });

  it("lets the beaten monster rest rather than showing it hurt", () => {
    const out = brawlHtml({ brawl: { ...brawl, beaten: true, left: 0 }, band: "k2" });
    expect(out).toContain("is-beaten");
    // Closed eyes and a "z", not a wound: the monster runs out of energy and naps.
    expect(out).toContain("brawl-zzz");
    expect(out).not.toContain("brawl-white");
  });

  it("names no player: no name, no avatar, no place", () => {
    const out = brawlHtml({ brawl, band: "m68", lit: true }) + tagHtml({ tag, band: "m68", lit: true });
    expect(out).not.toMatch(/Player|avatar|1st|2nd/i);
  });
});

describe("Laser Tag's screen", () => {
  it("labels every board with its team and targets, in the team's own colour", () => {
    const out = tagHtml({ tag, band: "e35", lit: true });
    expect(out).toContain('aria-label="Falcons, 23 targets"');
    expect(out).toContain('aria-label="Owls, 8 targets"');
    expect(out).toContain('aria-label="Team target boards"');
    expect(out).toContain(">+7<");
    expect(out).toContain('class="tag-slot team-1"');
    expect(out).not.toMatch(/#[0-9a-f]{3,6}|rgb\(/i);
  });

  it("shows one team's board only on that team's phone", () => {
    const out = tagHtml({ tag, band: "k2", variant: "mine", team: 2 });
    expect(out).toContain("Owls");
    expect(out).not.toContain("Falcons");
  });

  it("gives the team rail a progress role, and draws nothing when there is no team yet", () => {
    expect(renderToStaticMarkup(createElement(TagRail, { tag, team: 1 }))).toContain('aria-valuetext="Falcons, 23 targets"');
    expect(renderToStaticMarkup(createElement(TagRail, { tag: { ...tag, teams: [] }, team: 1 }))).toBe("");
  });
});
