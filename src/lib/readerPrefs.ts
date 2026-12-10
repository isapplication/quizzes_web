/**
 * Gap 58, an immersive reader (the part that needs no AI): a reader chooses how questions and answers look to them, on their
 * own device: text size, wider spacing for easier tracking, and a plain, very legible font. The choice is kept in the browser
 * only. It is applied as attributes on the page, and the styles read them. Pure, so it is tested.
 */
export type Size = "NORMAL" | "LARGE" | "XLARGE";

export interface Prefs {
  size: Size;
  spacing: boolean;
  plainFont: boolean;
}

export const DEFAULT_PREFS: Prefs = { size: "NORMAL", spacing: false, plainFont: false };
export const SIZES: { value: Size; label: string; scale: number }[] = [
  { value: "NORMAL", label: "Normal", scale: 1 },
  { value: "LARGE", label: "Large", scale: 1.25 },
  { value: "XLARGE", label: "Extra large", scale: 1.5 },
];
export const KEY = "qp:reader";

/** Reads what was kept; anything missing or wrong falls back to the default, so a bad value can never break the page. */
export function parsePrefs(raw: string | null): Prefs {
  if (!raw) return DEFAULT_PREFS;
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    const size = SIZES.some((s) => s.value === o.size) ? (o.size as Size) : "NORMAL";
    return { size, spacing: o.spacing === true, plainFont: o.plainFont === true };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function isDefault(p: Prefs): boolean {
  return p.size === DEFAULT_PREFS.size && p.spacing === DEFAULT_PREFS.spacing && p.plainFont === DEFAULT_PREFS.plainFont;
}

/** The attributes the page carries; each is absent when it is off. */
export function attributes(p: Prefs): Record<string, string | null> {
  return {
    "data-reader-size": p.size === "NORMAL" ? null : p.size.toLowerCase(),
    "data-reader-space": p.spacing ? "on" : null,
    "data-reader-font": p.plainFont ? "plain" : null,
  };
}
