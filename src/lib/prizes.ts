/**
 * Prize packs and the prize wheel, as the Quiz API tells them to the student's own device (quiz-docs,
 * consent-gated-games-items-6-8-plan.md items 6 and 7). The server grants, limits and draws; nothing here decides a prize.
 * A pack and a spin are the same prize shown two ways.
 */
import type { Key } from "./i18n";

export type Rarity = "COMMON" | "UNCOMMON" | "RARE";
export interface Odds { rarity: Rarity; percent: number }
/** {@code key}: what the avatar wears ("CODE:colour"). */
export interface Prize { key: string; code: string; colour: number; rarity: Rarity }
export interface WaitingPrize { id: string; gameId: string; quizTitle: string; wheel: boolean; earnedAt: string }
export interface Prizes {
  odds: Odds[]; waiting: WaitingPrize[]; openedToday: number; dailyLimit: number; owned: Prize[]; total: number; complete: boolean;
}
export interface OpenedPrize { prize: Prize; odds: Odds[]; now: Prizes }

/** Name and sign of each rarity: the sign is on the wheel and in the list, so colour is never the only cue. */
export const RARITY: Record<Rarity, { label: Key; sign: string }> = {
  COMMON: { label: "prizeCommon", sign: "●" },
  UNCOMMON: { label: "prizeUncommon", sign: "◆" },
  RARE: { label: "prizeRare", sign: "★" },
};

export interface Segment { rarity: Rarity; from: number; to: number }

/** The wheel's slices in degrees, clockwise from the top: each exactly as big as its chance, and none for no chance. */
export function segments(odds: Odds[]): Segment[] {
  let at = 0;
  return odds.filter((o) => o.percent > 0).map((o) => {
    const from = at;
    at += o.percent * 3.6;
    return { rarity: o.rarity, from, to: at };
  });
}

const TURNS = 4;

/**
 * How far to turn the wheel so the pointer at the top rests on this rarity. Always the middle of its slice, never close to
 * another one: a wheel that nearly stops on something better would be a trick.
 */
export function stopAngle(odds: Odds[], rarity: Rarity): number {
  const s = segments(odds).find((x) => x.rarity === rarity);
  return s ? TURNS * 360 - (s.from + s.to) / 2 : 0;
}

/** Whether today's openings are used up; the rest wait, and never expire. */
export function doneForToday(p: Prizes): boolean {
  return p.openedToday >= p.dailyLimit;
}
