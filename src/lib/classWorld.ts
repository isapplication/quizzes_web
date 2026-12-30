/** Gap 41: the class world. The Quiz API works out the stage; these only decide what is drawn and said. */
import type { Town } from "./classTown";
import { english, type Say } from "./say";

export interface Scene {
  code: string; name: string; level: number; stage: string; perStudent: number; progress: number;
  nextName: string | null; nextAt: number; students: number; answers: number;
  /** Part run P7: how the world is drawn, chosen by a teacher of the class (ISLAND when an older API sends nothing). */
  look?: string;
  /** IStopia is on at this school's server, and the class's town when its look is the Island. Both missing from an older API. */
  townsOn?: boolean; town?: Town | null;
}

/** Part run P7: the designs a class world can be drawn in, all of our own. */
export type WorldLook = "ISLAND" | "REEF" | "NIGHT_SKY";

export const WORLD_LOOKS: { value: WorldLook; label: string }[] = [
  { value: "ISLAND", label: "Island: sprouts, a garden and a forest" },
  { value: "REEF", label: "Reef: seaweed, coral and fish" },
  { value: "NIGHT_SKY", label: "Night sky: stars, planets and a moon" },
];

/** The look to draw: the scene's own when it is one we know, else the island. */
export function lookOf(s: Pick<Scene, "look">): WorldLook {
  return WORLD_LOOKS.some((l) => l.value === s.look) ? (s.look as WorldLook) : "ISLAND";
}

export const MAX_LEVEL = 7;

/** Which things are drawn at a level: each stage adds to the one before it. */
export function parts(level: number): { sprouts: number; flowers: number; trees: number; pond: boolean; birds: boolean } {
  const l = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  return {
    sprouts: l >= 2 ? Math.min(6, 2 * (l - 1)) : 0,
    flowers: l >= 3 ? Math.min(8, 2 * (l - 2)) : 0,
    trees: l >= 4 ? Math.min(6, l - 3) : 0,
    pond: l >= 5,
    birds: l >= 6,
  };
}

export function worldLine(s: Scene, say: Say = english): string {
  const stage = say.known(s.stage);
  if (!s.nextName) return say("{name}: {stage}. It is fully grown.", { name: s.name, stage });
  return say("{name}: {stage}. {n} more questions for each student reaches {next}.", {
    name: s.name, stage, n: Math.max(0, Math.round((s.nextAt - s.perStudent) * 10) / 10), next: say.known(s.nextName),
  });
}
