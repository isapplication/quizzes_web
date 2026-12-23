import { english, type Say } from "./say";

/**
 * Arcade, the solo game played in assignments (arcade-plan.md, A1–A16), first theme Oasis: right answers earn water,
 * and build breaks every few answers let a student spend it on their own oasis. The server decides everything (A8);
 * this file only names what it sends and puts it into words. Water never changes a score or a grade (A9).
 */

export type Game = "NONE" | "OASIS" | "PEARL_DIVE" | "CARAVAN";

/**
 * Part run P26: the words of each game. The engine and its rules are the same; Pearl Dive calls the resource pearls (the
 * API still names it water) and the world a pearl boat; Caravan calls it supplies and the world a caravan.
 */
export const GAME_WORDS: Record<Exclude<Game, "NONE">, { title: string; world: string; resource: string; grows: string }> = {
  OASIS: { title: "Oasis", world: "oasis", resource: "water", grows: "grow an oasis" },
  PEARL_DIVE: { title: "Pearl dive", world: "pearl boat", resource: "pearls", grows: "dive for pearls and fit out a pearl boat" },
  CARAVAN: { title: "Caravan", world: "caravan", resource: "supplies", grows: "cross the desert and fit out a caravan" },
};

/** The words of a game; Oasis for anything else, as before P26. */
export function wordsOf(game: Game | null | undefined) {
  return game === "PEARL_DIVE" ? GAME_WORDS.PEARL_DIVE : game === "CARAVAN" ? GAME_WORDS.CARAVAN : GAME_WORDS.OASIS;
}

/** The games a teacher can choose, in order. */
export const ARCADE_GAMES = ["OASIS", "PEARL_DIVE", "CARAVAN"] as const;

/** Part run P44: the games the school has not switched off (`me.school.arcadeGames`), in {@link ARCADE_GAMES} order. */
export function allowedGames(schoolArcadeGames: string[]): (typeof ARCADE_GAMES)[number][] {
  return ARCADE_GAMES.filter((g) => schoolArcadeGames.includes(g));
}

/** One thing to build, as its card shows it. {@code need}: how much more water it takes, 0 when affordable. */
export interface ArcadeItem {
  code: string;
  name: string;
  cost: number;
  bonus: number;
  built: boolean;
  need: number;
}

/**
 * An attempt's world. {@code grade}: the look it is drawn in (0 to 12); {@code auto}: Kindergarten to Grade 2, where the
 * oasis grows by itself with each right answer; {@code bonus}: more water per right answer for what is built;
 * {@code breakOpen} with {@code breakSeconds} left; {@code breakEvery}: answers between build breaks.
 */
export interface ArcadeWorld {
  game: Game;
  grade: number;
  auto: boolean;
  water: number;
  bonus: number;
  items: ArcadeItem[];
  built: number;
  total: number;
  breakOpen: boolean;
  breakSeconds: number;
  breakEvery: number;
}

/** What one answer did: the water now, what it earned, whether a build break opens, and on K–2 what it planted. */
export interface ArcadeTurn {
  water: number;
  earned: number;
  breakNow: boolean;
  planted: string | null;
}

/** How often a teacher can open a build break (A6). */
export const BREAK_CHOICES = [3, 5, 10] as const;

/** The one-line card under the Oasis choice in the assign box. */
export function gameCardText(breakEvery: number, game: Game = "OASIS"): string {
  return "Students " + wordsOf(game).grows + " with right answers; build breaks every " + breakEvery + " questions.";
}

/** A build card's line: "Palm tree · 20 water · +1 per right answer". */
export function itemCardText(i: Pick<ArcadeItem, "name" | "cost" | "bonus">, game: Game = "OASIS", say: Say = english): string {
  return say("{name} · {cost} · +{bonus} per right answer", { name: say.known(i.name), cost: waterLabel(i.cost, game, say), bonus: i.bonus });
}

/** What a card says it can do now: built, build it, or how much more water it needs (never shown by colour alone). */
export function itemStatus(i: ArcadeItem, game: Game = "OASIS", say: Say = english): { can: boolean; text: string } {
  if (i.built) return { can: false, text: say("Built") };
  if (i.need > 0) return { can: false, text: say(forGame(NEED, game), { n: i.need }) };
  return { can: true, text: say("Build") };
}

/** The phrase for this game; an assignment without one reads as the oasis. */
const forGame = <A, B, C>(t: { OASIS: A; PEARL_DIVE: B; CARAVAN: C }, game: Game | null | undefined): A | B | C =>
  t[!game || game === "NONE" ? "OASIS" : game];
const NEED = { OASIS: "Need {n} more water", PEARL_DIVE: "Need {n} more pearls", CARAVAN: "Need {n} more supplies" } as const;
const HAVE = { OASIS: "{n} water", PEARL_DIVE: "{n} pearls", CARAVAN: "{n} supplies" } as const;
const GREW = { OASIS: "Your oasis grew {n} of {total}", PEARL_DIVE: "Your pearl boat grew {n} of {total}", CARAVAN: "Your caravan grew {n} of {total}" } as const;
const STANDS = { OASIS: "Your oasis: {n} of {total} built", PEARL_DIVE: "Your pearl boat: {n} of {total} built", CARAVAN: "Your caravan: {n} of {total} built" } as const;
const PLANTED = { OASIS: "A {item} grew in your oasis!", PEARL_DIVE: "A {item} came up for your pearl boat!", CARAVAN: "A {item} joined your caravan!" } as const;

/** What a picture of the world is: "Your oasis: 6 of 8 built. Palm tree, Pool". */
export function worldLabel(w: Pick<ArcadeWorld, "built" | "total" | "items"> & { game?: Game }, say: Say = english): string {
  return say(forGame(STANDS, w.game), { n: w.built, total: w.total })
    + (w.built > 0 ? ". " + w.items.filter((i) => i.built).map((i) => say.known(i.name)).join(", ") : "");
}

/** "A palm tree grew in your oasis!": what a K–2 answer planted. */
export function plantedText(planted: string, game: Game | null | undefined, say: Say = english): string {
  return say(forGame(PLANTED, game), { item: say.tag ? say.known(planted) : planted.toLowerCase() });
}

/** "You built 6 of 8" (or "Your oasis grew 6 of 8" on K–2, where it grows by itself). */
export function builtText(w: Pick<ArcadeWorld, "built" | "total" | "auto"> & { game?: Game }, say: Say = english): string {
  return say(w.auto ? forGame(GREW, w.game) : "You built {n} of {total}", { n: w.built, total: w.total });
}

/** The teacher's report line: "Oasis: 6 of 8 built". */
export function reportText(built: number | null | undefined, total = 8, game: Game = "OASIS"): string {
  return wordsOf(game).title + ": " + (built ?? 0) + " of " + total + " built";
}

/** The water counter's words for screen readers. */
export function waterLabel(water: number, game: Game = "OASIS", say: Say = english): string {
  return say(forGame(HAVE, game), { n: water });
}

/** The countdown's words: "18 seconds left to build" (one second, singular). */
export function breakTimeText(seconds: number, say: Say = english): string {
  return say(seconds === 1 ? "{n} second left to build" : "{n} seconds left to build", { n: seconds });
}

/** The item a K–2 answer planted, by the name the server sent. */
export function plantedItem(w: ArcadeWorld | null | undefined, planted: string | null | undefined): ArcadeItem | null {
  if (!w || !planted) return null;
  return w.items.find((i) => i.name === planted) ?? null;
}

/** A break is shown while the server says it is open and its time has not run out on this device. */
export function showBreak(w: ArcadeWorld | null | undefined): boolean {
  return !!w && !w.auto && w.breakOpen && w.breakSeconds > 0;
}
