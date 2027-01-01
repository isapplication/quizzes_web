import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Every colour on a page comes from a theme variable, or the page breaks in one of the eleven themes or with a school's own
 * colours. This reads all CSS and all components and lists each raw colour, each school colour used straight as words, and
 * each variable nobody defines. A picture or a printed sheet that must keep its colours is in ALLOWED, with the reason.
 */
type Use = { file: string; line: number; where: string; code: string; problem: string };
type Allowed = { file: string; where: RegExp; reason: string };

const ALLOWED: Allowed[] = [
  // ---------- CSS: "where" is the rule's selector ----------
  { file: "src/theme/tokens.css", where: /^:root$/, reason: "the default school colours, where every variable starts" },
  { file: "src/theme/toys.css", where: /^:root, \.j$|^\.j-toy-(rim|light)$/, reason: "the one light and the one dark that everything is mixed with, and the light on the characters" },
  { file: "src/theme/seasonal.css", where: /snowflake|^\.season-|^\.rd-/, reason: "Christmas and Halloween art: snow, bulbs and the sleigh keep their own colours" },
  { file: "src/theme/game-looks.css", where: /^\.gl$|^\.gl\[data-grade="\d+"\]$|^\.gl\[data-band="\w+"\]$/, reason: "the palette of each grade, which looks.css and live-solid.css set again in a theme" },
  { file: "src/theme/game-looks.css", where: /^\.gl\[data-skin="[A-Z]+"\]\[data-band\]$/, reason: "the game colours a teacher picks by name" },
  { file: "src/theme/game-looks.css", where: /has-background|school-background/, reason: "words over a school's own picture, which is darkened in every theme" },
  { file: "src/theme/game-looks.css", where: /^\.gl-btn$|^\.gl-tile(\.is-dim|-bar|-picture)?$|^\.gl-on, |^\.gl-count$|gl-shape$|gl-podium|m68"\] \.gl-card$|^\.gl-badge-initial$/, reason: "shade and light on an answer tile, whose own colour is a variable" },
  { file: "src/theme/game-looks.css", where: /^\.gl-qr$|^\.gl-snowflake$/, reason: "a QR code needs white behind it, and snow is white" },
  { file: "src/app/globals.css", where: /^\.mock/, reason: "the small drawn game in How it plays, black words on its own light tiles" },
  { file: "src/app/globals.css", where: /gl-key$/, reason: "the number on an answer tile, on a dark spot of its own" },
  { file: "src/app/globals.css", where: /\.worksheet/, reason: "a printed sheet is black on white" },
  { file: "src/app/globals.css", where: /^\.qa-dialog::backdrop$|^\.recording-preview$/, reason: "the dark behind a dialog and behind a video" },
  { file: "src/app/globals.css", where: /^\.board-(surface|ink|tile)$/, reason: "a whiteboard is white, and its picture is saved with these colours" },
  { file: "src/app/public-site.css", where: /btn-ghost|\.room \.|^\.phone|^\.p?tile$|^\.plot small$|^\.mode\.hot p$|^\.band p$|\.demo-(hero|back|hud|timer)/, reason: "light words and lines on the landing pages' dark walls and drawn phone" },
  { file: "src/app/public-site.css", where: /^\.look\./, reason: "three small pictures of how the grades look" },
  { file: "src/app/public-site.css", where: /\.demo-(pick|grade-band|band-|course-card|quiz|choice)/, reason: "the demo's grade cards: a light island that stays light in every theme (looks.css)" },
  { file: "src/theme/class-escape.css", where: /^\.ce-tag$/, reason: "a team's tag: black and bold on white" },
  { file: "src/theme/cube-lines.css", where: /^\.cu-(body\.is-ring|letter)$/, reason: "a team's piece: a black letter with a white edge, readable on every team's colour" },
  { file: "src/theme/globe-trek.css", where: /^\.gt-(sea|land|ahead|gone|stop|vehicle)|^\.gt-stops \.ce-chip/, reason: "the flat map: black lines on a light sea and land in the school's colours, and a stop still ahead, black and bold on white" },
  { file: "src/theme/houses.css", where: /^\.house-badge/, reason: "a house keeps its colour in every theme: black and bold on a light tint" },
  { file: "src/theme/map-teams.css", where: /mt-hex|^\.mt-mark/, reason: "a team's piece: black on white, readable on every team's colour" },
  { file: "src/theme/question-solid.css", where: /^\.so-/, reason: "the drawing of a 3D object, on white paper of its own" },
  { file: "src/theme/skill-games.css", where: /^\.sk-svg |^\.sk-stars |^\.sk-pools/, reason: "outlines inside a game's picture, and the dark box that coloured light needs" },
  { file: "src/theme/tower-teams.css", where: /^\.tw-(places::after|place\[aria-pressed="true"\]|kind:has)/, reason: "the chosen place and block: black on a light tint of the team's colour" },

  // ---------- Components: "where" is the line of code ----------
  { file: "src/components/AnswerSheetPage.tsx", where: /./, reason: "a printed answer sheet is black on white, and the camera needs it so" },
  { file: "src/components/theme/ChristmasArt.tsx", where: /./, reason: "the Christmas pictures" },
  { file: "src/components/ClassWorldCard.tsx", where: /./, reason: "a drawn garden, pond and night sky in the school's colours, with tree trunks, birds and stars" },
  { file: "src/components/GraphPaper.tsx", where: /g\.(fill|stroke)Style/, reason: "graph paper is saved as a picture and printed" },
  { file: "src/components/WorkDrawPad.tsx", where: /g\.(fill|stroke)Style/, reason: "a drawing is saved as a picture and printed" },
  { file: "src/components/WorldGame.tsx", where: /PLAYER_COLORS|ctx\.(fill|stroke)Style/, reason: "the 2D world's map, drawn on a light floor of its own" },
  { file: "src/components/WorldHost.tsx", where: /PLAYER_COLORS|background: "#f0ede8"|stroke="#ddd"|fill=("#|\{open)/, reason: "the 2D world's map, drawn on a light floor of its own" },
  { file: "src/app/teacher/paper/page.tsx", where: /^\.paper-mark-cell/, reason: "the printed square a phone camera reads: black on white" },
  { file: "src/app/layout.tsx", where: /themeColor/, reason: "the browser's own bar, which cannot read a variable" },
  { file: "src/app/admin/brand/page.tsx", where: /^const DEFAULTS/, reason: "the colours a school starts from in Brand settings" },
];

const HOW_TO_FIX =
  "\n\nUse a theme variable instead:\n" +
  "  box or page       var(--card), var(--page), a pale tint: var(--pc-soft)\n" +
  "  words             var(--text), var(--text-muted), var(--heading)\n" +
  "  school colour as words or an icon   var(--pc-word), var(--sc-ink), var(--tc-word), var(--danger-word), var(--success-word)\n" +
  "  light words on a filled button      background var(--j-act) with color var(--j-light), or var(--danger) with var(--on-danger)\n" +
  "  lines             var(--border); the edge of a field or button: var(--border-strong)\n" +
  "  shadow, dark layer   var(--shadow-1) to var(--shadow-3), var(--scrim)\n" +
  "  a black and bold badge   set its light background in the same rule: background: color-mix(in oklab, var(--pc) 25%, white); color: black\n" +
  "Do not write a raw colour as the second part of var(--x, #fff) either: it hides a variable that does not exist.\n" +
  "Only for a picture, a printed sheet or a game piece: add { file, where, reason } to ALLOWED in src/test/theme/rawColours.test.ts.\n";

const WRITTEN_COLOUR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])|\b(?:rgba?|hsla?)\(\s*(?!from)[\d.]/i;
const COLOUR_NAME = /(?<![\w-])(?:red|green|blue|yellow|orange|purple|pink|gr[ae]y|navy|gold|silver|brown|teal|crimson|tomato)(?![\w-])/i;
const BLACK_OR_WHITE = /(?<![\w-])(?:black|white)(?![\w-])|#(?:000000|ffffff|000|fff)(?![\w-])/i;
const SCHOOL_COLOUR_AS_WORDS = /^var\(\s*--(?:pc|sc|tc|danger|success)\s*[,)]/;
/** Properties whose colour is a shadow or a mask: black there is the absence of light, not a colour. */
const SHADOW_OR_MASK = /^(?:-webkit-)?(?:mask(?:-image)?|(?:box|text)-shadow|filter)$/;
const THEMED_SURFACE = /var\(\s*--(?:card|surface|page|ink|text)\b/;

const withoutUrls = (value: string) => value.replace(/url\([^)]*\)/g, "");
/** Blanks the comments but keeps their line breaks, so the line numbers stay true. */
const withoutComments = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, " "));
/** Takes out every color-mix(...), however deep: black and white inside one only make a variable darker or lighter. */
function withoutMixes(value: string): string {
  let rest = value;
  for (let start = rest.indexOf("color-mix("); start >= 0; start = rest.indexOf("color-mix(")) {
    let depth = 0, end = start + "color-mix".length;
    do { if (rest[end] === "(") depth++; if (rest[end] === ")") depth--; end++; } while (depth > 0 && end < rest.length);
    rest = rest.slice(0, start) + rest.slice(end);
  }
  return rest;
}

function problemWith(property: string, rawValue: string, ownBackground: string): string | null {
  const value = withoutUrls(rawValue);
  if (SHADOW_OR_MASK.test(property) && !COLOUR_NAME.test(value) && !WRITTEN_COLOUR.test(value.replace(/rgb\(\s*(?:0 0 0|255 255 255)\b/g, "").replace(/#000(?:000)?(?![\w])/g, ""))) return null;
  if (property === "color" && SCHOOL_COLOUR_AS_WORDS.test(value.trim()) && !ownBackground) return "a school colour used straight as words";
  const bare = withoutMixes(value);
  const readableOnItsOwnBackground = property === "color" && !!ownBackground && !THEMED_SURFACE.test(ownBackground);
  if (BLACK_OR_WHITE.test(bare)) return readableOnItsOwnBackground && !WRITTEN_COLOUR.test(bare) ? null : "black or white written out";
  return WRITTEN_COLOUR.test(value.replace(/#(?:000|fff)(?:000|fff)?(?![\w])/gi, "")) || COLOUR_NAME.test(value) ? "a raw colour" : null;
}

export function rawColoursInCss(file: string, css: string): Use[] {
  const code = withoutComments(css);
  return [...code.matchAll(/([^{};]+)\{([^{}]*)\}/g)].flatMap((rule) => {
    const where = rule[1].trim().replace(/\s+/g, " ");
    const bodyStart = rule.index + rule[1].length + 1;
    const ownBackground = rule[2].match(/(?:^|[;\s])background(?:-color)?\s*:\s*([^;]+)/)?.[1] ?? "";
    return [...rule[2].matchAll(/([\w-]+)\s*:\s*([^;]+)/g)].flatMap((declaration) => {
      const problem = problemWith(declaration[1], declaration[2], ownBackground);
      if (!problem) return [];
      const line = code.slice(0, bodyStart + declaration.index).split("\n").length;
      return [{ file, line, where, code: `${declaration[1]}: ${declaration[2].trim().slice(0, 90)}`, problem }];
    });
  });
}

const COLOUR_PROPERTY = /\b(color|background|backgroundColor|fill|stroke|border\w*|outline\w*|stopColor)(?::\s*|=\{?)["'`]([^"'`]*)["'`]/g;

export function rawColoursInComponent(file: string, source: string): Use[] {
  return withoutComments(source).split("\n").flatMap((text, index) => {
    const code = text.trim();
    // A sentence on the page may name a colour ("Write a colour like #1A73E8").
    const shown = code.replace(/\bsay(?:\.known)?\("(?:[^"\\]|\\.)*"/g, "say(").replace(/\/\/.*$/, "");
    const styled = [...shown.matchAll(COLOUR_PROPERTY)];
    const ownBackground = styled.find((part) => part[1].startsWith("background"))?.[2] ?? "";
    const problem = /["'`\s:(,]#(?:[0-9a-f]{6}|[0-9a-f]{3})\b|\brgba?\(\s*\d/i.test(shown)
      ? "a raw colour"
      : styled.map((part) => problemWith(part[1], part[2], ownBackground)).find(Boolean);
    return problem ? [{ file, line: index + 1, where: code, code: code.slice(0, 110), problem }] : [];
  });
}

const filesUnder = (folder: string, ending: RegExp) =>
  readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((name) => ending.test(name)).map((name) => `${folder}/${name}`);
const read = (file: string) => readFileSync(file, "utf8");

const cssFiles = [...filesUnder("src/theme", /\.css$/), ...filesUnder("src/app", /\.css$/), ...filesUnder("src/components", /\.css$/)];
const componentFiles = [...filesUnder("src/components", /\.tsx$/), ...filesUnder("src/app", /\.tsx$/)];
const allUses = [
  ...cssFiles.flatMap((file) => rawColoursInCss(file, read(file))),
  ...componentFiles.flatMap((file) => rawColoursInComponent(file, read(file))),
];
const isAllowed = (use: Use) => ALLOWED.some((entry) => entry.file === use.file && entry.where.test(use.where));
const describeUse = (use: Use) => `${use.file}:${use.line}  ${use.problem}\n    ${use.where === use.code ? "" : use.where.slice(0, 90) + "  "}${use.code}`;

describe("the check itself", () => {
  const found = (css: string) => rawColoursInCss("a.css", css).map((use) => use.problem);

  it("finds a raw colour, also one hidden behind a variable", () => {
    expect(found(".a { background: #fef2f2; }")).toEqual(["a raw colour"]);
    expect(found(".a { border: 1px solid var(--border-c, #e2e8f0); }")).toEqual(["a raw colour"]);
    expect(found(".a { box-shadow: 0 2px 4px rgb(20 40 80 / 0.3); }")).toEqual(["a raw colour"]);
    expect(found(".a { background: #fff; color: inherit; }")).toEqual(["black or white written out"]);
    expect(found(".a { color: var(--danger); }")).toEqual(["a school colour used straight as words"]);
  });

  it("finds black words on a card, which is dark in Arcade and Space", () => {
    expect(found(".a { background: var(--card); color: black; }")).toEqual(["black or white written out"]);
    expect(found(".a { color: black; }")).toEqual(["black or white written out"]);
  });

  it("leaves a black and bold badge, a mix, a shadow and a mask alone", () => {
    expect(found(".a { background: color-mix(in oklab, var(--pc) 25%, white); color: black; font-weight: 700; }")).toEqual([]);
    expect(found(".a { background: color-mix(in oklab, color-mix(in oklab, var(--pc), black 20%) 40%, white); }")).toEqual([]);
    expect(found(".a { box-shadow: 0 2px 4px rgb(0 0 0 / 0.3); mask-image: linear-gradient(#000, transparent); }")).toEqual([]);
    expect(found("/* was #fff */ .a { color: var(--text); background: url(#fade); }")).toEqual([]);
  });

  it("reads styles in a component, and not the sentences on the page", () => {
    const problems = (code: string) => rawColoursInComponent("a.tsx", code).map((use) => use.problem);
    expect(problems(`<p style={{ color: "#fff" }}>`)).toEqual(["a raw colour"]);
    expect(problems(`<p style={{ color: "var(--sc)" }}>`)).toEqual(["a school colour used straight as words"]);
    expect(problems(`<rect fill="white" />`)).toEqual(["black or white written out"]);
    expect(problems(`<p>{say("Write a colour like #1A73E8.")}</p> // #fff`)).toEqual([]);
  });

  it("says the file and the line", () => {
    expect(rawColoursInCss("a.css", "/* one\n two */\n.a {\n  color: #123456;\n}")[0]).toMatchObject({ line: 4, where: ".a" });
  });
});

describe("every page follows the theme and the school's colours", () => {
  it("has no raw colour outside the pictures and sheets in ALLOWED", () => {
    const misses = allUses.filter((use) => !isAllowed(use)).map(describeUse);
    expect(misses, misses.length + " colour(s) ignore the theme:\n\n" + misses.join("\n") + HOW_TO_FIX).toEqual([]);
  });

  it("keeps no reason in ALLOWED for something that is gone", () => {
    const unused = ALLOWED.filter((entry) => !allUses.some((use) => entry.file === use.file && entry.where.test(use.where)));
    expect(unused.map((entry) => entry.file + "  " + entry.where), "Remove these lines from ALLOWED in src/test/theme/rawColours.test.ts").toEqual([]);
  });

  it("reads no variable that nobody defines", () => {
    const css = cssFiles.map(read).map(withoutComments).join("\n");
    const scripts = [...componentFiles, ...filesUnder("src/components", /\.ts$/), ...filesUnder("src/lib", /\.tsx?$/), ...filesUnder("src/theme", /\.tsx?$/)].map(read).join("\n");
    const defined = new Set([...css.matchAll(/(--[\w-]+)\s*:/g), ...scripts.matchAll(/["'`](--[\w-]+)/g)].map((match) => match[1]));
    const used = new Set([...(css + scripts).matchAll(/var\(\s*(--[\w-]+)\s*[,)]/g)].map((match) => match[1]));
    const undefinedNames = [...used].filter((name) => !defined.has(name));
    expect(undefinedNames, "No CSS rule or style sets these variables, so the page shows their fallback in every theme. Use one from src/theme/tokens.css").toEqual([]);
  });
});
