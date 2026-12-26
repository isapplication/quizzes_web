import { scored, type QType } from "./questionTypes";

/** Where the host's "Stop on the reason" choice is kept on this device. */
export const STOP_ON_REASON_KEY = "quiz.stopOnReason";

/**
 * Whether the classroom screen stops on the reason before the results: the question has a right answer and a reason, and
 * fewer than half of those who answered got it right (or nobody answered).
 */
export function stopsOnReason(closed: { qtype?: string; explanation: string | null; answered: number; correctCount?: number }): boolean {
  return !!closed.explanation?.trim() && closed.correctCount !== undefined && scored((closed.qtype ?? "QUIZ") as QType)
    && closed.correctCount * 2 < Math.max(1, closed.answered);
}
