import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BuildRail, Skyline } from "../../components/live/Skyline";
import type { BuildState } from "../../lib/build";
import type { Band } from "../../lib/gameLook";

const build: BuildState = {
  theme: "SKYLINE", goalLevel: "NORMAL", goal: 48, classTotal: 31, added: 12, scored: true, reached: false,
  teams: [
    { team: 1, name: "Falcons", added: 7, total: 23 },
    { team: 2, name: "Owls", added: 5, total: 8 },
  ],
};

const html = (props: Parameters<typeof Skyline>[0]) => renderToStaticMarkup(createElement(Skyline, props));

describe("Skyline (Build Together)", () => {
  it("labels every building with its team and blocks, and the row with the class goal", () => {
    const out = html({ build, band: "e35", lit: true });
    expect(out).toContain('aria-label="Falcons, 23 blocks"');
    expect(out).toContain('aria-label="Owls, 8 blocks"');
    expect(out).toContain('aria-label="Team buildings. Class goal: 31 / 48 blocks"');
    expect(out).toContain(">+7<");
    expect(out).toContain("23 blocks");
    // Each building is its team's colour, from the school's Brand, never a raw colour.
    expect(out).toContain('class="sky-plot team-1"');
    expect(out).not.toMatch(/#[0-9a-f]{3,6}|rgb\(/i);
  });

  it("scales each building to its share of the sky and puts the goal line at the average a team needs", () => {
    const out = html({ build, band: "h912" });
    expect(out).toMatch(/--goal:80(\.0+)?%/);
    expect(out).toMatch(/--h:76\.66\d*%/);
    expect(out).toContain("--teams:2");
    // 23 blocks: 16 standing and 7 new; without "lit" none is marked new.
    expect(out.match(/class="sky-block"/g)?.length).toBe(23 + 8);
    expect(out).not.toContain("is-new");
  });

  it("marks only the blocks just added as new when lit", () => {
    const out = html({ build, band: "k2", lit: true });
    expect(out.match(/sky-block is-new/g)?.length).toBe(12);
  });

  it("draws a different top for each grade family over the same blocks", () => {
    const caps = (["k2", "e35", "m68", "h912"] as Band[]).map((band) => {
      const out = html({ build, band });
      expect(out).toContain(`data-band="${band}"`);
      return out.match(/<svg class="sky-cap"[^]*?<\/svg>/)?.[0];
    });
    expect(new Set(caps).size).toBe(4);
  });

  it("shows only the player's own building on a phone, with the class progress in words", () => {
    const out = html({ build, band: "m68", variant: "mine", team: 2, lit: true });
    expect(out).toContain('aria-label="Owls, 8 blocks"');
    expect(out).not.toContain("Falcons");
    expect(out).toContain("Class goal: 31 / 48 blocks");
  });

  it("draws empty plots in the lobby", () => {
    const lobby = { ...build, classTotal: 0, added: 0, scored: false,
      teams: build.teams.map((t) => ({ ...t, added: 0, total: 0 })) };
    const out = html({ build: lobby, band: "k2", variant: "lobby" });
    expect(out.match(/sky-bldg is-empty/g)?.length).toBe(2);
    expect(out).not.toContain("sky-cap\"");
  });

  it("gives the question screen's rail a progress bar with its numbers", () => {
    const out = renderToStaticMarkup(createElement(BuildRail, { build }));
    expect(out).toContain('role="progressbar"');
    expect(out).toContain('aria-valuenow="31"');
    expect(out).toContain('aria-valuemax="48"');
    expect(out).toContain("31 / 48");
  });
});
