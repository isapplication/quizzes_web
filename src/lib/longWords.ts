/** The longest word that still fits beside the answer's shape when two answers share a phone's width. */
const FITS = 8;

/**
 * True when an answer has a word too long for half a phone, such as "Personification": the answers then stack one
 * under another on a phone, so no word is broken in the middle. Hyphens and slashes already give a place to break.
 */
export function hasLongWord(answers: readonly string[]): boolean {
  return answers.some((a) => a.split(/[\s\-\u2010\u2013\u2014/]+/).some((w) => [...w].length > FITS));
}
