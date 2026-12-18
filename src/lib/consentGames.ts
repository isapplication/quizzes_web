/**
 * The game categories behind the shared consent gate (quiz-docs/docs/consent-gated-games-plan.md C1): what each is
 * called, which games it covers, and what a school admin and a teacher are told about it. A school switches each
 * category on by itself, and a student's yes for one is not a yes for another.
 */

export type ConsentCategory = "COMBAT" | "TAKE";

export interface ConsentCategoryInfo {
  value: ConsentCategory;
  /** "Combat games": the category's name on both pages. */
  label: string;
  /** The games it covers, as their mode cards name them. */
  games: string[];
  /** What the games are, for an admin deciding whether to switch them on. */
  about: string;
  /** What a student with a yes sees that a student without one does not. */
  withYes: string;
  /** What happens for a student with no yes. Nobody is left out, and the class is never told. */
  withoutYes: string;
}

export const CONSENT_CATEGORIES: ConsentCategoryInfo[] = [
  {
    value: "COMBAT",
    label: "Combat games",
    games: ["Monster Brawl", "Laser Tag"],
    about: "In Monster Brawl the whole class works on one cartoon monster the game makes up; in Laser Tag teams light "
      + "targets on their own boards. Neither game has a student play against a classmate, nobody is tagged or put out, "
      + "and the pictures are flat cartoons: no weapons, no blood, no horror.",
    withYes: "A student sees the monster or the targets only once someone has said yes for them.",
    withoutYes: "A student without a yes still plays every question and scores as usual; their own device shows the "
      + "ordinary quiz, and the class is never told whose device it is.",
  },
  {
    value: "TAKE",
    label: "Collect-and-take games",
    games: ["Chest Quest", "Code Breaker", "Gem Rush"],
    about: "Students collect gold, credits or gems with right answers, and now and then one of them gets a take. A take "
      + "is never aimed at a classmate: it collects a little from the whole class at once, and nobody is ever told "
      + "whose take it was or whom it reached. A wrong answer takes nothing away, and none of it reaches a student's "
      + "points, report or grade.",
    withYes: "A student sees the chests, the code or the gems only once someone has said yes for them.",
    withoutYes: "A student without a yes still plays every question; their own device shows the ordinary quiz, nothing "
      + "is ever collected from them, and the class is never told whose device it is.",
  },
];

/** The category named, or the first one when the name is not a category (a hand-typed link). */
export function consentCategory(value: unknown): ConsentCategoryInfo {
  return CONSENT_CATEGORIES.find((c) => c.value === value) ?? CONSENT_CATEGORIES[0];
}

/** "Monster Brawl and Laser Tag", "Chest Quest, Code Breaker and Gem Rush". */
export function gamesList(c: ConsentCategoryInfo): string {
  if (c.games.length <= 1) return c.games.join("");
  return c.games.slice(0, -1).join(", ") + " and " + c.games[c.games.length - 1];
}
