/** School houses: the API puts students in them and ranks them; this only shapes what people read and what an admin types. */
import { ordinal, seasonName } from "./league";
import { english, type Say } from "./say";

/** The fixed colours of a house (theme/houses.css); each is light enough for black words on it. */
export const HOUSE_COLORS = {
  RED: "Red", BLUE: "Blue", GREEN: "Green", YELLOW: "Yellow", PURPLE: "Purple", ORANGE: "Orange", TEAL: "Teal", PINK: "Pink",
} as const;
/** The shape beside a house's name, so that its colour is never the only sign. */
export const HOUSE_SIGNS = {
  STAR: "Star", MOON: "Moon", SUN: "Sun", LEAF: "Leaf", FLAME: "Flame", SHIELD: "Shield", DIAMOND: "Diamond", TRIANGLE: "Triangle",
  CIRCLE: "Circle", SQUARE: "Square", HEART: "Heart", BOLT: "Lightning bolt",
} as const;
export type HouseColor = keyof typeof HOUSE_COLORS;
export type HouseSign = keyof typeof HOUSE_SIGNS;

export const FEWEST_HOUSES = 2;
export const MOST_HOUSES = 8;
export const LONGEST_HOUSE_NAME = 30;

/** {@code id}: null for a house the admin has just added. */
export interface House { id: number | null; name: string; color: HouseColor; sign: HouseSign }

/** {@code rank} and {@code score} (questions per student) are null for a house with too few students to take part. */
export interface HouseRow { houseId: number; rank: number | null; students: number; score: number | null }
/** {@code month} as YYYY-MM; null for the whole year. */
export interface HousePeriod { month: string | null; rows: HouseRow[] }
export interface HouseStandings {
  on: boolean;
  yearStart: string | null;
  minStudents: number;
  mostAnswersAMonth: number;
  houses: House[];
  /** The id of the reader's own house; null for a student without one, and for staff. */
  mine: number | null;
  /** Null until the first house year starts. */
  year: HousePeriod | null;
  /** This month first. */
  months: HousePeriod[];
}

/** What a school admin sets up. */
export interface HouseSetUp {
  on: boolean;
  yearStart: string | null;
  houses: House[];
  studentsByHouse: Record<string, number>;
  studentsWithoutHouse: number;
  batches: { code: string; name: string; grade: number | null }[];
}

export const HOUSE_RULE = "A house's score is the questions its students answer in games and assignments, divided by the number of students in the house. At most {most} questions a month count for each student, so neither a big house nor a few very busy students can win alone.";

/** Has any house answered anything in this period? Before that, everyone shares first place with 0. */
export const hasPoints = (period: HousePeriod) => period.rows.some((row) => (row.score ?? 0) > 0);

export const periodName = (period: HousePeriod, say: Say = english) => (period.month ? seasonName(period.month, say) : say("This school year"));

/** One line about a student's own house in a period. */
export function myHouseLine(standings: HouseStandings, period: HousePeriod, say: Say = english): string {
  const row = period.rows.find((r) => r.houseId === standings.mine);
  if (!row) return "";
  if (row.rank === null) return say("Your house needs {n} students to take part.", { n: standings.minStudents });
  if (!hasPoints(period)) return say("No house has points yet. Your next answers can be the first.");
  const ranked = period.rows.filter((r) => r.rank !== null).length;
  return say("Your house is {place} of {total}, with {score} questions per student.",
    { place: say.tag ? row.rank : ordinal(row.rank), total: ranked, score: row.score ?? 0 });
}

/** A day as an admin chose it ("2026-08-15"), in words. */
export const dayName = (day: string, say: Say = english) =>
  new Date(day + "T00:00:00Z").toLocaleDateString(say.tag, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

const firstFree = <T extends string>(all: Record<T, string>, taken: T[]) => (Object.keys(all) as T[]).find((one) => !taken.includes(one))!;

/** The list with one more house, in a colour and a shape no other house has. */
export function withNewHouse(houses: House[]): House[] {
  return [...houses, { id: null, name: "", color: firstFree(HOUSE_COLORS, houses.map((h) => h.color)), sign: firstFree(HOUSE_SIGNS, houses.map((h) => h.sign)) }];
}

/** Gives one house a colour or a shape; a house that already had it takes this one's old one, so no two are ever the same. */
export function withLook(houses: House[], index: number, look: { color: HouseColor } | { sign: HouseSign }): House[] {
  const before = houses[index];
  return houses.map((house, i) => {
    if (i === index) return { ...house, ...look };
    if ("color" in look && house.color === look.color) return { ...house, color: before.color };
    if ("sign" in look && house.sign === look.sign) return { ...house, sign: before.sign };
    return house;
  });
}
