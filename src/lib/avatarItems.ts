/**
 * Gap 37: the items a student's avatar can wear, drawn as extra pieces over a character (same 64 by 64 box, same theme
 * colour slots). They are earned by learning and never bought; the Quiz API decides which are earned and refuses the rest.
 * The keys here must match the API's list (`AvatarItems`).
 */
import { english, type Say } from "./say";
import type { Piece } from "./characters";
import type { ClassExtra } from "./classExtras";
import type { Prize } from "./prizes";

export interface ItemView { key: string; name: string; how: string; unlocked: boolean }
export interface Avatar { character: number; item: string | null; items: ItemView[]; photo?: string | null;
  /** The prize pack items owned, wearable like the earned ones; absent for a student with none to see. */
  prizes?: Prize[];
  /** What the student's classes have earned or can still earn in IStopia; absent when there is nothing to list. */
  extras?: ClassExtra[] }

const path = (d: string, fill?: Piece["fill"], outline = true): Piece =>
  ({ tag: "path", attrs: { d }, fill, stroke: outline ? "ink" : undefined });
const line = (d: string): Piece => ({ tag: "path", attrs: { d, strokeLinecap: "round" }, stroke: "ink", width: 2 });

export const ITEM_ART: Record<string, Piece[]> = {
  SPROUT: [line("M32 6 L32 0"), path("M32 4 q-9 -5 -11 3 q7 4 11 -3 Z", "a2"), path("M32 4 q9 -5 11 3 q-7 4 -11 -3 Z", "a2")],
  STAR_BADGE: [path("M50 45 L52.4 50 L58 50.7 L53.9 54.5 L55 60 L50 57.3 L45 60 L46.1 54.5 L42 50.7 L47.6 50 Z", "a5")],
  SCHOLAR_CAP: [path("M14 12 L32 3 L50 12 L32 21 Z", "ink"), line("M50 12 L52 24"), path("M51 24 l2 0 l-1 4 Z", "a5", false)],
  GOAL_FLAG: [line("M54 63 L54 42"), path("M54 42 L63 46 L54 50 Z", "a1")],
  ROCKET_PACK: [path("M4 36 q-4 14 2 24 q6 -10 2 -24 Z", "a5"), path("M60 36 q4 14 -2 24 q-6 -10 -2 -24 Z", "a5")],
  LEAF_CROWN: [path("M14 14 q3 -10 12 -6 q-2 9 -12 6 Z", "a2"), path("M26 9 q6 -9 12 0 q-6 7 -12 0 Z", "a2"),
    path("M50 14 q-3 -10 -12 -6 q2 9 12 6 Z", "a2")],
};

/** The pieces to draw for an item key; nothing for none or an unknown key. */
export function itemPieces(key: string | null | undefined): Piece[] {
  return key && Object.hasOwn(ITEM_ART, key) ? ITEM_ART[key] : [];
}

export function lockedText(i: ItemView, say: Say = english): string {
  const name = say.known(i.name);
  return i.unlocked ? say("{name}: earned.", { name }) : say("{name}: {how}", { name, how: say.known(i.how) });
}
