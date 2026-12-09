/**
 * Class questions (gap run row 9): the lists the game server sends, read safely. Players see the questions the teacher
 * approved (no names), with their own votes and questions marked, and their own waiting ones; the host sees the
 * waiting questions (no names: the host screen is the one the class sees) and the shown ones with their votes.
 */

export const QA_MAX = 140;
export const QA_MIN = 3;

export interface ShownQuestion {
  id: string;
  text: string;
  votes: number;
  answered: boolean;
  voted: boolean;
  mine: boolean;
}

export interface PlayerQa {
  open: boolean;
  questions: ShownQuestion[];
  waiting: { id: string; text: string }[];
  /** How many more questions this player may send in this game. */
  left: number;
}

export interface HostQa {
  open: boolean;
  waiting: { id: string; text: string }[];
  shown: ShownQuestion[];
}

const list = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === "object") : [];

function shown(x: Record<string, unknown>): ShownQuestion {
  return { id: String(x.id ?? ""), text: String(x.text ?? ""), votes: Number(x.votes ?? 0) || 0,
    answered: x.answered === true, voted: x.voted === true, mine: x.mine === true };
}

function plain(x: Record<string, unknown>) {
  return { id: String(x.id ?? ""), text: String(x.text ?? "") };
}

export function playerQaOf(m: Record<string, unknown>): PlayerQa {
  return { open: m.open === true, questions: list(m.questions).map(shown), waiting: list(m.waiting).map(plain),
    left: typeof m.left === "number" ? m.left : 0 };
}

export function hostQaOf(m: Record<string, unknown>): HostQa {
  return { open: m.open === true, waiting: list(m.waiting).map(plain), shown: list(m.shown).map(shown) };
}

/** Whether a player's Questions button shows: while the teacher takes questions, or once there is something to see. */
export function qaVisible(qa: PlayerQa | null): boolean {
  return !!qa && (qa.open || qa.questions.length > 0 || qa.waiting.length > 0);
}

/** "1 vote", "3 votes". */
export function votesText(n: number): string {
  return n === 1 ? "1 vote" : n + " votes";
}
