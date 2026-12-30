import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { coloursOf, isColour, readableColour, startingColours, whiteContrast } from "../../lib/quizTheme";
import { THEME_CHOICES } from "../../theme/themes";

describe("the colours of a quiz's own theme", () => {
  it("darkens a colour white words cannot be read on, as the API does", () => {
    for (const light of ["#ffffff", "#ffff00", "#7fffd4", "#ffa500", "#777777"]) {
      const saved = readableColour(light);
      expect(whiteContrast(saved), light + " became " + saved).toBeGreaterThanOrEqual(4.5);
      expect(whiteContrast(saved)).toBeLessThan(4.7);
    }
    expect(readableColour(" #1A237E ")).toBe("#1a237e");
  });

  it("takes only a whole colour", () => {
    expect(["#1A73E8", " #000000 "].every(isColour)).toBe(true);
    expect(["", "blue", "#fff", "#12345g", "#123456;"].some(isColour)).toBe(false);
  });

  it("starts from the school's own colours, and from IS Quiz's when they are written another way", () => {
    expect(startingColours({ "--sc": "#112233", "--pc": "#445566" })).toEqual({ wall: "#112233", glow: "#445566" });
    expect(Object.values(startingColours({ "--sc": "navy" })).every(isColour)).toBe(true);
    expect(coloursOf({ wall: null, glow: null })).toBeNull();
  });
});

/* ---------- The words on the wall, in every site theme ---------- */

type Lab = [number, number, number];
const linear = (hex: string) => [1, 3, 5].map((at) => { const c = parseInt(hex.slice(at, at + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
function lab(hex: string): Lab {
  const [r, g, b] = linear(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function luminance([L, a, b]: Lab): number {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    .map((c) => Math.min(1, Math.max(0, c)));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
const mix = (x: Lab, y: Lab, share: number) => x.map((c, i) => c * share + y[i] * (1 - share)) as Lab;
const contrast = (x: Lab, y: Lab) => { const [hi, lo] = [luminance(x), luminance(y)].sort((p, q) => q - p); return (hi + 0.05) / (lo + 0.05); };
/** oklch(from colour min(l, light) min(c, chroma) h), as live-solid.css writes it. */
function kept([L, a, b]: Lab, light: number, chroma: number): Lab {
  const c = Math.hypot(a, b), k = c > chroma ? chroma / c : 1;
  return [Math.min(L, light), a * k, b * k];
}

const css = (file: string) => readFileSync(`src/theme/${file}.css`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const looks = css("looks");
const WHITE = lab("#ffffff"), BLACK = lab("#000000");
/** How much of the quiz's wall colour each light theme mixes into its white wall; the most of it, where there are two. */
const tint = (rule: RegExp) => Number(rule.exec(looks)?.[1]) / 100;
const LIGHT: Record<string, number> = {
  paper: tint(/\[data-site-theme="paper"\] \{ --lk-wall: color-mix\(in oklab, var\(--lk-hue\) (\d+)%/),
  glass: tint(/\[data-site-theme="glass"\] \{ --lk-wall: linear-gradient\(120deg, color-mix\(in oklab, var\(--lk-hue\) (\d+)%/),
  clay: tint(/\[data-site-theme="clay"\] \{ --lk-wall: color-mix\(in oklab, var\(--lk-hue\) (\d+)%/),
  blocks: tint(/html\[data-site-theme="blocks"\] \.gl\[data-band\]\[data-grade\] \{ --stage-bg: color-mix\(in oklab, var\(--lk-hue\) (\d+)%/),
  bold: tint(/html\[data-site-theme="bold"\] \.gl\[data-band\]\[data-grade\] \{ --stage-bg: color-mix\(in oklab, var\(--lk-hue\) (\d+)%/),
  sketch: tint(/\.gl\[data-skin="QUIZ"\]\[data-site-theme="sketch"\] \{ --lk-sheet: color-mix\(in oklab, var\(--lk-hue\) (\d+)%/),
};

describe("words on the wall of a quiz's own theme", () => {
  const walls = ["#ffffff", "#ffff00", "#000000", "#1a237e", "#e53935", "#00acc1"].map(readableColour);

  it("covers all eleven site themes", () => {
    expect(THEME_CHOICES).toHaveLength(11);
    expect(Object.keys(LIGHT).every((id) => THEME_CHOICES.some((t) => t.id === id))).toBe(true);
  });

  it.each(THEME_CHOICES.map((t) => t.id))("can be read in %s, on a white, yellow or black wall", (id) => {
    for (const wall of walls) {
      if (id in LIGHT) {
        // Dark ink, from the school's own dark colour, on a light wall; the lightest school colour is the hardest.
        for (const school of ["#ffffff", "#001b47"]) {
          const ink = mix(kept(lab(school), 0.36, 0.14), BLACK, 0.55);
          expect(contrast(ink, mix(lab(wall), WHITE, LIGHT[id])), `${id}, ${wall}`).toBeGreaterThanOrEqual(4.5);
        }
      } else {
        expect(contrast(WHITE, kept(lab(wall), 0.36, 0.14)), `${id}, wall ${wall}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(WHITE, kept(lab(wall), 0.45, 0.19)), `${id}, glow ${wall}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("tints a light theme from the wall's colour, not the glow's", () => {
    expect(looks).toMatch(/\.gl\[data-skin="QUIZ"\]\[data-site-theme\] \{ --lk-hue: var\(--g2\); \}/);
    expect(looks.indexOf('.gl[data-skin="QUIZ"][data-site-theme]')).toBeGreaterThan(looks.indexOf(".gl[data-skin][data-site-theme]"));
  });
});
