import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SeasonalDecor } from "@/components/theme/SeasonalDecor";
import { ThemeContext } from "@/theme/ThemeProvider";
import { THEMES } from "@/theme/themes";

const css = readFileSync(join(process.cwd(), "src/theme/seasonal.css"), "utf8");
const draw = (id: "christmas" | "halloween" | "product") =>
  renderToStaticMarkup(createElement(ThemeContext.Provider, { value: THEMES[id] }, createElement(SeasonalDecor)));

describe("the seasonal decorations stay out of the way", () => {
  it("are drawn behind the page's content, so they never cover a button or words", () => {
    const rule = /\.season-decor \{([^}]*)\}/.exec(css)![1];
    expect(rule).toMatch(/z-index:\s*-1;/);
    expect(rule).toMatch(/pointer-events:\s*none;/);
  });

  it("leave the music button outside the hidden layer, where it can be pressed and is announced", () => {
    const html = draw("christmas");
    const layerEnd = html.indexOf('<div class="season-lights-layer"');
    expect(layerEnd).toBeGreaterThan(0);
    expect(html.indexOf("season-music-btn")).toBeGreaterThan(layerEnd);
    expect(html.slice(0, layerEnd)).not.toContain("<button");
  });

  it("are drawn for Halloween without music, and not at all for Product", () => {
    expect(draw("halloween")).toContain("season-pumpkin");
    expect(draw("halloween")).not.toContain("season-music-btn");
    expect(draw("product")).toBe("");
  });
});
