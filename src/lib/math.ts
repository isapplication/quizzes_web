import katex from "katex";

/**
 * Maths inside ordinary question text and answers: a teacher writes `\(` … `\)` around LaTeX, and it is stored in the
 * text field it belongs to — no new column, no new question type. `$` is left alone so a price stays a price.
 *
 * It renders as MathML, not KaTeX's own HTML, for two reasons: MathML inherits the surrounding font and size, so a
 * fraction is drawn in the grade's game look like the words around it, and nothing but the browser is needed to draw
 * it (no KaTeX stylesheet, no KaTeX fonts).
 */
const MATH = /\\\((.+?)\\\)/gs;

/** The text split into the words a teacher typed and the maths between `\(` and `\)`. */
export function splitMath(text: string): { math: boolean; text: string }[] {
  const parts: { math: boolean; text: string }[] = [];
  let at = 0;
  for (const m of text.matchAll(MATH)) {
    if (m.index > at) parts.push({ math: false, text: text.slice(at, m.index) });
    parts.push({ math: true, text: m[1] });
    at = m.index + m[0].length;
  }
  if (at < text.length) parts.push({ math: false, text: text.slice(at) });
  return parts;
}

export function hasMath(text: string): boolean {
  return new RegExp(MATH.source, "s").test(text);
}

/** The LaTeX a teacher wrote, as MathML. Bad LaTeX draws the command in red instead of throwing. */
export function renderMath(latex: string): string {
  return sanitiseMathml(katex.renderToString(latex, { output: "mathml", throwOnError: false, strict: false }));
}

// KaTeX with the default trust: false cannot emit a script, a link or an event handler, so this allow-list is a second
// lock on the one string that reaches dangerouslySetInnerHTML rather than the only one. It keeps the MathML elements
// KaTeX draws with and the attributes they need; everything else, markup and attribute alike, is dropped.
const TAGS = new Set([
  "span", "math", "semantics", "annotation", "mrow", "mi", "mn", "mo", "ms", "mtext", "mspace", "mfrac", "msqrt",
  "mroot", "msub", "msup", "msubsup", "munder", "mover", "munderover", "mmultiscripts", "mprescripts", "none",
  "mtable", "mtr", "mtd", "mpadded", "mphantom", "menclose", "mstyle", "merror", "mlabeledtr", "maction",
]);
const ATTRS = new Set([
  "xmlns", "class", "display", "displaystyle", "scriptlevel", "mathvariant", "stretchy", "separator", "fence",
  "lspace", "rspace", "voffset", "accent", "accentunder", "width", "height", "depth", "linethickness", "columnalign",
  "rowalign", "columnspacing", "rowspacing", "rowspan", "columnspan", "notation", "encoding", "largeop", "movablelimits",
]);
const ESCAPES: Record<string, string> = { "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" };

/** Keeps only the MathML elements and attributes KaTeX draws with; drops any other markup. */
export function sanitiseMathml(html: string): string {
  return html.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)((?:[^>"']|"[^"]*"|'[^']*')*?)\/?>/g, (tag, rawName: string, rawAttrs: string) => {
    const name = rawName.toLowerCase();
    if (!TAGS.has(name)) return "";
    if (tag.startsWith("</")) return `</${name}>`;
    const kept: string[] = [];
    for (const a of rawAttrs.matchAll(/([a-zA-Z:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      const attr = a[1].toLowerCase();
      const value = a[2] ?? a[3];
      if (ATTRS.has(attr)) kept.push(`${attr}="${value.replace(/[<>&"]/g, (c) => ESCAPES[c])}"`);
    }
    return `<${name}${kept.map((k) => " " + k).join("")}${/\/\s*>$/.test(tag) ? " /" : ""}>`;
  });
}

/**
 * What is wrong with the first piece of maths that will not draw, in the words KaTeX uses ("Expected '}'…"), or null
 * when every piece is fine. The teacher sees this while writing, rather than finding a broken question in a lesson.
 */
export function mathProblem(text: string): string | null {
  for (const part of splitMath(text)) {
    if (!part.math) continue;
    try {
      katex.renderToString(part.text, { output: "mathml", throwOnError: true, strict: false });
    } catch (e) {
      return (e instanceof Error ? e.message : String(e)).replace(/^KaTeX parse error:\s*/, "");
    }
  }
  return null;
}

// Said aloud instead of the LaTeX, so read-aloud and a screen reader say "one over two", not "backslash frac one two".
const SPOKEN: [RegExp, string][] = [
  [/\\d?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, " $1 over $2 "],
  [/\\sqrt\s*\[([^\]]*)\]\s*\{([^{}]*)\}/g, " root $1 of $2 "],
  [/\\sqrt\s*\{([^{}]*)\}/g, " the square root of $1 "],
  [/\^\s*\{?([^{}\s]+)\}?/g, " to the power $1 "],
  [/_\s*\{?([^{}\s]+)\}?/g, " subscript $1 "],
  [/\\times/g, " times "], [/\\div/g, " divided by "], [/\\pm/g, " plus or minus "], [/\\cdot/g, " times "],
  [/\\leq/g, " is less than or equal to "], [/\\geq/g, " is greater than or equal to "], [/\\neq/g, " is not "],
  [/\\approx/g, " is about "], [/\\pi/g, " pi "], [/\\theta/g, " theta "], [/\\circ|\\degree/g, " degrees "],
  [/\\left|\\right|\\!|\\,|\\;/g, " "],
  [/\\[a-zA-Z]+/g, " "],
  [/[{}]/g, " "],
  [/=/g, " equals "], [/\+/g, " plus "], [/(?<=\S)-(?=\S)/g, " minus "], [/\//g, " over "],
];

/** One piece of LaTeX as words, for speech. Deliberately rough: it reads the common school maths, not every formula. */
export function mathSpeech(latex: string): string {
  let said = latex;
  for (const [re, to] of SPOKEN) said = said.replace(re, to);
  return said.replace(/\s+/g, " ").trim();
}

/** The whole text as words, with any maths said rather than spelled out. */
export function textSpeech(text: string): string {
  return splitMath(text).map((p) => (p.math ? mathSpeech(p.text) : p.text)).join(" ").replace(/\s+/g, " ").trim();
}

/** What the "insert maths" buttons write. `|` marks where the cursor lands after inserting. */
export const MATH_SNIPPETS: { label: string; title: string; latex: string }[] = [
  { label: "a⁄b", title: "Fraction", latex: "\\frac{|}{ }" },
  { label: "x²", title: "Power", latex: "{|}^{2}" },
  { label: "xₙ", title: "Subscript", latex: "{|}_{n}" },
  { label: "√", title: "Square root", latex: "\\sqrt{|}" },
  { label: "×", title: "Times", latex: "| \\times " },
  { label: "÷", title: "Divided by", latex: "| \\div " },
  { label: "π", title: "Pi", latex: "\\pi |" },
  { label: "≤", title: "Less than or equal to", latex: " \\leq |" },
];
