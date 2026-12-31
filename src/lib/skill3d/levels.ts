/* What each skill game's level, work and feedback look like, as the server sends and reads them. No three.js in here. */

// ---- Shape code

/** In the server's order: a level with four shapes uses the first four. */
export const CODE_SHAPES = ["triangle", "circle", "square", "star", "diamond", "cross"] as const;

export interface ShapeCodeLevel {
  /** Tiles in the secret row: 3 or 4. */
  places: number;
  /** Different shapes to choose from: 4 to 6. */
  shapes: number;
}

export interface ShapeCodeWork {
  /** Names from CODE_SHAPES, from left to right. */
  row: string[];
}

export interface ShapeCodeFeedback {
  /** Tiles that are right and in the right place: gold balls. */
  right: number;
  /** Tiles that are in the code but somewhere else: white rings. */
  misplaced: number;
  hint?: { kind: string; shape?: string; count?: number };
}

// ---- Fraction pour

export interface FractionPourLevel {
  /** The line on the jar, such as "3/4". */
  target: string;
  /** Sizes of cup on the table, such as "1/2"; each may be poured more than once. */
  cups: string[];
  /** The most cups that may be poured. */
  most: number;
}

export interface FractionPourWork {
  /** Cups in the jar, the first one poured first. */
  cups: string[];
}

export interface FractionPourFeedback {
  /** "more": below the line with cups left, so nothing is wrong yet. */
  result: "exact" | "more" | "over" | "under";
  cupsLeft?: number;
  hint?: { kind: "same-pieces"; count: number } | null;
}

// ---- Line hunter

export interface LineHunterLevel {
  /** Three points [across, up], each from -5 to 5. */
  gems: [number, number][];
}

export interface LineHunterWork {
  /** Up for each step across, in halves from -4 to 4. */
  slope: number;
  /** Where the line crosses the middle rope, whole numbers from -5 to 5. */
  start: number;
}

export interface LineHunterFeedback {
  /** For each gem, whether the line goes through it. */
  hits: boolean[];
  hint?: { kind: "slope" | "start"; raise: boolean } | { kind: "slope-between" | "start-between"; from: number; to: number } | null;
}

// ---- Atom builder

export type AtomPart = "protons" | "neutrons" | "electrons";

export interface AtomBuilderLevel {
  protons: number;
  /** Protons and neutrons together. */
  mass: number;
  charge: number;
}

export type AtomBuilderWork = Record<AtomPart, number>;

export interface AtomBuilderFeedback {
  /** The first kind that is not right, or null when all are. */
  wrong: AtomPart | null;
  hint?: { kind: "rule" } | { kind: "way"; more: boolean } | null;
}

// ---- Logic lamp

export type Gate = "AND" | "OR" | "XOR" | "NAND";

export interface LogicLampLevel {
  /** 2 switches and one gate, or 3 switches and two: A and B go into the first, its wire and C into the second. */
  inputs: number;
  /** What the lamp must do for each setting of the switches, counted up as in 000, 001, 010 with A first. */
  wants: boolean[];
}

export interface LogicLampWork {
  /** null: not chosen yet. */
  gates: (Gate | null)[];
  /** The levers as the learner has them now. Not sent. */
  switches: boolean[];
}

export interface LogicLampFeedback {
  /** For each setting, in the order of wants, whether the learner's lamp is right. */
  cases: boolean[];
  hint?: { kind: "case"; at: number; lit: boolean; gate?: Gate | null } | null;
}

// ---- Time order

export interface TimeOrderLevel {
  /** Mixed up. icon: book telephone wheel paper poppy ship flag seal quill dna apple moon plane bird globe, or something else. */
  events: { name: string; icon?: string | null }[];
}

export interface TimeOrderWork {
  /** Places in the level's list, the oldest event first. */
  order: number[];
  /** The board being moved, as a place in order. Not sent. */
  chosen: number;
}

export interface TimeOrderFeedback {
  /** Boards that are in their place. */
  right: number;
  /** From the second mistake: for each place from the top, whether its board belongs there. */
  inPlace?: boolean[] | null;
  hint?: { kind: "older"; older: string; newer: string } | null;
  /** When solved: the dates, the oldest first. */
  dates?: string[];
}

// ---- Word builder

export interface WordBuilderLevel {
  meaning: string;
  /** Beginnings, roots, endings. */
  parts: string[][];
  /** What each part means. */
  means: Record<string, string>;
}

export interface WordBuilderWork {
  /** One for each drum; null: not chosen yet. */
  parts: (string | null)[];
}

export interface WordBuilderFeedback {
  word: string;
  hint?: { kind: "right"; count: number } | { kind: "drum"; at: number } | null;
}

// ---- Colour lab

export type Light = "red" | "green" | "blue";
export const LIGHTS: readonly Light[] = ["red", "green", "blue"];

export interface ColourLabLevel {
  name: string;
  /** Red, green and blue, each from 0 to 10. */
  mix: number[];
}

export interface ColourLabWork {
  mix: number[];
  /** The amounts are written on a sign, for eyes that can't tell the colours apart. */
  numbers: boolean;
}

export interface ColourLabFeedback {
  hint?: { kind: "look"; light: Light } | { kind: "way"; light: Light; more: boolean } | { kind: "between"; light: Light; more: boolean; from: number; to: number } | null;
  /** When solved: the exact mix. */
  mix?: number[];
}

// ---- Balance the scale

export interface Pan {
  sacks: number;
  ones: number;
}

export interface BalanceScaleLevel {
  left: Pan;
  right: Pan;
}

export interface BalanceScaleWork {
  /** What stands on the pans now. Only what the learner sees: the weight that is sent is the guess. */
  left: Pan;
  right: Pan;
  /** 1: the right side is down, -1: the left side is down, 0: level. The server says it, as the weight of a sack is secret. */
  tips: number;
  /** The learner's number for one sack; 0: not set yet. */
  guess: number;
}

export interface BalanceScaleFeedback {
  /** A wrong guess, with what each side would weigh. */
  guess?: number;
  left?: number;
  right?: number;
  hint?: { kind: "same-from-both" } | { kind: "between"; from: number; to: number } | null;
  /** When solved: the weight of a sack and of each side. */
  sack?: number;
  side?: number;
}

// ---- Count the cubes

export interface CountCubesLevel {
  /** Rows from the back to the front, each from left to right: how many cubes stand on each place. At most 4 by 4 by 4. */
  heights: number[][];
}

export interface CountCubesWork {
  count: number;
  /** Quarter turns round the stack; may be any whole number. Not sent. */
  turns: number;
  /** Seen from above. Not sent. */
  above: boolean;
}

export interface CountCubesFeedback {
  count: number;
  more?: boolean;
  hint?: { kind: "above" } | { kind: "lowest"; count: number } | null;
  /** When solved: how many cubes are in each layer, from below. */
  layers?: number[];
}

// ---- Cube path

/** F forward, L and R turn, J jump one step up or down, 2 to 4: every card after it that many times. */
export type PathCard = "F" | "L" | "R" | "J" | "2" | "3" | "4";

export interface CubePathLevel {
  /** Rows from the back to the front, at most 6 by 6: how high each block is, 0 to 4, or "." for no block. The rover starts on the first block of the first row and looks to the right. */
  map: string[];
  /** [across, down] in the map. */
  stars: [number, number][];
  flag: [number, number];
  /** The most cards. */
  most: number;
  cards: PathCard[];
}

export interface CubePathWork {
  cards: PathCard[];
}

export interface CubePathFeedback {
  /** The place in the list of the card that stopped the rover, or missing when it did not stop. */
  stoppedAt?: number | null;
  obstacle?: "edge" | "height" | "jump" | null;
  /** Stars picked up. */
  collected: number;
  atFlag?: boolean;
  hint?: { kind: "read-aloud" } | { kind: "first-card"; card: PathCard } | null;
}

// ---- Angle launch

export interface AngleLaunchLevel {
  /** The mat, in metres from the cannon and above it. */
  x: number;
  y: number;
  /** Metres a second; missing when the learner chooses it. */
  power?: number | null;
  rock?: { x: number; height: number } | null;
}

export interface AngleLaunchWork {
  /** 5 to 85 degrees. */
  angle: number;
  /** 10 to 30; the level's own when that is given. */
  power: number;
}

export interface AngleLaunchFeedback {
  end: "mat" | "island" | "cliff" | "rock" | "sea";
  /** On the mat's height: metres beyond the mat, below 0 when short. */
  metresPast?: number | null;
  hint?: { kind: "change-speed" | "close" | "steeper" | "flatter" } | { kind: "between"; from: number; to: number } | null;
}
