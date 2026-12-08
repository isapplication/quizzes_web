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
