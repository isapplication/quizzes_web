/** G1a: power-up helpers for solo / assignment play (separate from live-game powerUps.ts). */
import { api } from "@/lib/api";
import type { PowerUpState } from "@/lib/assignments";

export interface PowerUpResult {
  name: string;
  /** Shown choice indexes to dim (fifty_fifty only; empty for other types). */
  dim: number[];
  state: PowerUpState;
}

export interface PowerUpMeta {
  label: string;
  shortLabel: string;
  desc: string;
}

export const POWER_UP_META: Record<string, PowerUpMeta> = {
  fifty_fifty: { label: "50 / 50", shortLabel: "½½", desc: "Remove 2 wrong choices" },
  double_points: { label: "2× Points", shortLabel: "×2", desc: "Double your points if correct" },
  streak_bonus: { label: "Streak Save", shortLabel: "🛡", desc: "Wrong answer still earns game reward" },
  time_freeze: { label: "+20 s", shortLabel: "⏱", desc: "Add 20 seconds to the timer" },
};

export const TIME_FREEZE_SECONDS = 20;

export async function activatePowerUp(
  code: string,
  attemptKey: string,
  name: string
): Promise<PowerUpResult> {
  return api<PowerUpResult>(`/api/v1/assignments/play/${code}/power-up`, {
    method: "POST",
    body: { attemptKey, name },
  });
}
