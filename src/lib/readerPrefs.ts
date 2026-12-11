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
  /** Part run P6: a line focus ruler, a clear band across the page with the rest dimmed, that follows the pointer and focus. */
  ruler: boolean;
}

export const DEFAULT_PREFS: Prefs = { size: "NORMAL", spacing: false, plainFont: false, ruler: false };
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
    return { size, spacing: o.spacing === true, plainFont: o.plainFont === true, ruler: o.ruler === true };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function isDefault(p: Prefs): boolean {
  return p.size === DEFAULT_PREFS.size && p.spacing === DEFAULT_PREFS.spacing && p.plainFont === DEFAULT_PREFS.plainFont
    && p.ruler === DEFAULT_PREFS.ruler;
}

/** The attributes the page carries; each is absent when it is off. */
export function attributes(p: Prefs): Record<string, string | null> {
  return {
    "data-reader-size": p.size === "NORMAL" ? null : p.size.toLowerCase(),
    "data-reader-space": p.spacing ? "on" : null,
    "data-reader-font": p.plainFont ? "plain" : null,
    "data-reader-ruler": p.ruler ? "on" : null,
  };
}

/** Part run P6: the ruler's band, in pixels: about two lines of text at the chosen size. */
export function rulerHeight(size: Size): number {
  const scale = SIZES.find((s) => s.value === size)?.scale ?? 1;
  return Math.round(64 * scale);
}

/**
 * Part run P6: where the band's middle sits (px from the top of the window), kept so the band never leaves the window:
 * from the pointer or the focused control's middle.
 */
export function rulerY(y: number, windowHeight: number, band: number): number {
  const half = band / 2;
  if (windowHeight <= band) return windowHeight / 2;
  return Math.min(windowHeight - half, Math.max(half, y));
}
