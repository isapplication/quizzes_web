/**
 * The game categories behind the shared consent gate (quiz-docs/docs/consent-gated-games-plan.md C1): what each is
 * called, which games it covers, and what a school admin and a teacher are told about it. A school switches each
 * category on by itself, and a student's yes for one is not a yes for another.
 */

export type ConsentCategory = "COMBAT" | "TAKE" | "DEDUCTION" | "RANDOM_REWARD" | "PROFILE";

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
  /** What a yes covers, in plain words, where the games' names alone don't say it. A teacher reads it before recording one. */
  covers?: string;
}

/** What a yes for the Deduction games covers. Said the same way to the admin who switches them on and the teacher who records a yes. */
const DEDUCTION_COVERS = "Each round the game deals one or a few students a \"Trickster\" card, and the others may guess "
  + "which dinosaur name holds it. Nobody guesses or names a classmate, and guesses stay secret until the round ends. "
  + "In Trust No One each round puts students in small crews under aliases the game gives them, deals one student in each "
  + "crew a \"Decoy\" card, and lets crewmates share a hint and vote on which alias holds it. A vote is about an alias, never "
  + "a classmate, and votes stay secret until the round ends.";

export const CONSENT_CATEGORIES: ConsentCategoryInfo[] = [
  {
    value: "COMBAT",
    label: "Combat games",
    games: ["Monster Brawl", "Laser Tag", "Strike and Shield"],
    about: "In Monster Brawl the whole class works on one cartoon monster the game makes up; in Laser Tag teams light "
      + "targets on their own boards; in Strike and Shield each team has a wall of blocks, and a right answer lets a student "
      + "shield their own wall or strike every other team's wall at once. No student is ever picked as a target, nobody is "
      + "tagged or put out, and the pictures are flat cartoons: no weapons, no blood, no horror.",
    withYes: "A student sees the monster, the targets or the walls only once someone has said yes for them.",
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
  {
    value: "DEDUCTION",
    label: "Deduction games",
    games: ["Fossil Hunt", "Trust No One"],
    about: "Every round each student plays under a name the game gives them: a dinosaur name in Fossil Hunt, an alias in "
      + "Trust No One. " + DEDUCTION_COVERS + " The card is dealt by the game and passed round the class, like a part "
      + "in a play. When a round ends the game says which dinosaur or alias held it and how many guesses or votes were "
      + "right, and nothing about who guessed or voted. A wrong guess or vote costs nothing, and a student holding a "
      + "card loses nothing. None of it reaches a student's points, report or grade.",
    withYes: "A student sees the dig site, the crews, their name and their card only once someone has said yes for them.",
    withoutYes: "A student without a yes still plays every question; their own device shows the ordinary quiz, they "
      + "are never dealt the Trickster or Decoy card, and the class is never told whose device it is.",
    covers: DEDUCTION_COVERS,
  },
  {
    value: "RANDOM_REWARD",
    label: "Prize packs and the prize wheel",
    games: ["Prize packs", "the prize wheel"],
    about: "After a live game a student has finished, they may get a free prize pack or a spin of the prize wheel. It "
      + "holds one cosmetic item to wear, such as a hat or a badge. Packs and spins are earned by playing, never "
      + "bought, never sold or traded, and they never hold points, time or anything that helps in a game. A student "
      + "opens theirs privately, and the class is never told who got what.",
    withYes: "A student sees their prize pack or wheel only once someone has said yes for them.",
    withoutYes: "A student without a yes still plays every question and scores as usual; they simply get no pack or "
      + "wheel, and the class is never told.",
  },
  {
    value: "PROFILE",
    label: "Student profiles",
    games: ["Student profiles"],
    about: "A profile is a small page a student can choose to share inside their school: their character, the item they "
      + "wear, the items they have earned, their day streak and a tagline picked from a short list. It shows no scores, no rank against classmates and "
      + "no contact details, and it is never on the open internet or in a search engine. It stays hidden until the "
      + "student chooses to share it; then anyone signed in at the school can see it.",
    withYes: "A student can make and share a profile only once someone has said yes for them.",
    withoutYes: "A student without a yes still plays every question and has no profile to share; the class is "
      + "never told.",
  },
];

/** The category named, or the first one when the name is not a category (a hand-typed link). */
export function consentCategory(value: unknown): ConsentCategoryInfo {
  return CONSENT_CATEGORIES.find((c) => c.value === value) ?? CONSENT_CATEGORIES[0];
}

/** "Monster Brawl, Laser Tag, and Strike and Shield", "Chest Quest, Code Breaker and Gem Rush", "Fossil Hunt and Trust No One". */
export function gamesList(c: ConsentCategoryInfo): string {
  if (c.games.length <= 1) return c.games.join("");
  const last = c.games[c.games.length - 1];
  // A name with its own "and" (Strike and Shield) needs a comma before it, or the list reads as one game more.
  return c.games.slice(0, -1).join(", ") + (last.includes(" and ") ? ", and " : " and ") + last;
}
