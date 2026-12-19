import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { GameSeasonAccent } from "../../components/live/GameSeasonAccent";
import { ThemeContext } from "../../theme/ThemeProvider";
import { THEMES } from "../../theme/themes";

// GameLook.tsx loads its fonts with next/font/google, a Next-build-time macro that Vitest's plain esbuild transform
// can't run; stand in with the same shape (an object with a class-name-bearing "variable") so GameLook renders here.
vi.mock("next/font/google", () => {
  const stub = () => ({ variable: "" });
  return { Andika: stub, Fredoka: stub, Inter: stub, Lexend: stub, Space_Grotesk: stub };
});
const { GameLook } = await import("../../components/live/GameLook");

const look = (theme: keyof typeof THEMES, over: Partial<Parameters<typeof GameLook>[0]> = {}) =>
  renderToStaticMarkup(
    createElement(
      ThemeContext.Provider,
      { value: THEMES[theme] },
      createElement(GameLook, { grade: 4, kind: "host", children: createElement("p", null, "Q"), ...over }),
    ),
  );

describe("GameSeasonAccent", () => {
  it("draws nothing for Product", () => {
    expect(renderToStaticMarkup(createElement(GameSeasonAccent, { decoration: "none" }))).toBe("");
  });

  it("draws falling snow for Christmas, hidden from assistive tech", () => {
    const out = renderToStaticMarkup(createElement(GameSeasonAccent, { decoration: "snow" }));
    expect(out).toContain('aria-hidden="true"');
    expect(out.match(/class="gl-snowflake"/g)?.length).toBe(8);
    expect(out).not.toMatch(/gl-bat|gl-pumpkin/);
  });

  it("draws bats and pumpkins for Halloween, never anything scary", () => {
    const out = renderToStaticMarkup(createElement(GameSeasonAccent, { decoration: "spooky" }));
    expect(out.match(/class="gl-bat"/g)?.length).toBe(3);
    expect(out.match(/class="gl-pumpkin"/g)?.length).toBe(3);
    expect(out).not.toMatch(/skull|ghost|blood|spider/i);
  });
});

describe("GameLook composed with the site theme", () => {
  it("looks exactly as today under Product: no seasonal attribute value beyond 'product', no accent", () => {
    const out = look("product");
    expect(out).toContain('data-site-theme="product"');
    expect(out).not.toContain("gl-season");
  });

  it("carries the active theme onto the .gl wrapper, alongside the grade's own band and grade", () => {
    const out = look("christmas");
    expect(out).toContain('data-band="e35"');
    expect(out).toContain('data-grade="4"');
    expect(out).toContain('data-site-theme="christmas"');
    expect(out).toContain('class="gl-season"');
  });

  it("skips the decorative accent in quiet mode, same as the scene art", () => {
    const out = look("halloween", { quiet: true });
    expect(out).not.toContain("gl-season");
  });

  it("skips the decorative accent on the class simulator's compact frames, same as the scene art", () => {
    const out = look("halloween", { kind: "compact" });
    expect(out).not.toContain("gl-season");
  });

  it("still renders the accent over a school's own background image", () => {
    const out = look("christmas", { background: "https://school.example/bg.png" });
    expect(out).toContain("gl-school-background");
    expect(out).toContain("gl-season");
  });
});

describe("Seasonal accent in game-looks.css (theme/game-looks.css)", () => {
  const css = readFileSync(new URL("../../theme/game-looks.css", import.meta.url), "utf8");

  it("recolours only the grade's own decorative accents, never the school's brand colours", () => {
    const rule = css.match(/\.gl\[data-site-theme="christmas"\] \{([\s\S]*?)\n\}/)?.[1] ?? "";
    expect(rule).toMatch(/--g1:/);
    expect(rule).toMatch(/--g2:/);
    expect(rule).not.toMatch(/--pc|--sc|--tc\b/);
  });

  it("matches no selector for Product, so a game screen draws nothing extra", () => {
    expect(css).not.toMatch(/data-site-theme="product"/);
  });

  it("keeps the accent layer behind every real control", () => {
    const rule = css.match(/\.gl-season \{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toMatch(/z-index:\s*-1/);
    expect(rule).toMatch(/pointer-events:\s*none/);
  });

  it("stops every seasonal animation under reduced motion", () => {
    const reduce = css.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/g)?.join("\n") ?? "";
    expect(reduce).toMatch(/gl-snowflake,\s*\.gl-bat,\s*\.gl-pumpkin \{ animation: none/);
  });
});
