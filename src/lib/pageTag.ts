let current: string | undefined;

/** The language tag for dates and numbers on this page; undefined in English, so the browser's own style is kept. */
export const pageTag = (): string | undefined => current;

/** Set by the translator (say.tsx) when the page's language changes. */
export function setPageTag(tag: string | undefined): void {
  current = tag;
}
