/*
 * What a skill game's page and its 3D scene say to each other. The page asks the server and shows the words and buttons;
 * the scene only draws. No three.js in here, so any page may import it.
 */

/** The event on the scene's box when its first picture stands; until then the page shows its flat one. */
export const FIRST_PICTURE = "skill3d-first-picture";

export type Sky = "sunset" | "day" | "night" | "rain";

/** What the server decided about one check. */
export interface SkillCheck<Feedback = Record<string, unknown>> {
  solved: boolean;
  free: boolean;
  mistakes: number;
  feedback: Feedback;
}

/** One earlier check of the round, so that a reloaded page can draw it again. */
export interface SkillTry<Work, Feedback> {
  work: Work;
  feedback: Feedback;
}

export interface SceneOptions<Level, Work, Feedback> {
  box: HTMLElement;
  level: Level;
  tries: SkillTry<Work, Feedback>[];
  isSolved: boolean;
  /** The device asks for reduced motion. */
  calm: boolean;
  /** A lighter picture for weak phones: no water mirror, pixel ratio 1, small shadows, few particles, no children/animals. */
  light: boolean;
  sky: Sky;
  /** The learner changed the work by touching the picture. */
  onChange(work: Work): void;
}

export interface SkillScene<Work, Feedback> {
  /** Draws the learner's work so far. Called at every change; must be cheap and safe to repeat with the same work. */
  show(work: Work): void;
  /** Plays what the server decided about this work. Resolves when the learner may go on (at most about 6 s). */
  play(check: SkillCheck<Feedback>, work: Work): Promise<void>;
  setSky(sky: Sky): void;
  setSound(isOn: boolean): void;
  /** Frees everything: animation loop, observers, listeners, geometries, materials, textures, renderer, audio. */
  dispose(): void;
}

export type OpenScene<Level, Work, Feedback> = (options: SceneOptions<Level, Work, Feedback>) => SkillScene<Work, Feedback>;
