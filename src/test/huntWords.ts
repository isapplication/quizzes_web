/**
 * Words Fossil Hunt must never use, on any screen (quiz-docs/docs/consent-gated-games-plan.md C4). The Trickster is a
 * card the game dealt, a found one is "found" and never anything harsher, and a guess is never a charge against anyone.
 * Shared by the game's unit tests and its component tests; whole words only, so "believe" and "robot" are left alone.
 */
export const FORBIDDEN = new RegExp("\\b("
  + "liars?|lie|lies|lied|lying|cheat\\w*|deceiv\\w*|deceit\\w*|impost[oe]rs?|traitors?|suspects?|suspected|accus\\w*"
  + "|vot(e|es|ed|ing) out|eliminat\\w*|caught|busted|steal\\w*|stole|stolen|rob|robs|robbed|robbing|robber\\w*|attack\\w*|victims?"
  + ")\\b", "i");
