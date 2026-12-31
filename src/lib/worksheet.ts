/**
 * Printable worksheets (gap 3): a quiz's questions as they go on paper, and the answer key. Pure, so the page only
 * draws what this returns. A question that needs a screen (dropping a pin on a picture) is left out and counted.
 */
import { type Solid, solidOf } from "./solids";
import { gapCount, hotTextParts, hotWords, keyText, type AnswerKey } from "./questionTypes";

/** A question from a teacher's own quiz or a library quiz, as the worksheet needs it. */
export interface SheetSource {
  type: string;
  text: string;
  choices: string[];
  /** Every right choice (one for a quiz or true/false question); empty for a poll. */
  correctIndexes: number[];
  /** The type's own content and key: accept, answer/unit/tol, order, blanks, categories/catItems, pairs, back, min/max… */
  payload: Record<string, unknown> | null;
  explanation?: string | null;
  /** A clip to watch first (gap 10), on a slide or any other question; null/undefined for none. */
  video?: { id: string; start?: number | null; end?: number | null } | null;
  /** Gap 11: a passage of text beside the question; null/undefined for none. */
  passage?: { title?: string; text: string } | null;
}

export type SheetBody =
  | { as: "choices"; choices: string[]; many: boolean }
  | { as: "line"; unit?: string; range?: string }
  | { as: "lines"; count: number }
  | { as: "order"; items: string[] }
  | { as: "blanks"; parts: (string | number)[] }
  | { as: "hot"; parts: string[]; words: string[] }
  | { as: "sort"; categories: string[]; items: string[] }
  | { as: "match"; left: string[]; right: string[] }
  | { as: "scale"; min: number; max: number; lowLabel: string; highLabel: string };

export type SheetItem =
  | { kind: "slide"; source: number; title: string | null; text: string; video: string | null; passage: { title: string; text: string } | null }
  | { kind: "question"; source: number; number: number; type: string; text: string; instruction: string;
      body: SheetBody; key: string | null; explanation: string | null; video: string | null;
      passage: { title: string; text: string } | null;
      /** Turn and find: printed as its flat pictures. */
      solid: Solid | null };

export interface Sheet {
  items: SheetItem[];
  /** Questions that need a screen (picture pins), left out. */
  leftOut: number;
}

/** A, B, C… for choices on paper. */
export function letter(i: number): string {
  return String.fromCharCode(65 + i);
}

/** "Watch https://youtu.be/dQw4w9WgXcQ from 0:40 to 1:15" (gap 10); null when there is no clip. */
export function videoLine(video: { id: string; start?: number | null; end?: number | null } | null | undefined): string | null {
  if (!video) return null;
  const start = video.start && video.start > 0 ? video.start : 0;
  const link = "https://youtu.be/" + video.id;
  const from = clockText(start);
  return video.end ? `Watch ${link} from ${from} to ${clockText(video.end)}` : `Watch ${link} from ${from}`;
}

function clockText(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}

const SCREEN_ONLY = new Set(["PIN_ANSWER", "DROP_PIN", "LABEL_DIAGRAM", "SKILL_GAME"]);

/**
 * The worksheet of these questions, numbered in order (slides are shown but not numbered). {@code key} is null when
 * there is no right answer (polls, opinions).
 */
export function worksheet(questions: SheetSource[]): Sheet {
  const items: SheetItem[] = [];
  let leftOut = 0;
  let number = 0;
  // Gap 11: a run of questions sharing one passage prints it once, above the first; a changed or absent passage
  // breaks the run.
  let prevPassage: { title: string; text: string } | null = null;
  questions.forEach((q, source) => {
    if (SCREEN_ONLY.has(q.type)) {
      leftOut++;
      return;
    }
    const psg = q.passage?.text?.trim() ? { title: (q.passage.title ?? "").trim(), text: q.passage.text.trim() } : null;
    const passage = psg && (!prevPassage || prevPassage.title !== psg.title || prevPassage.text !== psg.text) ? psg : null;
    prevPassage = psg;
    const p = q.payload ?? {};
    if (q.type === "SLIDE") {
      items.push({ kind: "slide", source, title: str(p.title), text: q.text, video: videoLine(q.video), passage });
      return;
    }
    const [instruction, body, key] = paper(q, p);
    items.push({ kind: "question", source, number: ++number, type: q.type, text: body.as === "blanks" || body.as === "hot" ? "" : q.text,
      instruction, body, key, explanation: q.explanation?.trim() || null, video: videoLine(q.video), passage, solid: solidOf(p.solid) });
  });
  return { items, leftOut };
}

function paper(q: SheetSource, p: Record<string, unknown>): [string, SheetBody, string | null] {
  const k = p as AnswerKey;
  switch (q.type) {
    case "QUIZ":
    case "TRUE_FALSE":
      return ["Circle one answer.", { as: "choices", choices: q.choices, many: false }, letters(q.choices, q.correctIndexes)];
    case "MULTI_SELECT":
      return ["Tick every right answer.", { as: "choices", choices: q.choices, many: true }, letters(q.choices, q.correctIndexes)];
    case "POLL":
      return ["Circle your choice.", { as: "choices", choices: q.choices, many: false }, null];
    case "TYPE_ANSWER":
      return ["Write your answer.", { as: "line" }, keyText(q.type, k, [], [])];
    case "SLIDER": {
      const min = num(p.min), max = num(p.max);
      return ["Write a number.", { as: "line", unit: str(p.unit) ?? undefined,
        range: min !== null && max !== null ? `between ${min} and ${max}` : undefined },
        keyText(q.type, k, [], [], num(p.step) ?? 1)];
    }
    case "PUZZLE": {
      const order = strings(p.order).length ? strings(p.order) : q.choices;
      return ["Number them in the right order, starting with 1.", { as: "order", items: mixed(order, q.text) },
        order.length ? order.join(" → ") : null];
    }
    case "FILL_BLANKS":
      return ["Fill in each gap.", { as: "blanks", parts: parts(q.text) }, keyText(q.type, k, [], [])];
    case "DRAG_WORDS": {
      // On paper the list is written out (alphabetical, as on screen) and each word is used once.
      const bank = [...strings(Array.isArray(p.blanks) ? (p.blanks as unknown[]).map((g) => (Array.isArray(g) ? g[0] : g)) : []),
        ...strings(p.extras)].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
      return [bank.length ? "Fill each gap with a word from this list, using each word once: " + bank.join(", ") + "."
        : "Fill in each gap.", { as: "blanks", parts: parts(q.text) }, keyText(q.type, k, [], [])];
    }
    case "HOT_TEXT": {
      // Gap 12: the passage prints with each hot word boxed (blank on paper); the key circles the right ones.
      const words = hotWords(q.text);
      const right = words.filter((_, i) => q.correctIndexes.includes(i));
      return ["Box every word you think is right.", { as: "hot", parts: hotTextParts(q.text), words },
        right.length ? right.join(", ") : null];
    }
    case "CATEGORISE": {
      const cats = strings(p.categories).length ? strings(p.categories) : strings(p.categoryLabels);
      const items = Array.isArray(p.catItems) ? (p.catItems as { text: string }[]).map((it) => String(it.text))
        : strings(p.items);
      return ["Write each item under its group.", { as: "sort", categories: cats, items: mixed(items, q.text) },
        keyText(q.type, { categories: cats, catItems: k.catItems }, [], [])];
    }
    case "MATCH": {
      const pairs = Array.isArray(p.pairs) ? (p.pairs as [string, string][]) : [];
      const right = mixed(pairs.map((pr) => String(pr[1])), q.text);
      return ["Write the letter of the match next to each number.",
        { as: "match", left: pairs.map((pr) => String(pr[0])), right },
        pairs.length ? pairs.map((pr, i) => `${i + 1}–${letter(right.indexOf(String(pr[1])))}`).join(", ") : null];
    }
    case "CARD":
      return ["Write the answer.", { as: "line" }, str(p.back)];
    case "SCALE":
      return ["Circle a number.", { as: "scale", min: num(p.min) ?? 1, max: num(p.max) ?? 5,
        lowLabel: str(p.lowLabel) ?? "", highLabel: str(p.highLabel) ?? "" }, null];
    case "OPEN_ENDED":
      return ["Write your answer.", { as: "lines", count: 5 }, null];
    case "WORD_CLOUD":
      return ["Write a word or short phrase.", { as: "line" }, null];
    case "BRAINSTORM":
      return ["Write your ideas.", { as: "lines", count: 4 }, null];
    default:
      return ["Write your answer.", { as: "lines", count: 2 }, keyText(q.type, k, q.choices, q.correctIndexes)];
  }
}

/** "B. Paris" or "A. 2, C. 4": the right choices by letter. */
function letters(choices: string[], right: number[]): string | null {
  const picked = right.filter((i) => i >= 0 && i < choices.length).sort((a, b) => a - b);
  return picked.length ? picked.map((i) => `${letter(i)}. ${choices[i]}`).join(", ") : null;
}

/** The sentence split at its gaps: text, then the gap's number (1, 2…), and so on. */
export function parts(text: string): (string | number)[] {
  if (gapCount(text) === 0) return [text];
  const out: (string | number)[] = [];
  const pieces = text.split(/_{3,}/u);
  pieces.forEach((piece, i) => {
    if (piece) out.push(piece);
    if (i < pieces.length - 1) out.push(i + 1);
  });
  return out;
}

/**
 * The same items in a mixed order that is the same every time for this question (so a reprint matches its key), and
 * never the right order when there are two or more different items.
 */
export function mixed<T>(items: T[], seed: string): T[] {
  const out = [...items];
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  if (out.length > 1 && out.every((v, i) => v === items[i])) out.push(out.shift()!);
  return out;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function strings(v: unknown): string[] {
  return Array.isArray(v) ? v.map(String) : [];
}
