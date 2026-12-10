/** Gap 41: the class world. The Quiz API works out the stage; these only decide what is drawn and said. */
export interface Scene {
  code: string; name: string; level: number; stage: string; perStudent: number; progress: number;
  nextName: string | null; nextAt: number; students: number; answers: number;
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

export function worldLine(s: Scene): string {
  const next = s.nextName ? " " + Math.max(0, Math.round((s.nextAt - s.perStudent) * 10) / 10) + " more questions for each student reaches " + s.nextName + "." : " It is fully grown.";
  return s.name + ": " + s.stage + "." + next;
}
