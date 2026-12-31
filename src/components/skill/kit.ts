import type { ReactNode } from "react";
import type { Say } from "@/lib/say";
import type { OpenScene, SkillCheck, SkillTry } from "@/lib/skill3d/types";

/** What a game's own buttons get. */
export interface ControlsProps<Level, Work> {
  level: Level;
  work: Work;
  /** The learner changed the work. The page draws it, and asks the server when the game wants that. */
  change(work: Work): void;
  /** Nothing can be changed: the server is asked, the picture plays, or the round is over. Buttons keep their focus. */
  isLocked: boolean;
  say: Say;
}

/** What a game's flat picture gets. It stands while the 3D picture loads, and is the whole game on a device without 3D. */
export interface PictureProps<Level, Work, Feedback> {
  level: Level;
  work: Work;
  tries: SkillTry<Work, Feedback>[];
  isSolved: boolean;
  say: Say;
}

/**
 * One skill game on the page: its first work, its words, its buttons and its two pictures. SkillRound does what all games
 * share. A kit never knows whether something is right; the server says so.
 */
export interface SkillKit<Level, Work, Feedback> {
  /** With import(), so that three.js is fetched only when a game is played in 3D. */
  openScene(): Promise<OpenScene<Level, Work, Feedback>>;
  /** The work of a new round, or the one a page that is opened again carries on with. */
  begin(level: Level, tries: SkillTry<Work, Feedback>[]): Work;
  /** Why this change can't be made, or null. */
  refuses?(after: Work, before: Work, level: Level, say: Say): string | null;
  /** What must be asked at once because of this change, or null: a poured cup, a weight taken off. */
  asksAtOnce?(after: Work, before: Work): Record<string, unknown> | null;
  /** The words on the button that asks the server; null when every change asks by itself. */
  checkLabel(say: Say): string | null;
  /** What is still missing before it can be checked, or null. */
  missing?(work: Work, level: Level, say: Say): string | null;
  /** What the check button sends. */
  toSend(work: Work): Record<string, unknown>;
  /** The learner's work after the server's answer; the same when it stays as it is. */
  after?(work: Work, check: SkillCheck<Feedback>): Work;
  /** The work in words, after a change; null for games whose buttons show it already. */
  now?(work: Work, level: Level, say: Say): string | null;
  /** What the server's answer means, with its hint. */
  told(check: SkillCheck<Feedback>, work: Work, level: Level, say: Say): string;
  Controls(props: ControlsProps<Level, Work>): ReactNode;
  Picture(props: PictureProps<Level, Work, Feedback>): ReactNode;
  /** What the level asks for, when the 3D picture does not show it. The flat picture has it already. */
  Task?(props: PictureProps<Level, Work, Feedback>): ReactNode;
}

/** Several sentences as one message; missing ones are left out. */
export const sentences = (...parts: (string | null | undefined | false)[]): string => parts.filter(Boolean).join(" ");
