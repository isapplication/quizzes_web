import { pageTag } from "./pageTag";
import { LIMITS, type QType } from "@/lib/questionTypes";

/** What a teacher needs to write one question type: shown under the type picker and in the question types guide. */
export interface QuestionHelp {
  /** What players see and do. */
  does: string;
  /** The steps in the editor, in order. */
  steps: string[];
  /** The rules that stop a save, in the words of the save check. */
  rules: string[];
  /** One example, kept short. */
  example: string;
  /** How points work. */
  scoring: { label: "Full points" | "Partial points" | "No points"; text: string };
}

const FULL = (text: string): QuestionHelp["scoring"] => ({ label: "Full points", text });
const PARTIAL = (text: string): QuestionHelp["scoring"] => ({ label: "Partial points", text });
const NONE = (text: string): QuestionHelp["scoring"] => ({ label: "No points", text });

/**
 * One entry per question type. Every number comes from LIMITS, so the help never disagrees with the save check
 * ({@code missing()} in questionTypes). A new question type needs an entry here: the test fails until it has one.
 */
export const QTYPE_HELP: Record<QType, QuestionHelp> = {
  QUIZ: {
    does: "Players pick one answer from the list.",
    steps: ["Write the question.", "Write the answers, two to six. Add a picture to an answer if it helps.", "Mark the one correct answer."],
    rules: [`${LIMITS.minChoices} to ${LIMITS.maxChoices} answers, each up to ${LIMITS.answer} characters.`, "Exactly one answer marked correct.", "Every answer different, none empty."],
    example: "Which planet is closest to the Sun? Mercury (correct), Venus, Earth, Mars.",
    scoring: FULL("The player earns the question's points, more for answering faster."),
  },
  TRUE_FALSE: {
    does: "Players say whether a statement is true or false.",
    steps: ["Write the statement as the question.", "Mark True or False as the correct answer."],
    rules: ["Exactly one of True or False marked correct. Without it the question can't be saved."],
    example: "The Sun is a star. True.",
    scoring: FULL("The player earns the question's points, more for answering faster."),
  },
  MULTI_SELECT: {
    does: "Players pick every right answer.",
    steps: ["Write the question.", "Write the answers.", "Mark each correct answer, and leave the others unmarked."],
    rules: [`${LIMITS.minChoices} to ${LIMITS.maxChoices} answers.`, "At least one marked correct.", "At least one left unmarked: when every answer is correct, there is nothing to choose."],
    example: "Which of these are mammals? Whale (correct), Dolphin (correct), Shark, Trout.",
    scoring: PARTIAL("Right picks earn points and wrong picks lose them."),
  },
  POLL: {
    does: "Players vote for an option. There is no right answer.",
    steps: ["Write the question.", "Write the options, two to six."],
    rules: [`${LIMITS.minChoices} to ${LIMITS.maxChoices} options, each up to ${LIMITS.answer} characters.`, "Every option different, none empty."],
    example: "Which topic should we revise first? Fractions, Decimals, Percentages.",
    scoring: NONE("Votes are shown to the class as bars."),
  },
  TYPE_ANSWER: {
    does: "Players type a short answer.",
    steps: ["Write the question.", "Type the right answer under Accepted answers.", "Add other spellings or forms you accept."],
    rules: [`At least ${LIMITS.minAccept} and at most ${LIMITS.maxAccept} accepted answers, each up to ${LIMITS.accept} characters.`, "No empty accepted answer.", "Two answers that match once capitals and end punctuation are ignored count as the same, so remove one."],
    example: "What is the capital of Japan? Accepted: Tokyo.",
    scoring: FULL("A typed answer matches if it equals an accepted answer, ignoring capitals and end punctuation."),
  },
  FILL_BLANKS: {
    does: "Players read a sentence and type a word into each gap.",
    steps: ["Write the sentence and mark each gap with three underscores ___.", "A box appears for each gap. Type the right answer.", "Add other spellings you accept for the same gap."],
    rules: [`At least one gap and at most ${LIMITS.maxBlanks}.`, "Every gap needs at least one accepted answer, with no empty answer boxes.", `Each gap accepts up to ${LIMITS.blankAccepted} answers of ${LIMITS.blank} characters or fewer.`, `The sentence is up to ${LIMITS.blanksText} characters.`],
    example: "The capital of France is ___, on the river ___. Gap 1: Paris. Gap 2: Seine.",
    scoring: PARTIAL("A player earns points for each gap they get right."),
  },
  DRAG_WORDS: {
    does: "Players drag words from a list into the gaps of a passage.",
    steps: ["Write the passage and mark each gap with three underscores ___.", "Write the one right word for each gap.", "Add extra words that fit no gap, if you want to make it harder."],
    rules: [`At least one gap and at most ${LIMITS.maxBlanks}.`, "A word for every gap.", `At most ${LIMITS.maxExtras} extra words, none empty.`, `Each word up to ${LIMITS.blank} characters, and every word different so each has one place.`],
    example: "Plants make food by ___, using light and ___. Words: photosynthesis, water. Extra: gravity.",
    scoring: PARTIAL("A player earns points for each word placed in the right gap."),
  },
  HOT_TEXT: {
    does: "Players tap the words in a passage that they think are right.",
    steps: ["Write the passage.", "Wrap each hot word in one asterisk, like *word*.", "Mark which hot words are right."],
    rules: [`${LIMITS.minChoices} to ${LIMITS.maxChoices} words marked hot.`, "At least one right and at least one wrong: when every word is right, there is nothing to choose.", `Each hot word up to ${LIMITS.answer} characters.`],
    example: "Find the verbs: The dog *runs* across the *field* and *jumps*. Right: runs, jumps.",
    scoring: PARTIAL("Right taps earn points and wrong taps lose them."),
  },
  SKILL_GAME: {
    does: "Players solve a round of a 3D game on their own device, with hints that grow with their tries.",
    steps: ["Choose a game that fits the subject and grade.", "Pick a ready level, or set your own values.", "Press Try it to play the level yourself before the class does."],
    rules: ["The level must have a solution. If it has none, the editor says why.", "Each player needs a device of their own."],
    example: "Shape code: find the hidden row of 3 shapes. Each clue says how many shapes are in the right place.",
    scoring: PARTIAL("Solving it brings 10 marks. Each mistake after the free tries costs 2, but never below 4. Speed never changes the marks."),
  },
  SLIDER: {
    does: "Players pick a number on a scale.",
    steps: ["Write the question.", "Enter the lowest value, the highest value and the step.", "Enter the right answer and how far off it may be (tolerance, 0 for exact).", "Add a unit if you want one."],
    rules: ["The highest value is bigger than the lowest, and the step is bigger than 0.", "The step divides the range evenly.", `At most ${LIMITS.maxSteps.toLocaleString(pageTag())} steps.`, "The right answer is between the lowest and highest values and sits on a step.", `The unit is up to ${LIMITS.unit} characters.`],
    example: "How many degrees are in a right angle? From 0 to 180, step 5, answer 90, tolerance 0.",
    scoring: FULL("Full points inside the tolerance, none outside."),
  },
  PUZZLE: {
    does: "Players put items in the right order.",
    steps: ["Write the question.", "Write the items in the right order. Players see them shuffled."],
    rules: [`${LIMITS.minItems} to ${LIMITS.maxItems} items, each up to ${LIMITS.item} characters.`, "Every item different, none empty."],
    example: "Order the life cycle: Egg, Caterpillar, Pupa, Butterfly.",
    scoring: FULL("Full points when the whole order is right."),
  },
  CATEGORISE: {
    does: "Players sort items into categories.",
    steps: ["Write the question.", "Add the categories.", "Add the items and choose each item's category."],
    rules: [`${LIMITS.minCategories} to ${LIMITS.maxCategories} categories, each up to ${LIMITS.categoryLabel} characters.`, `${LIMITS.minCatItems} to ${LIMITS.maxCatItems} items, each up to ${LIMITS.catItem} characters.`, "Every category and item different, none empty.", "Every item assigned to a category."],
    example: "Sort the animals. Mammals: Whale, Bat. Birds: Eagle, Penguin.",
    scoring: PARTIAL("A player earns points for each item in the right category."),
  },
  SLIDE: {
    does: "A screen of information between questions. Players answer nothing.",
    steps: ["Give the slide a title.", "Add text, a picture or a video if you want."],
    rules: [`A title, up to ${LIMITS.slideTitle} characters.`, `Text up to ${LIMITS.slideText} characters.`],
    example: "Title: Photosynthesis. Text: Plants turn light into food.",
    scoring: NONE("A slide has no answers."),
  },
  SCALE: {
    does: "Players rate something on a scale.",
    steps: ["Write the question.", "Start the scale at 0 or 1 and end it at up to 10.", "Label both ends."],
    rules: ["The scale starts at 0 or 1.", `It ends at a whole number above the start, up to ${LIMITS.scaleMax}.`, `Both ends labelled, each up to ${LIMITS.scaleLabel} characters.`],
    example: "How confident are you with fractions? 1 Not at all to 5 Very.",
    scoring: NONE("The class sees the spread of ratings."),
  },
  WORD_CLOUD: {
    does: "Players each send one word or short phrase. They show as a cloud when you're ready.",
    steps: ["Write the question. That is all."],
    rules: [`Players send up to ${LIMITS.cloudWord} characters.`],
    example: "One word that describes how you feel about fractions.",
    scoring: NONE("Common words show larger."),
  },
  OPEN_ENDED: {
    does: "Players write a short answer. You choose what the class sees.",
    steps: ["Write the question. That is all."],
    rules: [`Players write up to ${LIMITS.openText} characters.`],
    example: "What is one thing you learned today?",
    scoring: NONE("Nothing is scored."),
  },
  PIN_ANSWER: {
    does: "Players tap the right place on a picture.",
    steps: ["Write the question.", "Add the picture and describe it in a few words.", "Mark each right area on the picture."],
    rules: ["A picture, with a description for people who can't see it.", `At least one and at most ${LIMITS.maxAreas} right areas.`],
    example: "Tap the heart on this diagram of the body.",
    scoring: FULL("Full points when the tap lands inside any right area."),
  },
  LABEL_DIAGRAM: {
    does: "Players put each label on its numbered spot on a picture.",
    steps: ["Write the question.", "Add the picture and describe it.", "Click the picture to add a spot, and write its label."],
    rules: ["A picture, with a description.", `${LIMITS.minLabels} to ${LIMITS.maxLabels} labels, each up to ${LIMITS.label} characters.`, "Every label different.", "No two spots on top of each other."],
    example: "Label the parts of a flower: Petal, Stem, Root.",
    scoring: PARTIAL("A player earns points for each label on the right spot."),
  },
  DROP_PIN: {
    does: "Players drop a pin anywhere on a picture. Every pin shows afterwards.",
    steps: ["Write the question.", "Add the picture and describe it."],
    rules: ["A picture, with a description for people who can't see it."],
    example: "Where would you build a town on this map?",
    scoring: NONE("There is no right place."),
  },
  BRAINSTORM: {
    does: "Players send ideas, then vote for others' ideas. The top ideas show.",
    steps: ["Write the question.", "Set how long the ideas round and the votes round last."],
    rules: ["The ideas round lasts 30 seconds to 4 minutes.", "The votes round lasts 15 seconds to 2 minutes.", `Each player sends up to ${LIMITS.maxIdeas} ideas of ${LIMITS.idea} characters, then has ${LIMITS.maxVotes} votes.`],
    example: "How could we reduce waste at school?",
    scoring: NONE("Nothing is scored."),
  },
};
