/*
 * Cube Lines and Tower played alone, in an assignment (solo-3d-games-design.md): right answers earn pieces, and the student
 * places them, at any time, to reach a goal. The API decides every piece, line and floor (libs/scoring/SoloPuzzle.java); this
 * file reads what it sends as a phone in the live game reads it, so that both are drawn and played by the same components.
 */
import { gameTitle, type PuzzleGame } from "./arcade";
import { type CubePhone, parseBoard } from "./cubeLines";
import { num, obj } from "./mapTeams";
import type { Say } from "./say";
import { parseTowers, type TowerPhone } from "./towerTeams";

/** SoloPuzzle.FEWEST_QUESTIONS: with fewer right answers no goal could be reached. */
export const FEWEST_PUZZLE_QUESTIONS = 4;

/** The puzzle as the API sends it with the attempt. */
export interface PuzzleView {
  game: PuzzleGame;
  /** The look it is drawn in, 0 to 12. */
  grade: number;
  /** Lines, or how high the tower is to be; 0: no goal. */
  goal: number;
  done: number;
  /** To place now, and how far the next one is, from 0 to 99. */
  pieces: number;
  percent: number;
  earned: number;
  /** Placed so far. Sent back with the next move, so that a page that is behind places nothing. */
  placed: number;
  hints: boolean;
  flatOnly: boolean;
  last: { move: { place: number; kind: number }; floor: number; lines: number; finishedFloor: boolean; matching: boolean; reachedGoal: boolean } | null;
  board: Record<string, unknown>;
}

/** What one answer brought. */
export interface PuzzleTurn {
  gained: number;
  closer: boolean;
}

/** What came of the last piece this page placed: it stands (the view's own {@code last}), or why it does not. */
export type PieceNote = { ok: true; last: NonNullable<PuzzleView["last"]> } | { ok: false; message: string };

/** The board has one team, the student: {@code name} is what a screen reader calls what is theirs. */
const alone = (board: Record<string, unknown>, name: string): Record<string, unknown> => ({ ...board, teams: Array.isArray(board.teams)
  ? board.teams.map((team) => ({ ...obj(team), name })) : [] });

/** The puzzle as Cube Lines' panel reads it; null when it is not one, or cannot be read. */
export function cubeAlone(p: PuzzleView, turn: PuzzleTurn | null, note: PieceNote | null, say: Say): CubePhone | null {
  const board = p.game === "CUBE" ? parseBoard(alone(p.board, say("yours"))) : null;
  if (!board) return null;
  const landed = note?.ok ? (note.last.floor - 1) * board.size ** 2 + note.last.move.place : 0;
  return {
    flatOnly: p.flatOnly, alone: true, board, team: 1, beads: p.pieces, percent: num(p.percent), gained: turn && { beads: turn.gained, closer: turn.closer },
    note: !note ? null : note.ok ? { ok: true, peg: note.last.move.place, layer: note.last.floor, lines: note.last.lines, message: null }
      : { ok: false, peg: 0, layer: 0, lines: 0, message: note.message },
    fresh: landed ? [landed] : [],
  };
}

/** The puzzle as Tower teams' panel reads it; null when it is not one, or cannot be read. */
export function towerAlone(p: PuzzleView, turn: PuzzleTurn | null, note: PieceNote | null, say: Say): TowerPhone | null {
  const board = p.game === "TOWER" ? parseTowers(alone(p.board, say("Your tower"))) : null;
  if (!board) return null;
  return {
    flatOnly: p.flatOnly, alone: true, hints: p.hints, board, team: 1, blocks: p.pieces, percent: num(p.percent), gained: turn && { blocks: turn.gained, closer: turn.closer },
    note: !note ? null : note.ok
      ? { ok: true, floor: note.last.floor, place: note.last.move.place, finishedFloor: note.last.finishedFloor, matching: note.last.matching, message: null }
      : { ok: false, floor: 0, place: 0, finishedFloor: false, matching: false, message: note.message },
  };
}

// ---------------------------------------------------------------- words

/** "2 of 3 lines", "4 of 4 high"; past the goal, or with none, only what there is. */
function doneText(game: PuzzleGame, done: number, goal: number, say: Say): string {
  if (done <= goal && goal > 0) return game === "CUBE" ? (goal === 1 ? say("{n} of 1 line", { n: done }) : say("{n} of {goal} lines", { n: done, goal })) : say("{n} of {goal} high", { n: done, goal });
  return game === "TOWER" ? say("{n} high", { n: done }) : done === 1 ? say("1 line") : say("{n} lines", { n: done });
}

/** The goal and how far it is, for the bar beside a question. */
export function goalText(p: Pick<PuzzleView, "game" | "goal" | "done">, say: Say): string {
  const done = doneText(p.game, p.done, p.goal, say);
  return p.goal === 0 ? done : p.done >= p.goal ? say("Goal reached: {done}", { done }) : say("Goal: {done}", { done });
}

/** Said once, with the piece that did it. */
export function reachedText(p: PuzzleView, note: PieceNote | null, say: Say): string {
  if (!note?.ok || !note.last.reachedGoal) return "";
  return p.game === "CUBE" ? say("You reached your goal! Keep dropping beads if you like: more lines count too.") : say("You reached your goal! Keep building if you like: your tower can still grow.");
}

/** The game's cell in the teacher's results. */
export function puzzleResultText(game: PuzzleGame, done: number, goal: number, say: Say): string {
  const text = doneText(game, done, goal, say);
  return done > goal && goal > 0 ? say("{done} (goal {goal})", { done: text, goal }) : text;
}

/** The one-line card under the choice in the assign box. */
export function puzzleCardText(game: PuzzleGame, say: Say): string {
  const earns = game === "CUBE" ? say("Every right answer earns a bead. Students drop beads into a cube of their own and make lines of 4.")
    : say("Every right answer earns a block. Students build a tower of their own, and a floor that matches across its fold line counts double.");
  return earns + " " + say("{game} needs at least {n} questions with a right answer, and is best for grades 3 to 12.", { game: say.known(gameTitle(game)), n: FEWEST_PUZZLE_QUESTIONS });
}
