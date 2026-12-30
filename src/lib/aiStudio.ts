/**
 * AI Studio (Wave 3: 3c every type, 3d sources and the monthly limit, 3f lessons and worked solutions): what a
 * teacher can draft from and its limits (the same as the API's, so the page can say so before sending), the request
 * the page sends, and the cost estimate in words.
 */
import type { FormatId, LevelId } from "./aiFormats";
import { partsOf } from "./questionParts";
import { fromServer, type EditorQuestion, type QType, toServer } from "./questionTypes";

export type SourceKind = "TOPIC" | "TEXT" | "WIKIPEDIA" | "WEB" | "PDF" | "PHOTOS";
export type DraftKind = "QUIZ" | "LESSON";

/** The limits the API checks (AiSources): shown next to each source, and checked here first. */
export const SOURCE_LIMITS = {
  topic: 300,
  minText: 100,
  maxText: 20_000,
  pdfMb: 10,
  pdfPages: 20,
  photos: 5,
  photoMb: 10,
} as const;

export const SOURCES: { kind: SourceKind; label: string; hint: string }[] = [
  { kind: "TOPIC", label: "A topic", hint: "Describe it in 3 to 300 characters." },
  { kind: "TEXT", label: "Pasted text", hint: "100 to 20,000 characters, such as a reading passage or your notes." },
  { kind: "WIKIPEDIA", label: "A Wikipedia article", hint: "Its title or its wikipedia.org link. Other sites can't be used." },
  { kind: "WEB", label: "A web page", hint: "A public page anyone can open. IS Quiz reads up to 20,000 characters of its text. Use pages you are allowed to use." },
  { kind: "PDF", label: "A PDF", hint: "Up to 20 pages and 10 MB, not password-protected. Save slides as a PDF first." },
  { kind: "PHOTOS", label: "Photos of notes", hint: "Up to 5 JPEG or PNG photos, 10 MB each. Only the picture is sent, never the camera's details." },
];

/** The types AI Studio writes in a quiz (W46): every type but slides, which only a lesson has. */
export const WRITABLE: QType[] = ["QUIZ", "TRUE_FALSE", "MULTI_SELECT", "TYPE_ANSWER", "SLIDER", "PUZZLE", "CATEGORISE", "FILL_BLANKS", "POLL"];
export const DEFAULT_TYPES: QType[] = ["QUIZ", "TRUE_FALSE"];

/** What the teacher has filled in on the form. */
export interface SourceInput {
  topic: string;
  text: string;
  wikipedia: string;
  webAddress: string;
  files: { name: string; size: number; type: string }[];
}

const MB = 1024 * 1024;

/** What is missing or too big for this source, in words; null when it can be sent. */
export function sourceProblem(kind: SourceKind, input: SourceInput): string | null {
  const topic = input.topic.trim();
  if (topic.length > SOURCE_LIMITS.topic) return "Keep the topic to 300 characters.";
  switch (kind) {
    case "TOPIC":
      return topic.length < 3 ? "Describe the topic in 3 to 300 characters." : null;
    case "TEXT": {
      const n = input.text.trim().length;
      if (n < SOURCE_LIMITS.minText) return "Paste at least 100 characters of text.";
      if (n > SOURCE_LIMITS.maxText) return `The text is ${n.toLocaleString("en")} characters; AI Studio reads up to 20,000. Paste a shorter part.`;
      return null;
    }
    case "WIKIPEDIA":
      return input.wikipedia.trim() ? null : "Type a Wikipedia article's title, or paste its link.";
    case "WEB":
      return input.webAddress.trim() ? null : "Paste the page's address.";
    case "PDF": {
      if (input.files.length !== 1) return "Choose one PDF.";
      const f = input.files[0];
      if (f.type && f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) return "That file isn't a PDF.";
      return f.size > SOURCE_LIMITS.pdfMb * MB ? "The PDF is larger than 10 MB. Choose a smaller one." : null;
    }
    case "PHOTOS": {
      if (input.files.length === 0) return "Choose 1 to 5 photos.";
      if (input.files.length > SOURCE_LIMITS.photos) return "Choose up to 5 photos at a time.";
      if (input.files.some((f) => f.size > SOURCE_LIMITS.photoMb * MB)) return "Each photo can be up to 10 MB.";
      if (input.files.some((f) => f.type && f.type !== "image/jpeg" && f.type !== "image/png")) {
        return "Photos must be JPEG or PNG images.";
      }
      return null;
    }
  }
}

/** The run's settings, as POST /api/v1/ai/drafts takes them. */
export interface StartSettings {
  format: FormatId;
  level: LevelId;
  sourceKind: SourceKind;
  topic: string;
  text: string;
  wikipedia: string;
  webAddress: string;
  grade: number;
  subject: string;
  /** The course it is for: the AI is told its name and the quiz is filed under it. Null: a subject only. */
  courseId: string | null;
  count: number;
  classCode: string | null;
  types: QType[];
}

/** A lesson has slides; everything else is a quiz to the rest of IS Quiz. */
export function draftKind(format: FormatId): DraftKind {
  return format === "LESSON" ? "LESSON" : "QUIZ";
}

export function startJson(s: StartSettings) {
  return {
    topic: s.topic.trim(),
    grade: s.grade,
    subject: s.subject,
    courseId: s.courseId,
    count: s.count,
    classCode: s.classCode || null,
    types: s.types,
    format: s.format,
    level: s.level,
    kind: draftKind(s.format),
    sourceKind: s.sourceKind,
    text: s.sourceKind === "TEXT" ? s.text : null,
    wikipedia: s.sourceKind === "WIKIPEDIA" ? s.wikipedia.trim() : null,
    webAddress: s.sourceKind === "WEB" ? s.webAddress.trim() : null,
  };
}

/**
 * The request body: JSON for a topic, text, Wikipedia or a web page; for a PDF or photos, a FormData upload with the settings as a
 * JSON part named "request" and each file as "files" (the API reads them in memory and keeps none, W48).
 */
export function startBody(s: StartSettings, files: File[]): unknown {
  if (s.sourceKind !== "PDF" && s.sourceKind !== "PHOTOS") return startJson(s);
  const form = new FormData();
  form.append("request", new Blob([JSON.stringify(startJson(s))], { type: "application/json" }), "request.json");
  files.forEach((f) => form.append("files", f, f.name));
  return form;
}

/** The site's name for a link to the page a quiz was drafted from; null when it can't be a link (only https pages are). */
export function siteName(address: string | null | undefined): string | null {
  if (!address) return null;
  try {
    const url = new URL(address);
    return url.protocol === "https:" ? url.hostname.replace(/^www\./, "") : null;
  } catch {
    return null;
  }
}

/**
 * The workspace's AI spending this month on its own AI key, in US dollars. {@code ceiling} and {@code remaining} are
 * null when the school admin has set no monthly limit.
 */
export interface Allowance {
  ceiling: number | null;
  spent: number;
  reserved: number;
  remaining: number | null;
}

export interface Estimate {
  mode: "LIVE" | "SAMPLE";
  usd: number;
  /** What the draft would cost with a real AI provider (sample mode shows it). */
  withClaudeUsd: number;
  /** An upper bound: a PDF's pages or an article's length aren't known before it is read. */
  upTo: boolean;
  allowance: Allowance;
}

/** "$0.12"; "under $0.01" for a cost too small to show. */
export function money(usd: number): string {
  if (usd > 0 && usd < 0.005) return "under $0.01";
  return "$" + usd.toFixed(2);
}

/** "No monthly limit set", or "Monthly limit $20.00, $15.50 left". */
export function allowanceText(a: Pick<Allowance, "ceiling" | "remaining">): string {
  if (a.ceiling === null || a.ceiling === undefined) return "No monthly limit set";
  const left = Math.max(0, a.remaining ?? 0);
  return "Monthly limit $" + Number(a.ceiling).toFixed(2) + ", $" + left.toFixed(2) + " left";
}

/** The estimate before "Draft", in words: an estimate of what your school's AI provider charges. */
export function estimateText(e: Estimate): string {
  const limit = allowanceText(e.allowance) + ".";
  if (e.mode === "SAMPLE") {
    return "Sample mode: this draft costs nothing (with an AI provider it would be " + (e.upTo ? "up to " : "about ")
      + money(e.withClaudeUsd) + "). " + limit;
  }
  return "This draft costs " + (e.upTo ? "up to " : "about ") + money(e.usd) + " on your school's AI account (an estimate). "
    + limit;
}

/** True when the monthly limit can't take this draft: the page says so, and the API would refuse it. No limit: never. */
export function overAllowance(e: Estimate): boolean {
  const { ceiling, remaining } = e.allowance;
  if (ceiling === null || ceiling === undefined || remaining === null || remaining === undefined) return false;
  return remaining <= 0 || e.usd > remaining;
}

/** A draft as the review edits it: the editor's own shape, with the draft's position to link it back (AI activity). */
export interface ReviewItem {
  position: number | null;
  q: EditorQuestion;
  /** The question IS Quiz puts at the end itself (an exit ticket's "How sure do you feel?"); it always stays last. */
  closing?: boolean;
  /** For a question copied from the teacher's file: whether the file gave its answer or the AI worked it out. */
  answerFrom?: "FILE" | "AI" | null;
}

/** The review with newly checked drafts added, and the closing question, if there is one, after them. */
export function withNewDrafts<T extends ReviewItem>(now: T[], fresh: T[], closing: T | null): T[] {
  const last = now.filter((i) => i.closing);
  return [...now.filter((i) => !i.closing), ...fresh, ...(last.length > 0 ? last : closing ? [closing] : [])];
}

/** A draft from the API (AiStudioController.QuestionOut) in the editor's shape; AI drafts are standard points. */
export function draftToEditor(raw: Record<string, unknown>): EditorQuestion {
  return { ...fromServer(raw), points: 1 };
}

/** What publishing sends for one kept draft (AiStudioService.EditedQuestion). */
export function toPublish(item: ReviewItem) {
  return { ...toServer(item.q), position: item.position };
}

/** What "Add explanations with AI" returns (Part item L1): proposals only, nothing is saved by the server. */
export interface ExplanationProposal { position: number; explanation: string }
export interface ExplanationsProposed {
  runId: string;
  mode: string;
  model: string;
  proposals: ExplanationProposal[];
  asked: number;
  missing: number;
}

/**
 * Puts the proposals in the questions' explanation fields. A question that has an explanation by now (the teacher typed
 * one while the AI was working) is never overwritten. Returns the new list and how many were filled.
 */
export function applyExplanations(
  questions: EditorQuestion[],
  proposals: ExplanationProposal[],
): { questions: EditorQuestion[]; filled: number } {
  let filled = 0;
  const next = questions.map((q, i) => {
    const p = proposals.find((x) => x.position === i);
    if (!p || (q.explanation ?? "").trim() !== "") return q;
    filled++;
    return { ...q, explanation: p.explanation };
  });
  return { questions: next, filled };
}

/** The sentence under the button after a run, in words a teacher can act on. */
export function explanationsNotice(filled: number, p: ExplanationsProposed): string {
  const base = filled === 1 ? "The AI wrote 1 explanation." : "The AI wrote " + filled + " explanations.";
  const more = p.missing > 0
    ? " " + p.missing + (p.missing === 1 ? " question was" : " questions were") + " left for another run: press the button again."
    : "";
  const sample = p.mode === "SAMPLE" ? " These are sample explanations because no AI key is set for your school." : "";
  return base + " Read each one before you publish: they are saved as a draft, and you can change any of them." + more + sample;
}

/** The places in the review of every question about the same text as the one at {@code index}; just that one when none is. */
export function sameText(items: ReviewItem[], index: number): number[] {
  const place = partsOf(items.map((i) => i.q.payload.passage))[index];
  if (!place) return [index];
  return Array.from({ length: place.of }, (_, k) => index - (place.part - 1) + k);
}

/**
 * The review after an edit to one question. Its text changes in every question about the same text, wherever it is in the
 * list. A shared text that was emptied stays shared, so what the teacher types next goes to all of them too.
 */
export function withEdit<T extends ReviewItem>(items: T[], index: number, patch: Partial<EditorQuestion>): T[] {
  const before = items[index].q.payload.passage;
  const edited = patch.payload && !patch.type ? patch.payload.passage ?? null : before;
  const isShared = (it: T) => it.q.payload.passage?.title === before?.title && it.q.payload.passage?.text === before?.text;
  if (!before || edited === before || items.filter(isShared).length < 2) {
    return items.map((it, k) => (k === index ? { ...it, q: { ...it.q, ...patch } } : it));
  }
  const passage = edited ?? { title: "", text: "" };
  return items.map((it, k) => {
    const q = k === index ? { ...it.q, ...patch } : it.q;
    return isShared(it) ? { ...it, q: { ...q, payload: { ...q.payload, passage } } } : it;
  });
}
