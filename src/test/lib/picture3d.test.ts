import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Stage3D } from "../../components/live/Stage3D";
import { type Device, firstDrawing, lighter, recall, remember, TIMED_PICTURES, tooSlow } from "../../lib/picture3d";

/* Which picture a device gets, and that the flat one is always there first. */

const GOOD: Device = { draws3D: true, savesData: false };
const NEW = { managed: null, wanted: null };

describe("which picture a device gets", () => {
  it("starts in 3D on a good device, and flat wherever 3D is missing, costly or switched off", () => {
    expect(firstDrawing(GOOD, NEW, false)).toBe("FULL");
    expect(firstDrawing({ ...GOOD, draws3D: false }, NEW, false)).toBe("FLAT");
    expect(firstDrawing({ ...GOOD, savesData: true }, NEW, false)).toBe("FLAT");
    expect(firstDrawing(GOOD, NEW, true)).toBe("FLAT");
  });

  it("keeps what the first pictures showed, and the reader's own choice above it", () => {
    expect(firstDrawing(GOOD, { managed: "LIGHT", wanted: null }, false)).toBe("LIGHT");
    expect(firstDrawing(GOOD, { managed: "FLAT", wanted: null }, false)).toBe("FLAT");
    expect(firstDrawing(GOOD, { managed: "FULL", wanted: "FLAT" }, false)).toBe("FLAT");
    // Asked for by name: a data saver gets it, and a slow device gets the lighter one.
    expect(firstDrawing({ ...GOOD, savesData: true }, { managed: null, wanted: "3D" }, false)).toBe("FULL");
    expect(firstDrawing(GOOD, { managed: "FLAT", wanted: "3D" }, false)).toBe("LIGHT");
    // Nothing the reader asks for draws on a device that cannot, or against the switch.
    expect(firstDrawing({ ...GOOD, draws3D: false }, { managed: null, wanted: "3D" }, false)).toBe("FLAT");
    expect(firstDrawing(GOOD, { managed: "FULL", wanted: "3D" }, true)).toBe("FLAT");
  });

  it("steps down once to the lighter picture and then to flat, but never takes away what was asked for", () => {
    expect([lighter("FULL", null), lighter("LIGHT", null), lighter("LIGHT", "3D")]).toEqual(["LIGHT", "FLAT", "LIGHT"]);
  });

  it("judges the pictures after the first few, by the middle gap", () => {
    const every = (ms: number) => Array.from({ length: TIMED_PICTURES }, (_, i) => i * ms);
    expect(tooSlow(every(17))).toBe(false);
    expect(tooSlow(every(33))).toBe(false);
    expect(tooSlow(every(60))).toBe(true);
    // The first ones also compile the drawing, and one hiccup is not a slow device.
    expect(tooSlow(every(17).map((t, i) => t + (i > 1 ? 900 : 0) + (i > 9 ? 300 : 0)))).toBe(false);
    expect(tooSlow([])).toBe(false);
  });

  it("remembers for the tab, and lives without a store", () => {
    const kept = new Map<string, string>();
    const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
    remember({ managed: "LIGHT" }, store);
    remember({ wanted: "FLAT" }, store);
    expect(recall(store)).toEqual({ managed: "LIGHT", wanted: "FLAT" });
    expect(recall({ getItem: () => "nonsense", setItem: () => {} })).toEqual(NEW);
    expect(recall(null)).toEqual(NEW);
    expect(() => remember({ managed: "FULL" }, { getItem: () => null, setItem: () => { throw new Error("full"); } })).not.toThrow();
  });
});

describe("the flat twin", () => {
  it("is what a screen shows first, with the 3D picture hidden from everyone until it is ready", () => {
    const html = renderToStaticMarkup(createElement(Stage3D<number>, { flat: "the flat board", load: async () => { throw new Error("not in this test"); }, state: 1, label: "A cube" }));
    expect(html).toContain("the flat board");
    expect(html).toContain('class="s3-host" aria-hidden="true"');
    expect(html).not.toContain("is-3d");
    expect(html).not.toContain("A cube");
  });

  it("keeps its space under the 3D picture, and lets a finger scroll the page over it", () => {
    const css = readFileSync("src/theme/stage3d.css", "utf8");
    expect(css).toContain(".s3-box.is-3d > .s3-flat { visibility: hidden; }");
    expect(css).toContain("touch-action: pan-y");
    expect(css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/g, "")).not.toMatch(/transition|animation/);
  });
});
