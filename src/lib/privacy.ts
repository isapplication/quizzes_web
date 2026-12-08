/**
 * Retention and a student's data (differentiators-wave1-plan.md, F8a): the API's shapes and the few words built from
 * them that the People and Privacy pages share.
 */

/** The undo window of a student's erasure (decision B3); the API's own value comes back in {@link Periods}. */
export const ERASE_UNDO_DAYS = 7;

export interface Periods {
  productIpDays: number; productActivityMonths: number; productAiDraftMonths: number;
  ipDays: number | null; activityMonths: number | null; aiDraftMonths: number | null;
  effectiveIpDays: number; effectiveActivityMonths: number; effectiveAiDraftMonths: number;
  eraseAfterDays: number;
}

/** When a student will be erased, as "on 15 Dec 2026"; "soon" when the date is unknown. */
export function erasureLabel(eraseAfter: string | null | undefined, locale?: string): string {
  if (!eraseAfter) return "soon";
  const d = new Date(eraseAfter);
  if (Number.isNaN(d.getTime())) return "soon";
  return "on " + d.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
}

/** The export's file name: the student's name in plain letters and digits, and the date. */
export function studentDataFileName(name: string, today: Date = new Date()): string {
  const plain = name.normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "").toLowerCase().slice(0, 40);
  return (plain ? plain + "-" : "student-") + "data-" + today.toISOString().slice(0, 10) + ".zip";
}

/**
 * A period typed by the admin: empty means the product's period (null); otherwise a whole number from 1 to the
 * product's. Returns the value, or the message to show.
 */
export function readPeriod(raw: string, max: number, unit: "days" | "months"): { value: number | null } | { error: string } {
  const t = raw.trim();
  if (t === "") return { value: null };
  const n = Number(t);
  if (!Number.isInteger(n) || n < 1 || n > max) return { error: `Choose 1 to ${max} ${unit}, or leave it empty for ${max}.` };
  return { value: n };
}

// ---------------------------------------------------------------- the privacy page and agreement (F8b)

/** One heading of the school's privacy page and its plain sentences. */
export interface PrivacySection { id: string; title: string; lines: string[] }

export interface PrivacyPage { schoolName: string; writtenAt: string; publicPage: boolean; sections: PrivacySection[] }

export interface PrivacySettings { publicPage: boolean; contactName: string | null; contactEmail: string | null; schoolCode: string }

export interface DpaAccepted { version: string; by: string; at: string }

/** The agreement: a draft can be read but not accepted. */
export interface Agreement { version: string; draft: boolean; text: string; accepted: DpaAccepted | null; earlier: DpaAccepted[] }

export interface AdminPrivacy { settings: PrivacySettings; page: PrivacyPage; agreement: Agreement }

/** The public page's path for a school code. */
export function publicPrivacyPath(code: string): string {
  return "/s/" + encodeURIComponent(code) + "/privacy";
}

/** "8 Dec 2026", for "Written on …" and "Accepted on …"; empty when the date can't be read. */
export function shortDate(iso: string | null | undefined, locale?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
}

/** A run of text, bold or not. */
export interface Span { text: string; bold: boolean }

/** A block of the agreement: a heading, a paragraph or an item of a numbered list. */
export interface DpaBlock { kind: "heading" | "para" | "item"; spans: Span[] }

/**
 * The agreement's text (a small part of Markdown: "# " headings, "1. " numbered items with indented follow-on lines,
 * paragraphs and **bold**) as blocks React renders as text, so no HTML from the file ever reaches the page.
 */
export function dpaBlocks(text: string): DpaBlock[] {
  const out: { kind: DpaBlock["kind"]; text: string }[] = [];
  let current: { kind: DpaBlock["kind"]; text: string } | null = null;
  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (line === "") { current = null; continue; }
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    const item = /^\d+[.)]\s+(.*)$/.exec(line);
    if (heading) {
      out.push({ kind: "heading", text: heading[1] });
      current = null;
    } else if (item) {
      current = { kind: "item", text: item[1] };
      out.push(current);
    } else if (current && (current.kind === "para" || /^\s/.test(raw))) {
      current.text += " " + line;
    } else {
      current = { kind: "para", text: line };
      out.push(current);
    }
  }
  return out.map((b) => ({ kind: b.kind, spans: boldSpans(b.text) }));
}

function boldSpans(text: string): Span[] {
  const spans: Span[] = [];
  const parts = text.split("**");
  // An odd count of "**" leaves the last one as plain text.
  const closed = parts.length % 2 === 1;
  parts.forEach((t, i) => {
    const bold = i % 2 === 1 && (closed || i < parts.length - 1);
    const value = !bold && i % 2 === 1 ? "**" + t : t;
    if (value) spans.push({ text: value, bold });
  });
  return spans;
}
