/**
 * Gap 8, drag words: the player's gaps as pure state. {@code filled} holds the word in each gap ("" for an empty one);
 * every word is different, so a word is its own id. The server takes only bank words, each once, and scores per gap.
 */

/** Every gap empty. */
export function noneFilled(count: number): string[] {
  return Array.from({ length: count }, () => "");
}

/**
 * {@code word} put into {@code gap}. A word already in another gap moves; if the target gap held a word, that word
 * goes to the gap the moved word left (a swap), or back to the bank when the word came from the bank.
 */
export function placeWord(filled: string[], gap: number, word: string): string[] {
  if (gap < 0 || gap >= filled.length || !word) return filled;
  const from = filled.indexOf(word);
  const there = filled[gap];
  return filled.map((w, i) => {
    if (i === gap) return word;
    if (i === from) return there;
    return w;
  });
}

/** {@code gap} emptied; its word goes back to the bank. */
export function clearGap(filled: string[], gap: number): string[] {
  return filled.map((w, i) => (i === gap ? "" : w));
}

/** The words not in a gap, in the bank's order. */
export function bankOf(words: string[], filled: string[]): string[] {
  return words.filter((w) => !filled.includes(w));
}

/** How many gaps hold a word. */
export function filledCount(filled: string[]): number {
  return filled.filter((w) => w !== "").length;
}
