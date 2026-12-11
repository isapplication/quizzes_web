import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BuildCards, Oasis } from "../../components/live/Oasis";
import type { ArcadeItem, ArcadeWorld } from "../../lib/arcade";
import type { Band } from "../../lib/gameLook";

const item = (over: Partial<ArcadeItem> = {}): ArcadeItem =>
  ({ code: "PALM", name: "Palm tree", cost: 20, bonus: 1, built: false, need: 0, ...over });

const world: ArcadeWorld = {
  game: "OASIS", grade: 6, auto: false, water: 35, bonus: 1, built: 1, total: 3, breakOpen: true, breakSeconds: 18, breakEvery: 3,
  items: [item({ built: true }), item({ code: "POOL", name: "Spring pool", cost: 30, bonus: 1 }),
    item({ code: "WELL", name: "Stone well", cost: 50, bonus: 3, need: 15 })],
};

const cards = () => renderToStaticMarkup(createElement(BuildCards, { world, busy: false, onBuild: () => undefined }));
const oasis = (band: Band, fresh: string | null = null) =>
  renderToStaticMarkup(createElement(Oasis, { world, band, fresh }));

describe("Oasis build cards", () => {
  it("label every card with its cost and bonus, and what it can do now", () => {
    const out = cards();
    expect(out).toContain("Spring pool");
    expect(out).toContain("30 water · +1 per right answer");
    expect(out).toContain('aria-label="Stone well · 50 water · +3 per right answer. Need 15 more water"');
    expect(out).toContain("Need 15 more water");
    expect(out).toContain('aria-label="Palm tree · 20 water · +1 per right answer. Built"');
  });

  it("keep unaffordable and built cards focusable, so a screen reader still says why", () => {
    const out = cards();
    expect(out).not.toMatch(/<button[^>]*\sdisabled/);
    expect(out.match(/aria-disabled="true"/g)?.length).toBe(2);
    expect(out.match(/aria-disabled="false"/g)?.length).toBe(1);
  });
});

describe("Oasis picture", () => {
  it("is drawn per grade family and labelled with what is built", () => {
    for (const band of ["k2", "e35", "m68", "h912"] as Band[]) {
      const out = oasis(band);
      expect(out).toContain(`data-band="${band}"`);
      expect(out).toContain('aria-label="Your oasis: 1 of 3 built. Palm tree"');
      expect(out).toContain("You built 1 of 3");
    }
  });

  it("captions built items with their name and bonus, and draws only what is built", () => {
    const out = oasis("e35");
    expect(out).toContain("Palm tree<b> +1</b>");
    expect(out.match(/class="oa-art"/g)?.length).toBe(1);
    expect(out.match(/class="oasis-empty"/g)?.length).toBe(2);
  });

  it("uses only the school's and the grade's colour tokens, never a raw colour", () => {
    expect(oasis("m68") + cards()).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(|hsl\(/i);
  });

  it("marks the item just built so it can grow in", () => {
    expect(oasis("k2", "PALM")).toContain('class="oasis-plot is-built is-new"');
  });
});

describe("Oasis motion (game-looks.css)", () => {
  const css = readFileSync(new URL("../../theme/game-looks.css", import.meta.url), "utf8");
  const oasisCss = css.slice(css.indexOf("Arcade: the Oasis theme"));

  it("grows something new only where motion is welcome", () => {
    const welcome = oasisCss.match(/@media \(prefers-reduced-motion: no-preference\) \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(welcome).toContain("oasis-grow");
    // Outside that block nothing starts the growing animation.
    expect(oasisCss.replace(welcome, "")).not.toMatch(/animation:\s*oasis-grow/);
  });

  it("with reduced motion only fades: no movement, no scaling", () => {
    const reduce = oasisCss.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(reduce).toContain("gl-fade");
    expect(reduce).not.toMatch(/oasis-grow|translate|scale|rotate/);
    const fade = css.match(/@keyframes gl-fade \{([^}]*)\}/)?.[1] ?? "";
    expect(fade).toMatch(/opacity/);
    expect(fade).not.toMatch(/translate|scale|rotate/);
  });

  it("keeps raw colours out of the Oasis styles: tokens only", () => {
    expect(oasisCss).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(\s*\d/i);
  });
});

describe("Pearl Dive (Part run P26)", () => {
  const gear = ["ROPE", "WEIGHT", "CLIP", "BASKET", "BOAT", "SAIL", "LANTERN", "CHEST"];
  const pearls: ArcadeWorld = {
    ...world, game: "PEARL_DIVE", built: 8, total: 8,
    items: gear.map((code, i) => item({ code, name: code.toLowerCase(), built: true, cost: 20 + i * 10 })),
  };
  it("draws every piece of gear over the sea, in words as well as pictures", () => {
    const out = renderToStaticMarkup(createElement(Oasis, { world: pearls, band: "e35" }));
    expect(out).toContain("os-sea");
    expect(out).not.toContain('class="os-dune"');
    expect(out).toContain('aria-label="Your pearl boat: 8 of 8 built.');
    expect(out.match(/class="oa-art"/g)?.length).toBe(8);
    expect(out.match(/<svg class="oa-art"[^>]*><\/svg>/g)).toBeNull();
    expect(out).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(|hsl\(/i);
  });
  it("prices its cards in pearls", () => {
    const out = renderToStaticMarkup(createElement(BuildCards, {
      world: { ...pearls, built: 0, items: [item({ code: "ROPE", name: "Diving rope", need: 5 })] }, busy: false, onBuild: () => undefined,
    }));
    expect(out).toContain("Diving rope · 20 pearls · +1 per right answer. Need 5 more pearls");
  });
});
