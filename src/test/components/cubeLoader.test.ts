import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CubeLoader } from "@/components/ui/CubeLoader";
import { LoadingState } from "@/components/ui/States";

const css = readFileSync("src/theme/loader.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const tsx = readFileSync("src/components/ui/CubeLoader.tsx", "utf8");

describe("the quiz cube loader", () => {
  const html = renderToStaticMarkup(createElement(CubeLoader, { label: "Loading your quizzes" }));

  it("is a status with its words in text, and hides the cube from screen readers", () => {
    expect(html).toContain('role="status"');
    expect(html).toContain(">Loading your quizzes</span>");
    expect(html).toContain('class="cl-stage" aria-hidden="true"');
  });

  it("has six faces, each on an answer colour", () => {
    expect(html.match(/class="cl-face /g)).toHaveLength(6);
    for (const n of [1, 2, 3, 4, 5, 6]) expect(tsx).toContain(`var(--a${n})`);
  });

  it("stands in for the grey rows in LoadingState, keeping its label", () => {
    const state = renderToStaticMarkup(createElement(LoadingState, { rows: 3, label: "Loading your games" }));
    expect(state).toContain("cube-loader");
    expect(state).toContain("Loading your games");
    expect(state).not.toContain("skeleton");
  });

  it("is styled with theme variables only: no hex, rgb or named colour, in the CSS or the component", () => {
    for (const text of [css, tsx]) {
      expect(text).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(text).not.toMatch(/\b(rgb|hsl)a?\(/);
    }
    expect(css).not.toMatch(/:\s*(white|black|red|blue|green|gray|grey)\b/);
  });

  it("keeps the faces square-cornered, so no gap shows where two meet", () => {
    expect(/\.cl-face \{[^}]*border-radius: 0/.test(css)).toBe(true);
  });

  it("moves only for people who have not asked for less motion", () => {
    expect(css.indexOf("animation:")).toBeGreaterThan(css.indexOf("prefers-reduced-motion: no-preference"));
    expect(css.slice(0, css.indexOf("@media"))).not.toContain("animation:");
  });
});
