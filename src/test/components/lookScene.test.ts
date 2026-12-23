import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LookScene } from "@/components/theme/LookScene";
import { PageHeader } from "@/components/ui/States";
import { ThemeContext } from "@/theme/ThemeProvider";
import { THEMES, TURN_CHOICES, type ThemeId } from "@/theme/themes";

const under = (id: ThemeId, node: React.ReactNode) => renderToStaticMarkup(createElement(ThemeContext.Provider, { value: THEMES[id] }, node));
const dressed = TURN_CHOICES.filter((t) => t.scene).map((t) => t.id);
const css = (file: string) => readFileSync(`src/theme/${file}.css`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

describe("a theme's scene", () => {
  it.each(dressed)("draws %s behind a page's heading, hidden from screen readers", (id) => {
    const page = under(id, createElement(PageHeader, { title: "AI Studio" }));
    expect(page).toContain(`<div class="lk lk-${id} at-head" aria-hidden="true">`);
    expect(page.split("<h1>")).toHaveLength(2);
  });

  it.each<ThemeId>(["product", "christmas", "halloween"])("draws nothing for %s, which has its own", (id) => {
    expect(under(id, createElement(LookScene, { at: "head" }))).toBe("");
  });

  it("draws one theme whatever the site's is, for the console's pictures", () => {
    expect(under("arcade", createElement(LookScene, { at: "thumb", of: "paper" }))).toContain("lk-paper");
  });
});

describe("the themes' styles", () => {
  it.each(dressed)("%s has a wall, cards, buttons, answers and a block for its characters", (id) => {
    const looks = css("looks");
    expect(looks).toMatch(new RegExp(`\\[data-site-theme="${id}"\\] \\{[^}]*--lk-wall:`));
    // One line in each list of parts: current menu item, heading, card, main button, quiet button, answer, page object.
    expect(looks.split(`html[data-site-theme="${id}"] & {`).length - 1).toBeGreaterThanOrEqual(7);
    expect(looks).toContain(`html[data-site-theme="${id}"] & .j-block`);
  });

  it("moves only for people who have not asked for less, and never without end", () => {
    const scene = css("scene");
    expect(scene.search(/^\s*\.[^{]*\{ animation:/m)).toBeGreaterThan(scene.indexOf("prefers-reduced-motion: no-preference"));
    expect(scene).not.toContain("infinite");
  });
});
