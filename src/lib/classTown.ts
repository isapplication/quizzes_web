/** IStopia, the class town: the names and words of its buildings. The Quiz API counts the answers; nothing here is a score. */
import { english, type Phrase, type Say } from "./say";

/** {@code perStudent}: the most questions the class has reached in this subject, for each student; it sets the stage and never
 *  goes back. {@code now}: the count its next stage is measured from, which is lower after students join. */
export interface TownBuilding { area: string; perStudent: number; now: number; stage: number }
/** {@code stageFrom}: the questions for each student at which a building reaches each stage. */
export interface Town {
  grade: number | null; stageFrom: number[]; buildings: TownBuilding[];
  /** What the class has voted into its square, the first vote first. */
  placed: TownExtra[];
  vote: TownVote | null;
  /** Whether a finished building gives every student something to wear (lib/classExtras.ts). */
  extras?: boolean;
  settings: TownSettings;
}

/** The teacher's switches: the class sees its town, votes, sees its place among other towns, and the town follows the calendar. */
export interface TownSettings { shown: boolean; votes: boolean; place: boolean; seasons: boolean }

/** The class's open vote. A student gets their own choice, a teacher the totals, one for each choice; the other is null. */
export interface TownVote { round: number; choices: TownExtra[]; mine: TownExtra | null; votes: number[] | null }

/** The things a class can vote into its square, five votes of three. */
export const EXTRA_NAMES = {
  FOUNTAIN: "Fountain", BANDSTAND: "Bandstand", STORY_TREE: "Story tree",
  FLOWER_BEDS: "Flower beds", PICNIC_TABLE: "Picnic table", BIRD_HOUSE: "Bird house",
  SLIDE: "Playground slide", SWINGS: "Swings", SANDPIT: "Sandpit",
  ICE_CREAM_CART: "Ice cream cart", LEMONADE_STAND: "Lemonade stand", BOOK_SWAP_BOX: "Book swap box",
  STATUE: "Star statue", SUNDIAL: "Sundial", BIG_KITE: "Big kite",
} as const satisfies Record<string, Phrase>;
export type TownExtra = keyof typeof EXTRA_NAMES;

export const STAGE_NAMES = ["Empty plot", "Foundations", "First rooms", "Built", "Shining"] as const satisfies readonly Phrase[];
export const BUILT = 3;
export const SHINING = 4;

/** Each subject area's building, and its plot on the map. The square is at column 1, row 1. */
export const PLOTS = [
  { area: "Science", name: "Observatory", drawing: "observatory", column: 0, row: 0 },
  { area: "Math", name: "Clock tower", drawing: "clockTower", column: 1, row: 0 },
  { area: "ELA", name: "Town library", drawing: "library", column: 2, row: 0 },
  { area: "Computer Science & AI", name: "Signal lab", drawing: "signalLab", column: 3, row: 0 },
  { area: "Arts", name: "Theatre", drawing: "theatre", column: 0, row: 1 },
  { area: "Other", name: "Town hall", drawing: "townHall", column: 2, row: 1 },
  { area: "Business & Finance", name: "Market", drawing: "market", column: 3, row: 1 },
  { area: "Social Studies", name: "Lighthouse", drawing: "lighthouse", column: 0, row: 2 },
  { area: "Health & PE", name: "Sports ground", drawing: "sportsGround", column: 1, row: 2 },
  { area: "World Languages", name: "Welcome houses", drawing: "welcomeHouses", column: 2, row: 2 },
  { area: "Career & Technical", name: "Workshop", drawing: "workshop", column: 3, row: 2 },
] as const satisfies readonly { area: Phrase; name: Phrase; drawing: string; column: number; row: number }[];
export type DrawingName = (typeof PLOTS)[number]["drawing"];

/** How a class's town is shown: a street with few words, the map, or the map as a calm summary of the year's work. */
export type TownStyle = "little" | "middle" | "senior";
export function townStyle(grade: number | null): TownStyle {
  if (grade === null) return "middle";
  if (grade <= 2) return "little";
  return grade <= 8 ? "middle" : "senior";
}

export function stageAt(perStudent: number, stageFrom: number[]): number {
  return Math.max(0, stageFrom.filter((from) => perStudent >= from).length - 1);
}

/** How far a building is towards its next stage, 0 to 1; 1 once it is shining. */
export function progressOf(b: TownBuilding, stageFrom: number[]): number {
  if (b.stage >= SHINING) return 1;
  return Math.max(0, (b.now - stageFrom[b.stage]) / (stageFrom[b.stage + 1] - stageFrom[b.stage]));
}

/** The building closest to growing, for the page to open on: it is what the class can do something about. */
export function nextToGrow(town: Town): TownBuilding {
  const closeness = (b: TownBuilding) => (b.stage >= SHINING ? -1 : progressOf(b, town.stageFrom));
  return town.buildings.reduce((closest, b) => (closeness(b) > closeness(closest) ? b : closest));
}

/** The town as it would be after a game of {@code questions} in one subject. For the teacher's pretend game; nothing is saved. */
export function pretendPlayed(town: Town, area: string, questions: number): Town {
  return { ...town, buildings: town.buildings.map((b) => {
    if (b.area !== area) return b;
    const now = b.now + questions;
    const perStudent = Math.max(b.perStudent, now);
    return { ...b, perStudent, now, stage: Math.max(b.stage, stageAt(perStudent, town.stageFrom)) };
  }) };
}

export const builtCount = (town: Town) => town.buildings.filter((b) => b.stage >= BUILT).length;

export function townLine(town: Town, say: Say = english): string {
  const built = builtCount(town);
  if (townStyle(town.grade) === "little") return say(littleTownLine(town, built));
  return say("{n} of {m} buildings are built.", { n: built, m: town.buildings.length });
}

/** For children who do not read numbers yet. */
function littleTownLine(town: Town, built: number): Phrase {
  if (built === town.buildings.length) return "Our whole town is built!";
  return town.buildings.some((b) => b.stage > 0) ? "Our town is growing!" : "Let's build our town!";
}

/** What makes a building grow next. */
export function growLine(b: TownBuilding, town: Town, say: Say = english): string {
  if (b.stage >= SHINING) return say("Finished and shining! It can't grow any more.");
  if (townStyle(town.grade) === "little") return say("Play {subject} to give it more colour.", { subject: say(b.area as Phrase) });
  const left = Math.max(1, Math.ceil(town.stageFrom[b.stage + 1] - b.now));
  return say(left === 1 ? "{n} more question for each student and it reaches “{stage}”." : "{n} more questions for each student and it reaches “{stage}”.",
    { n: left, stage: say(STAGE_NAMES[b.stage + 1]) });
}

const INTRO: Record<TownStyle, Phrase> = {
  little: "Play together. Watch our town grow!",
  middle: "One building for each subject. What your class plays is what gets built.",
  senior: "What this class has worked on, by subject.",
};
export const introOf = (town: Town): Phrase => INTRO[townStyle(town.grade)];

/** The youngest and the oldest classes have no vote. The API decides; this is for the words on the page. */
export const hasVotes = (town: Town) => town.grade === null || (town.grade >= 3 && town.grade <= 8);

export function howItWorks(town: Town): Phrase[] {
  if (townStyle(town.grade) === "little") return ["We play a game.", "A building gets more colour.", "The town never gets smaller.",
    ...(town.extras ? ["When a building is built, we all get something to wear."] as const : [])];
  return [
    "Each subject has its own building. Live games and homework both make it grow.",
    "Every answer counts, right or wrong. The total is shared out by class size, so a small class grows as fast as a big one.",
    "The town belongs to the whole class. No student is named or ranked, and it never shrinks.",
    ...(hasVotes(town) ? ["When 1, 3, 5, 7 and 9 buildings are built, the class votes for something new in the town square."] as const : []),
    ...(town.extras ? ["When a building is built, every student in the class gets something for their avatar to wear, and keeps it for good.",
      "A student who joins later gets it after the class's next game or homework."] as const : []),
  ];
}

export type Season = "spring" | "summer" | "autumn" | "winter";
/** The town's season: the calendar's, or always summer when the teacher has switched seasons off. */
export const townSeason = (town: Town, today: Date): Season => (town.settings.seasons ? seasonOf(today) : "summer");

/** The months of the northern half of the world. */
export function seasonOf(date: Date): Season {
  return (["winter", "spring", "summer", "autumn"] as const)[Math.floor(((date.getMonth() + 1) % 12) / 3)];
}
