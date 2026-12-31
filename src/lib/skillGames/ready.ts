import { api } from "@/lib/api";
import type { Level } from "@/components/skill/OwnLevel";
import type { SkillGameName } from "./round";

/** The server's list for teachers: every game with its ready levels, secrets included. */
export interface GameChoice {
  game: SkillGameName;
  subject: string;
  gradeMin: number;
  gradeMax: number;
  freeMistakes: number;
  levels: { difficulty: string; text: string; seconds: number; level: Level }[];
}

/** problem: why the level can't be played, else null; shown: the level as a student gets it. */
export interface LevelView {
  problem: string | null;
  shown: Level | null;
  solution: Record<string, unknown> | null;
}

export const loadSkillGames = (): Promise<GameChoice[]> => api<{ games: GameChoice[] }>("/api/v1/skill-games").then((r) => r.games);

/** The database gives a saved level back with its keys in another order, so the order never counts. */
export const isSameLevel = (one: Level | null | undefined, other: Level | null | undefined): boolean => inKeyOrder(one) === inKeyOrder(other);

const inKeyOrder = (level: Level | null | undefined) =>
  JSON.stringify(level, (_, part: unknown) =>
    part && typeof part === "object" && !Array.isArray(part)
      ? Object.fromEntries(Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)))
      : part);
