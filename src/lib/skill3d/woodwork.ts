import { type ColorRepresentation, CylinderGeometry, Group, type Mesh, TorusGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { made, type Spot } from "./common";
import { worn } from "./worn";

/* Boards, posts and rope that the stands, signs and frames of the games are built from. */

export const WOODS = [0xc08a58, 0xad7a4b, 0xcb9560];

export interface PlankOptions {
  /** Moves the grain, so that no two boards look the same. */
  seed?: number;
  colour?: ColorRepresentation;
  /** The axis that the grain follows. */
  along?: "x" | "y";
}

/** One board. Turn and move the group it comes in. */
export function plank([wide, high, deep]: Spot, at: Spot = [0, 0, 0], { seed = 0, colour = WOODS[seed % WOODS.length], along = "x" }: PlankOptions = {}): Group {
  // The grain is worked out from the place on the board, so each board is cut from another part of the same tree.
  const cut = [seed * 2.7, seed * 1.9] as const;
  const shape = new RoundedBoxGeometry(wide, high, deep, 2, Math.min(0.03, deep * 0.2)).translate(cut[0], cut[1], 0);
  const board = new Group();
  board.add(made(shape, worn("wood", colour, along), [-cut[0], -cut[1], 0]));
  board.position.set(...at);
  return board;
}

/** A round post whose foot is at {@code at}. */
export function post(high: number, at: Spot = [0, 0, 0], { thick = 0.15, colour = 0x9a6b40 }: { thick?: number; colour?: ColorRepresentation } = {}): Mesh {
  return made(new CylinderGeometry(thick * 0.85, thick, high, 18).translate(0, high / 2, 0), worn("wood", colour, "y"), at);
}

/** Rope wound round a post. */
export function lashing(at: Spot, thick = 0.17, turns = 4): Group {
  const rope = new Group();
  const hemp = worn("card", 0xb59a68);
  const loop = new TorusGeometry(thick, 0.028, 8, 22).rotateX(Math.PI / 2 + 0.12);
  for (let turn = 0; turn < turns; turn++) rope.add(made(loop, hemp, [0, turn * 0.055, 0]));
  rope.position.set(...at);
  return rope;
}
