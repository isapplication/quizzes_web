import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * A custom property defined from itself in one rule (`--g1: color-mix(in oklab, var(--g1) ...)`) is a cycle: it computes
 * to nothing and everything using it falls back to black or grey. This reads every rule of the theme's CSS and reports
 * any declaration that reads its own name, however deep (color-mix, calc ...). A fallback after the comma counts too.
 */
export function selfReferences(css: string): string[] {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const found: string[] = [];
  for (const rule of bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const decl of rule[2].split(";")) {
      const m = decl.match(/^\s*(--[\w-]+)\s*:([\s\S]*)$/);
      if (!m) continue;
      const own = new RegExp("var\\(\\s*" + m[1].replace(/[-]/g, "\\-") + "(?![\\w-])");
      if (own.test(m[2])) found.push(rule[1].trim().replace(/\s+/g, " ") + " { " + m[1] + " }");
    }
  }
  return found;
}

const dir = new URL("../../theme/", import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith(".css"));

describe("custom properties never read their own name", () => {
  it("catches the old seasonal pattern, also through calc", () => {
    const old = `.gl[data-site-theme="christmas"] {
      --g1: color-mix(in oklab, var(--g1) 80%, var(--season-1, transparent) 20%);
      --g2: color-mix(in oklab, var(--g2) 80%, var(--season-2, transparent) 20%);
    }`;
    expect(selfReferences(old)).toHaveLength(2);
    expect(selfReferences(".a { --w: calc(var(--w, 1px) * 2); }")).toHaveLength(1);
    // Different names, a longer name that merely starts the same, and a property that is not custom are all fine.
    expect(selfReferences(".a { --g1: var(--g1-look); --g1-deep: var(--g1); color: var(--color); }")).toEqual([]);
  });

  it.each(files)("%s has no such declaration", (file) => {
    expect(selfReferences(readFileSync(new URL(file, dir), "utf8"))).toEqual([]);
  });
});

describe("the seasonal look in game-looks.css", () => {
  const css = readFileSync(new URL("game-looks.css", dir), "utf8");
  const rules = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1].trim(), m[2]] as const);

  it("mixes the season into the grade's own look under separate names", () => {
    for (const name of ["christmas", "halloween"]) {
      const season = rules.find(([sel]) => sel === `.gl[data-site-theme="${name}"]`)!;
      expect(season, name).toBeTruthy();
      expect(season[1]).toMatch(/--g1:\s*color-mix\(in oklab, var\(--g1-look\) 80%, var\(--season-1, transparent\) 20%\)/);
      expect(season[1]).toMatch(/--g2:\s*color-mix\(in oklab, var\(--g2-look\) 80%, var\(--season-2, transparent\) 20%\)/);
      expect(season[1]).not.toMatch(/--pc|--sc|--tc\b/);
    }
  });

  it("reads --g1 and --g2 from the look for every grade, and sets them directly nowhere in a grade rule", () => {
    const base = rules.find(([sel]) => sel === ".gl")!;
    expect(rules.some(([sel, body]) => sel === ".gl" && /--g1:\s*var\(--g1-look\)/.test(body) && /--g2:\s*var\(--g2-look\)/.test(body))).toBe(true);
    expect(base).toBeTruthy();
    for (let g = 0; g <= 12; g++) {
      const grade = rules.find(([sel]) => sel === `.gl[data-grade="${g}"]`)!;
      expect(grade, "grade " + g).toBeTruthy();
      expect(grade[1], "grade " + g).toMatch(/--g1-look:/);
      expect(grade[1], "grade " + g).not.toMatch(/--g[12]:/);
    }
  });

  it("gives grades 9 to 11 no --g2, so a season invents none and the fallbacks stay as they were", () => {
    for (const g of [9, 10, 11]) {
      const grade = rules.find(([sel]) => sel === `.gl[data-grade="${g}"]`)!;
      expect(grade[1], "grade " + g).not.toMatch(/--g2/);
    }
    // Grades 0-8 and 12 do have one.
    for (const g of [0, 1, 2, 3, 4, 5, 6, 7, 8, 12]) {
      expect(rules.find(([sel]) => sel === `.gl[data-grade="${g}"]`)![1], "grade " + g).toMatch(/--g2-look:/);
    }
  });

  it("lets a teacher's skin win over a season by specificity, and says so", () => {
    const skin = rules.find(([sel]) => sel === '.gl[data-skin="SUNRISE"][data-band]')!;
    expect(skin[1]).toMatch(/--g1:\s*#f5a45d/);
    expect(css).toContain("a skin wins over a season");
  });
});

describe("the status line and heading of Fossil Hunt and Trust No One share one card rule", () => {
  const css = readFileSync(new URL("game-looks.css", dir), "utf8");
  it("backs both games' classes with the card surface and its own text colour", () => {
    const m = css.match(/\.gl :is\(\.hunt-status, \.hunt-dig-title, \.hunt-hint, \.crew-status, \.crew-title\) \{([^}]*)\}/);
    expect(m?.[1]).toMatch(/background: var\(--card-bg\)/);
    expect(m?.[1]).toMatch(/color: var\(--card-ink\)/);
    expect(m?.[1]).toMatch(/border: 3px solid var\(--card-edge\)/);
    expect(css).not.toMatch(/^\.crew-status, \.crew-title \{/m);
    expect(css).toMatch(/\.gl\[data-band="h912"\] :is\(\.hunt-status, \.hunt-dig-title, \.hunt-hint, \.crew-status, \.crew-title\)/);
  });
});
