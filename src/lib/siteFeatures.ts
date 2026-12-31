/**
 * What the public site says the product does, in one place.
 *
 * The home and features pages used to carry their own hand-typed counts ("six ways to play",
 * "sixteen ways to ask") and they drifted from the code: the server had eight game modes and
 * nineteen question types. Everything the pages count now comes from here, and here it is derived
 * from the code that decides it (QTYPES in questionTypes.ts, GameMode in libs/scoring), so a new
 * mode or type cannot leave the site saying the old number. siteFeatures.test.ts holds that line.
 *
 * Pure data: no JSX, no imports from components, so the test reaches it with a relative path.
 */
import { consentCategory } from "./consentGames";
import { SERVED } from "./i18n";
import { QTYPES, type QType } from "./questionTypes";

/* ---------- live game modes ---------- */

/** A way to host a live game that needs no consent. {@code mode} is the server's own GameMode name (libs/scoring/GameMode.java). */
export interface LiveMode {
  mode: "CLASSIC" | "TEAM" | "ACCURACY" | "LECTURE" | "UNPLUGGED" | "TILE_BOARD" | "HOW_SURE" | "OWN_PACE" | "BUILD" | "RELAY" | "EXPLORE";
  name: string;
  /** What it trains, as a teacher would say it. */
  trains: string;
  /** How long, how many, or what it needs. */
  meta: string;
  text: string;
  /** Drawn as the stand-out card. */
  hot?: boolean;
}

export const LIVE_MODES: LiveMode[] = [
  {
    mode: "CLASSIC", name: "Classic", trains: "Recall under time", meta: "10–20 min",
    text: "Speed points and answer streaks. A faster right answer earns more, and the leaderboard moves after every question.",
  },
  {
    mode: "TEAM", name: "Team", trains: "Talking it through", meta: "2–6 teams",
    text: "Players are put in teams as they join, or two to a device. A team's score is the average of its members', so nobody can carry it alone.",
  },
  {
    mode: "RELAY", name: "Team relay", trains: "Listening to each other", meta: "One device each",
    text: "Each member of a team sees only some of a question's options, so the team has to talk before anyone presses. The first answer pressed is the team's, and every member scores it.",
  },
  {
    mode: "ACCURACY", name: "Accuracy", trains: "Careful thinking", meta: "Untimed",
    text: "No speed points. A fully right answer earns the same however long it took, and a partly right one earns its share. The question closes when everyone has answered.",
  },
  {
    mode: "LECTURE", name: "Lecture", trains: "Checking understanding", meta: "No scores",
    text: "Questions between slides, with no leaderboard and no podium. Answers are still judged and still reach the report.",
  },
  {
    mode: "UNPLUGGED", name: "Unplugged", trains: "Whole-class discussion", meta: "No phones",
    text: "No player devices at all. The class talks it over and the teacher taps the class's answer on the classroom screen.",
  },
  {
    mode: "TILE_BOARD", name: "Tile Board", trains: "Teamwork, taking turns", meta: "No phones",
    text: "Teams take turns to choose a numbered tile, and the question behind it opens on the classroom screen. Each turn is worth more than the last, and a miss can be stolen.",
  },
  {
    mode: "HOW_SURE", name: "How sure are we?", trains: "Judging how sure you are", meta: "Grades 6–12",
    text: "Teams talk, vote and say how sure they are: Maybe, Yes or Totally. A sure and right team climbs furthest, and a sure and wrong team slips back.",
  },
  {
    mode: "OWN_PACE", name: "Own-pace round", trains: "Practice at your own speed", meta: "2 to 10 minutes",
    text: "Everyone goes through the quiz at their own speed against one class clock. A question missed or passed comes back after a few others, for half the points.",
  },
  {
    mode: "BUILD", name: "Build Together", trains: "Contributing", meta: "One class goal",
    text: "Each right answer adds blocks to the team's building on a shared skyline. The whole class chases one goal line: Easy, Normal or Hard.",
    hot: true,
  },
  {
    mode: "EXPLORE", name: "Explore", trains: "Working as a class", meta: "2D world",
    text: "Players walk an avatar around a tile map. Walking into a locked door fires a question for the whole class, and a correct class answer opens it. First to the exit ends the game.",
  },
];

/** The live games that also need the school's switch and each student's yes. */
export const CONSENT_GAME_COUNT = (["COMBAT", "TAKE", "DEDUCTION"] as const)
  .reduce((n, c) => n + consentCategory(c).games.length, 0);

/** Every way to host a live game: say {@link CONSENT_GAME_COUNT} beside it wherever only LIVE_MODES are drawn. */
export const GAME_MODE_COUNT = LIVE_MODES.length + CONSENT_GAME_COUNT;

/* ---------- question types ---------- */

/** Every server question type, with the words the site uses for it. */
const TYPE_NAMES: Record<QType, string> = {
  QUIZ: "Quiz",
  TRUE_FALSE: "True or false",
  MULTI_SELECT: "Multi-select",
  POLL: "Poll",
  TYPE_ANSWER: "Type the answer",
  FILL_BLANKS: "Fill the blanks",
  DRAG_WORDS: "Drag the words",
  HOT_TEXT: "Hot text",
  SKILL_GAME: "3D skill game",
  SLIDER: "Slider",
  PUZZLE: "Put in order",
  CATEGORISE: "Categorise",
  SCALE: "Scale",
  WORD_CLOUD: "Word cloud",
  OPEN_ENDED: "Open-ended",
  PIN_ANSWER: "Pin on a picture",
  LABEL_DIAGRAM: "Label a diagram",
  DROP_PIN: "Drop a pin on a map",
  BRAINSTORM: "Brainstorm",
  SLIDE: "Slide with video",
};

/** The names the site shows, one per server type, in QTYPES order. Never hand-typed: see the test. */
export const QUESTION_TYPE_NAMES: string[] = QTYPES.map((t) => TYPE_NAMES[t]);

/**
 * Things a student does in an assignment that are not server question types: the site used to list these
 * among the question types, which overstated the count and misnamed them (lib/assignments.ts).
 */
export const ACTIVITY_NAMES = ["Match the pairs", "Flashcards"];

/* ---------- the eight groups ---------- */

/** The lucide icon each group is drawn with; the page maps the name to the component. */
export type GroupIcon =
  | "live" | "practise" | "ask" | "make" | "paper" | "reports" | "included" | "school";

export interface FeatureGroup {
  id: string;
  icon: GroupIcon;
  title: string;
  /** One sentence a head teacher can read on its own. */
  line: string;
  /** What is in it. Each one is a real feature, not a promise. */
  items: string[];
}

/**
 * Everything the product does, grouped the way a head teacher reads rather than the way the code is laid out.
 * Every item below was read from the code; nothing aspirational goes in this list.
 */
export const FEATURE_GROUPS: FeatureGroup[] = [
  {
    id: "live", icon: "live", title: "Run the lesson live",
    line: "A PIN on the board and the whole class answering, in whichever shape the lesson needs.",
    items: [
      GAME_MODE_COUNT + " ways to host; " + CONSENT_GAME_COUNT + " need your school's switch and each student's yes",
      "Confidence bets of 150, 300 or 500 points",
      "Four power-ups: cross out, star, safety net, more time",
      "Class pulse: who has missed the last few in a row",
      "A shared whiteboard on any question",
      "Hide names on the class screen",
      "Quiet mode: sound, animation and chrome off at once",
      "Late join, and rejoin after a refresh with your score",
    ],
  },
  {
    id: "practise", icon: "practise", title: "Set work and let them practise",
    line: "The same quiz as homework, as a timed test, or as practice a student chooses themselves.",
    items: [
      "Assignments from a link: guest or signed in, carried on from any device",
      "Practice tests with a time limit of 5 to 180 minutes",
      "Rotating question sets, so each attempt gets a different few",
      "A version per student: questions left out, or fewer choices",
      "A review shelf that brings a question back after 1, 3, 7, 14 and 30 days",
      "A learn path that starts at the weakest standard",
      "Goals, levels, day streaks, a class league and a monthly challenge",
      "Arcade between questions: Oasis, Pearl dive or Caravan",
    ],
  },
  {
    id: "ask", icon: "ask", title: QUESTION_TYPE_NAMES.length + " ways to ask",
    line: "Every one scored on the server, so no phone ever holds the right answer before a question closes.",
    items: [
      "Multiple choice, multi-select, true or false, type the answer",
      "Fill the blanks, drag the words, hot text, put in order, categorise",
      "Slider, scale, poll, word cloud, open-ended, brainstorm",
      "Pin on a picture, label a diagram, drop a pin on a map",
      "Reading passages, and multi-part questions that share one stem",
      "Maths that renders properly, and graphing on a drawn grid",
      "Students answer with sound, video or a photo",
      "Pictures that uncover in five steps as the timer runs",
    ],
  },
  {
    id: "make", icon: "make", title: "Make the questions",
    line: "Write them, import them, draft them with AI, or start from a ready quiz for your grade.",
    items: [
      "An editor with version history on every quiz",
      "AI Studio drafts from a topic, your notes, Wikipedia, a PDF or photos",
      "A second AI answers each draft without the key and has to agree",
      "You approve every question before a student sees it",
      "Import a spreadsheet, from a template you download",
      "Rewrite a quiz in another language or at another reading level",
      "A ready library of quizzes across the courses you teach",
      "Students write questions for you to approve",
    ],
  },
  {
    id: "paper", icon: "paper", title: "Works off the screen too",
    line: "Not every class has a device for every child, and not every lesson should.",
    items: [
      "Printable worksheets with the answer key",
      "Paper answer cards a student holds up, read by your camera",
      "The card reads correctly whichever way round it is held",
      "Unplugged mode: the class talks, nobody needs a phone",
      "Answer mark sheets for marking by hand",
    ],
  },
  {
    id: "reports", icon: "reports", title: "See what they learned",
    line: "One row per student and one tally per question, in the same shape for a live game and homework.",
    items: [
      "Right at the first try, and right in the end",
      "Combine several assignments into one table",
      "Compare one quiz across all your classes",
      "A report per student, per class, per standard and for the school",
      "Mastery by standard and week-by-week trends",
      "Who needs help, from their last five sessions",
      "A seating plan built from the roster",
      "Download as CSV or Excel",
    ],
  },
  {
    id: "included", icon: "included", title: "Every learner included",
    line: "The adjustments a child needs follow them into every game, without the class seeing them.",
    items: [
      "Larger text, wider spacing and a plain legible font, chosen per device",
      "Questions and answers read aloud",
      "Quiet adjustments per student: extra time, fewer choices, no timer",
      ...(SERVED.length > 1 ? [SERVED.map((l) => l.name).join(", ") + ", right-to-left included"] : []),
      "Every answer has a shape, so colour is never the only cue",
      "An on-screen calculator and graph paper",
      "Visible focus everywhere, and motion that respects the device setting",
      "Four grade looks from Kindergarten to Grade 12",
    ],
  },
  {
    id: "school", icon: "school", title: "Fits the school you already run",
    line: "Your sign-in, your rosters, your gradebook and your colours. No new passwords anywhere.",
    items: [
      "Sign-in through your own school portal: we store no passwords",
      "Rosters and classes synced, or imported with OneRoster",
      "SCIM provisioning from your identity provider",
      "LTI 1.3 for your LMS",
      "Results queued back to your gradebook, and retried until they land",
      "Your logo, icon, colours, background and terms text",
      "Share an assignment to Google Classroom or Teams",
      "Roles, workspaces, archive and restore, and a report for the head",
    ],
  },
];

/* ---------- the strip under the hero ---------- */

export interface Stat {
  n: string;
  t: string;
}

/** The at-a-glance numbers. The two that are counts come from the lists above, so they stay true. */
export const STATS: Stat[] = [
  { n: "K–12", t: "Every grade, each with its own look, sound and pace" },
  { n: String(GAME_MODE_COUNT), t: "Ways to host a live game, " + CONSENT_GAME_COUNT + " of them behind a school switch" },
  { n: String(QUESTION_TYPE_NAMES.length), t: "Question types, every one scored on the server" },
  ...(SERVED.length > 1 ? [{ n: String(SERVED.length), t: "Languages, including right-to-left Arabic" }] : []),
  { n: "1 min", t: "From signing up to a PIN on the board" },
];
