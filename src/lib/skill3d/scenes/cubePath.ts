import {
  BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, MathUtils, type Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Shape, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { makeBeach, SEA_LEVEL } from "../beach";
import { ease, made, madeMany, type Spot, type Uniform } from "../common";
import { followDrag } from "../drag";
import type { CubePathFeedback, CubePathLevel, CubePathWork, PathCard } from "../levels";
import { makeStage, type View } from "../stage";
import type { OpenScene } from "../types";
import { makeFlag } from "../wind";
import { worn } from "../worn";

/*
 * Cube path: a list of cards drives a small rover over stone blocks, past the stars, to the flag. The scene moves the rover
 * by the same rules as the server, so it stops at the card that the server names; whether the round is solved only the server says.
 */

// ---------------------------------------------------------------- the rules of moving

/** How high the block at this place is, or null when there is none. The rows of a map may be of different lengths. */
export function heightAt({ map }: CubePathLevel, across: number, down: number): number | null {
  const mark = map[down]?.[across] ?? ".";
  return mark === "." ? null : Number(mark);
}

const isRepeat = (card: PathCard): boolean => Number(card) > 0;

/** The places in the list in the order they run: the first number card does every card after it so many times, a later number card does nothing. */
export function orderOfRunning(cards: readonly PathCard[]): number[] {
  const places = cards.map((_, place) => place);
  const repeat = cards.findIndex(isRepeat);
  if (repeat < 0) return places;
  const again = places.slice(repeat + 1).filter((place) => !isRepeat(cards[place]));
  return [...places.slice(0, repeat), ...Array.from({ length: Number(cards[repeat]) }, () => again).flat()];
}

export interface RoverPlace {
  across: number;
  down: number;
  /** Quarter turns to the right since the start; it began by looking to the right. */
  turns: number;
}

export interface RoverStep {
  /** The place of its card in the list. */
  card: number;
  /** "stop": the rover tries to go on and can't. It is always the last step. */
  kind: "turn" | "drive" | "jump" | "stop";
  from: RoverPlace;
  /** For "stop" the place it can't reach. */
  to: RoverPlace;
}

const START: RoverPlace = { across: 0, down: 0, turns: 0 };
/** One step ahead after 0, 1, 2 and 3 quarter turns to the right. */
const AHEAD = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/** Every step that the cards ask for, up to the one that can't be done. */
export function roverSteps(level: CubePathLevel, cards: readonly PathCard[]): RoverStep[] {
  const steps: RoverStep[] = [];
  let from = START;
  for (const card of orderOfRunning(cards)) {
    const name = cards[card];
    if (name === "L" || name === "R") {
      const to = { ...from, turns: from.turns + (name === "R" ? 1 : -1) };
      steps.push({ card, kind: "turn", from, to });
      from = to;
      continue;
    }
    const [across, down] = AHEAD[MathUtils.euclideanModulo(from.turns, 4)];
    const to = { ...from, across: from.across + across, down: from.down + down };
    const here = heightAt(level, from.across, from.down);
    const next = heightAt(level, to.across, to.down);
    const climb = here === null || next === null ? null : Math.abs(next - here);
    const canGo = climb === (name === "J" ? 1 : 0);
    if (!canGo) return [...steps, { card, kind: "stop", from, to }];
    steps.push({ card, kind: name === "J" ? "jump" : "drive", from, to });
    from = to;
  }
  return steps;
}

// ---------------------------------------------------------------- where everything is on the board, in metres

const TILE = 1.62;
const STEP_UP = 0.62;
const LOWEST = 0.55;
/** The stones go down into the sand this far. */
const BURIED = 0.5;
const SLAB = 0.12;

const topOf = (high: number): number => LOWEST + high * STEP_UP;
const sizeOf = ({ map }: CubePathLevel) => ({ columns: Math.max(...map.map((row) => row.length)), rows: map.length });
const highestOf = ({ map }: CubePathLevel): number => Math.max(...[...map.join("")].map((mark) => Number(mark) || 0));

/** The sand has room for four blocks side by side; a larger map is made smaller. */
export function boardScale(level: CubePathLevel): number {
  const { columns, rows } = sizeOf(level);
  return Math.min(1, 4 / Math.max(columns, rows));
}

function blockTop(level: CubePathLevel, across: number, down: number, high: number): Vector3 {
  const { columns, rows } = sizeOf(level);
  return new Vector3((across - (columns - 1) / 2) * TILE, topOf(high), (down - (rows - 1) / 2) * TILE);
}

const CRAB = { left: -3.3, right: -1.2, z: 2 };
/** The crab walks in front of the blocks on the left, and not through them. */
export function crabRow(level: CubePathLevel): number {
  const scale = boardScale(level);
  const fronts = level.map.flatMap((row, down) => [...row].flatMap((_, across) => {
    const high = heightAt(level, across, down);
    if (high === null) return [];
    const { x, z } = blockTop(level, across, down, high);
    const isInTheWay = (x - TILE / 2) * scale < CRAB.right + 0.3;
    return isInTheWay ? [(z + TILE / 2) * scale] : [];
  }));
  return Math.max(CRAB.z, ...fronts.map((front) => front + 0.45));
}

// ---------------------------------------------------------------- blocks, stars and flag

const SANDSTONE = [0xc9ae82, 0xbd9f74, 0xd3bb91];
const SLABS = [0xe2d2ae, 0xd8c49d];
/** A star floats this high over its block. */
const STAR_UP = 0.72;

/** Blocks of three sandstones with a paler slab on top. Equal stones are drawn in one go: a full map has two hundred. */
function makeBlocks(level: CubePathLevel): Group {
  const stones = new Map<string, { high: number; isNarrow: boolean; colour: number; spots: Spot[] }>();
  const slabs: Spot[][] = SLABS.map(() => []);
  const coursesOf = (high: number) => {
    const tall = topOf(high) + BURIED;
    const count = Math.max(1, Math.round(tall / STEP_UP));
    return { count, thick: (tall - SLAB) / count };
  };
  level.map.forEach((row, down) => [...row].forEach((_, across) => {
    const high = heightAt(level, across, down);
    if (high === null) return;
    const { x, y, z } = blockTop(level, across, down, high);
    const { count, thick } = coursesOf(high);
    for (let course = 0; course < count; course++) {
      const isNarrow = course % 2 === 1;
      const colour = (across + down * 2 + course) % SANDSTONE.length;
      const key = [high, isNarrow, colour].join();
      const equal = stones.get(key) ?? { high, isNarrow, colour, spots: [] };
      equal.spots.push([x, -BURIED + thick * (course + 0.5), z]);
      stones.set(key, equal);
    }
    slabs[(across + down) % SLABS.length].push([x, y - 0.065, z]);
  }));

  const blocks = new Group();
  const sandstone = SANDSTONE.map((colour) => worn("card", colour));
  for (const { high, isNarrow, colour, spots } of stones.values()) {
    const wide = TILE - (isNarrow ? 0.135 : 0.1);
    blocks.add(madeMany(new RoundedBoxGeometry(wide, coursesOf(high).thick - 0.02, wide, 3, 0.05), sandstone[colour], spots));
  }
  const slab = new RoundedBoxGeometry(TILE - 0.05, 0.13, TILE - 0.05, 3, 0.035);
  slabs.forEach((spots, i) => { if (spots.length) blocks.add(madeMany(slab, worn("card", SLABS[i]), spots)); });
  return blocks;
}

/** A star over each of its blocks, in the order of the level. */
function makeStars(level: CubePathLevel): Mesh[] {
  const outline = new Shape(Array.from({ length: 10 }, (_, i) => {
    const turn = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const out = i % 2 ? 0.15 : 0.34;
    return new Vector2(Math.cos(turn) * out, Math.sin(turn) * out);
  }));
  const shape = new ExtrudeGeometry(outline, { depth: 0.07, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 3 }).translate(0, 0, -0.035);
  const gold = new MeshStandardMaterial({ color: 0xf0b429, metalness: 0.75, roughness: 0.28, emissive: 0xc07a00, emissiveIntensity: 0.35 });
  return level.stars.map(([across, down]) => {
    const { x, y, z } = blockTop(level, across, down, heightAt(level, across, down) ?? 0);
    return made(shape, gold, [x, y + STAR_UP, z]);
  });
}

function makeGoal(level: CubePathLevel, time: Uniform<number>): Group {
  const [across, down] = level.flag;
  const { x, y, z } = blockTop(level, across, down, heightAt(level, across, down) ?? 0);
  const flag = makeFlag({ x: x + 0.48, y, z: z - 0.48, high: 3.1, time, colour: 0x1f8a4c });
  flag.scale.setScalar(0.55);
  const goal = new Group();
  goal.add(flag, made(new TorusGeometry(0.52, 0.035, 10, 48).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: 0x1f8a4c, roughness: 0.5 }), [x, y + 0.02, z]));
  return goal;
}

// ---------------------------------------------------------------- the rover

const WHEEL_RADIUS = 0.19;

/** Headlights and a dark windscreen show which way it looks: along x. */
function makeRover() {
  const red = new MeshPhysicalMaterial({ color: 0xc9301c, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.25 });
  const cream = new MeshStandardMaterial({ color: 0xf2e6cc, roughness: 0.55 });
  const steel = new MeshStandardMaterial({ color: 0x8d9499, metalness: 0.85, roughness: 0.35 });
  const rubber = new MeshStandardMaterial({ color: 0x1d1f21, roughness: 0.92 });
  const windscreen = new MeshStandardMaterial({ color: 0x18313f, roughness: 0.08, metalness: 0.3 });
  const lampGlass = new MeshStandardMaterial({ color: 0xfff4cf, emissive: 0xffd98a, emissiveIntensity: 1.6, roughness: 0.2 });

  const body = new Group();
  const bumper = new RoundedBoxGeometry(0.07, 0.09, 0.6, 3, 0.025);
  body.add(
    made(new RoundedBoxGeometry(0.86, 0.24, 0.58, 5, 0.09), red, [0, 0.34, 0]),
    made(new RoundedBoxGeometry(0.46, 0.27, 0.48, 5, 0.1), cream, [-0.1, 0.56, 0]),
    made(new RoundedBoxGeometry(0.03, 0.15, 0.36, 3, 0.012), windscreen, [0.128, 0.57, 0]),
    made(bumper, steel, [0.445, 0.27, 0]),
    made(bumper, steel, [-0.445, 0.27, 0]),
    made(new CylinderGeometry(0.01, 0.012, 0.34, 8), steel, [-0.24, 0.86, 0.14]),
    made(new SphereGeometry(0.036, 16, 12), red, [-0.24, 1.04, 0.14]),
  );
  const lampRing = new CylinderGeometry(0.085, 0.085, 0.07, 24).rotateZ(Math.PI / 2);
  const lampFront = new SphereGeometry(0.072, 20, 14).scale(0.5, 1, 1);
  for (const z of [-0.18, 0.18]) body.add(made(lampRing, steel, [0.425, 0.385, z]), made(lampFront, lampGlass, [0.46, 0.385, z]));
  const rack = new BoxGeometry(0.02, 0.02, 0.44);
  for (const x of [-0.2, 0]) body.add(made(rack, steel, [x, 0.705, 0]));

  const tyre = new TorusGeometry(0.105, 0.058, 12, 28);
  const hub = new CylinderGeometry(0.085, 0.085, 0.09, 20).rotateX(Math.PI / 2);
  const tread = new BoxGeometry(0.035, 0.03, 0.11);
  const wheels = [-0.27, 0.27].flatMap((x) => [-0.33, 0.33].map((z) => {
    const wheel = new Group();
    wheel.add(made(tyre, rubber), made(hub, steel));
    for (let i = 0; i < 10; i++) {
      const turn = (i / 10) * Math.PI * 2;
      const block = made(tread, rubber, [Math.cos(turn) * 0.16, Math.sin(turn) * 0.16, 0]);
      block.rotation.z = turn + Math.PI / 2;
      wheel.add(block);
    }
    wheel.position.set(x, 0.165, z);
    return wheel;
  }));
  const figure = new Group();
  figure.add(body, ...wheels);
  figure.scale.setScalar(1.12);
  return { figure, body, wheels };
}

// ---------------------------------------------------------------- the scene

/** How long one step takes. A list of many steps is driven faster, so that all of it fits into the longest run. */
const STEP_MS = { normal: 620, calm: 220 };
const LONGEST_RUN_MS = { normal: 7000, calm: 3500 };
export const stepTime = (steps: number, isCalm: boolean): number => {
  const pace = isCalm ? "calm" : "normal";
  return Math.min(STEP_MS[pace], LONGEST_RUN_MS[pace] / Math.max(1, steps));
};
/** How long the learner looks at where the rover ended before going on. */
const LOOK_MS = { wrong: 1100, solved: 2600, solvedCalm: 1000 };
/** Dragging turns the board this far to each side. */
const MOST_TURN = 0.7;
const RADIANS_PER_PIXEL = 1 / 160;
/** How far the rover rolls towards a block that it can't reach. */
const TRIES = 0.22;

/** The rover on its way. It follows the clock and not the pictures, so a slow phone sees fewer pictures but the same run. */
interface Run {
  steps: RoverStep[];
  stepMs: number;
  startedAt: number;
  /** Steps that are over. */
  done: number;
}

export const openCubePath: OpenScene<CubePathLevel, CubePathWork, CubePathFeedback> = ({ box, level, tries, isSolved: wasSolved, calm, light, sky }) => {
  const scale = boardScale(level);
  const { columns, rows } = sizeOf(level);
  const halfWide = (columns / 2) * TILE * scale;
  const halfDeep = (rows / 2) * TILE * scale;

  function view(tall: number): View {
    const wide = Math.max(2.8, halfWide + 0.16);
    const high = Math.max(3.5, topOf(highestOf(level)) * scale + 1.87);
    const front = Math.max(2.5, halfDeep + 0.07);
    // The more rows, the steeper the look down, or the front blocks would hide those behind them.
    const steep = 0.29 + tall * 0.12 + Math.max(0, rows - 3) * 0.08;
    return {
      corners: [-wide, wide].flatMap((x) => [new Vector3(x, 0.1, front), new Vector3(x, high, -1.2)]),
      middle: new Vector3(0, 1.7, 0),
      direction: new Vector3(0.1, steep, 1),
    };
  }

  const stage = makeStage({ box, calm, light, sky, seaLevel: SEA_LEVEL, view, fov: 42, centre: new Vector3(0, 1.5, 0), shadowReach: 10, birdRoom: { low: 8, high: 19 } });
  const { scene, sound } = stage;
  const board = new Group();
  const stars = makeStars(level);
  const { figure: rover, body, wheels } = makeRover();
  board.scale.setScalar(scale);
  board.add(makeBlocks(level), ...stars, makeGoal(level, stage.time), rover);
  scene.add(board);

  // ---- where the rover is

  const topAt = ({ across, down }: RoverPlace, high = heightAt(level, across, down) ?? 0) => blockTop(level, across, down, high);

  function putRover({ across, down, turns }: RoverPlace) {
    rover.position.copy(topAt({ across, down, turns }));
    rover.rotation.y = -turns * (Math.PI / 2);
    body.rotation.z = 0;
  }
  function putBack() {
    putRover(START);
    for (const star of stars) star.visible = true;
  }
  /** The star that a step picks up, if there is one that was not picked up before. */
  const starOn = ({ kind, to }: RoverStep): Mesh | undefined => {
    if (kind !== "drive" && kind !== "jump") return undefined;
    const star = stars[level.stars.findIndex(([across, down]) => across === to.across && down === to.down)];
    return star?.visible ? star : undefined;
  };

  /** Draws the rover in the middle of a step; {@code share} goes from 0 to 1. */
  function drawStep({ kind, from, to }: RoverStep, share: number) {
    const soft = ease(share);
    const start = topAt(from);
    if (kind === "turn") {
      rover.position.copy(start);
      rover.rotation.y = -MathUtils.lerp(from.turns, to.turns, soft) * (Math.PI / 2);
      return;
    }
    if (kind === "stop") {
      const leaning = calm ? 0 : Math.sin(share * Math.PI);
      rover.position.lerpVectors(start, topAt(to, heightAt(level, from.across, from.down) ?? 0), leaning * TRIES);
      body.rotation.z = -leaning * 0.16;
      return;
    }
    const end = topAt(to);
    rover.position.lerpVectors(start, end, soft);
    if (kind === "drive" || calm) return;
    rover.position.y += Math.sin(share * Math.PI) * (0.55 + Math.abs(end.y - start.y));
    body.rotation.z = Math.cos(share * Math.PI) * 0.22;
  }

  // ---- the run

  let run: Run | null = null;
  let bounce = 0;
  let bounceSpeed = 0;
  const roverInWorld = () => rover.getWorldPosition(new Vector3());

  function soundOf({ kind }: RoverStep) {
    if (kind === "turn") sound.note(240, { to: 200, volume: 0.06, lasts: 0.2 });
    if (kind === "drive") sound.note(150, { to: 170, volume: 0.08, lasts: 0.35 });
    if (kind === "jump") sound.note(300, { to: 620, volume: 0.08, lasts: 0.35 });
  }

  function finishStep(step: RoverStep) {
    putRover(step.kind === "stop" ? step.from : step.to);
    if (step.kind === "jump") {
      bounceSpeed = -1.3;
      sound.thud();
      if (!calm) stage.spray.burst(roverInWorld(), 10, { colour: 0xd9c49b, up: 1.2, wide: 1.6, size: 0.18, seconds: 0.6, thick: 0.5 });
    }
    const star = starOn(step);
    if (!star) return;
    star.visible = false;
    sound.note(880, { volume: 0.12, lasts: 0.5 });
    sound.note(1318, { volume: 0.09, lasts: 0.7, late: 0.1 });
    if (!calm) stage.spray.burst(roverInWorld().add(new Vector3(0, 0.7, 0)), 14, { colour: 0xffd873, up: 2, wide: 1.6, size: 0.14, seconds: 0.7, thick: 0.9 });
  }

  function followRun(now: Run) {
    const passed = (performance.now() - now.startedAt) / now.stepMs;
    while (now.done < now.steps.length && passed >= now.done + 1) {
      finishStep(now.steps[now.done++]);
      if (now.done < now.steps.length) soundOf(now.steps[now.done]);
    }
    if (now.done < now.steps.length) drawStep(now.steps[now.done], passed - now.done);
  }

  /** Drives the rover through all the steps. Resolves at the last one. */
  async function drive(steps: RoverStep[]) {
    const now = { steps, stepMs: stepTime(steps.length, calm), startedAt: performance.now(), done: 0 };
    run = now;
    if (steps.length) soundOf(steps[0]);
    await stage.wait(steps.length * now.stepMs);
    // No pictures come while the page is hidden: what is left is then done now.
    for (const step of steps.slice(now.done)) finishStep(step);
    run = null;
  }

  // ---- movement

  let goalTurn = 0;
  let spin = 0;
  const before = new Vector3();
  function rollWheels() {
    const rolled = Math.hypot(rover.position.x - before.x, rover.position.z - before.z);
    before.copy(rover.position);
    if (run) for (const wheel of wheels) wheel.rotation.z -= rolled / WHEEL_RADIUS;
  }
  function bounceBody(seconds: number, clock: number) {
    bounceSpeed += (-bounce * 180 - bounceSpeed * 12) * seconds;
    bounce = MathUtils.clamp(bounce + bounceSpeed * seconds, -0.08, 0.08);
    body.position.y = bounce + (run ? Math.sin(clock * 38) * 0.004 : 0);
  }
  const starHeights = stars.map((star) => star.position.y);
  function turnStars(seconds: number) {
    spin += seconds * 1.4;
    stars.forEach((star, i) => {
      star.rotation.y = calm ? 0.3 : Math.sin(spin) * 0.75;
      if (!calm) star.position.y = starHeights[i] + Math.sin(spin * 1.5) * 0.05;
    });
  }
  stage.onMove((seconds, clock) => {
    if (run) followRun(run);
    rollWheels();
    if (!calm) bounceBody(seconds, clock);
    turnStars(seconds);
    board.rotation.y += (goalTurn - board.rotation.y) * (calm ? 1 : 1 - Math.exp(-seconds * 8));
  });
  followDrag(stage.renderer.domElement, (pixels) => { goalTurn = MathUtils.clamp(goalTurn + pixels * RADIANS_PER_PIXEL, -MOST_TURN, MOST_TURN); });

  makeBeach(stage, {
    radius: 8.2,
    isClear: (x, z) => Math.abs(x) < 4 && Math.abs(z) < 3,
    palms: [[-6.8, -3.4, 8.8, 2.7], [7, -3.8, 8.2, 0.3], [-5.4, -5.4, 7, 3.5]],
    lanterns: [{ x: -4.2, z: 1.7, scale: 1.7, strength: 1.4 }, { x: 4.2, z: 1.7, scale: 1.7, strength: 1.4 }],
    children: [{ look: "girl", x: -4.8, z: -1.2, scale: 2.2, facing: 0.45 }, { look: "boy", x: 4.8, z: -1.2, scale: 2.25, facing: -0.45 }],
    crab: { ...CRAB, z: crabRow(level), scale: 0.85 },
    butterfly: { places: [[-4.2, 1.2, 1.7], [4.2, 1.2, 1.7]], scale: 0.9 },
  });

  // ---- the round

  let cardCount = 0;
  putBack();
  if (wasSolved) {
    // Solved before: the rover stands at the flag and the stars are gone.
    const steps = roverSteps(level, tries.at(-1)?.work.cards ?? []);
    if (steps.length) putRover(steps[steps.length - 1].to);
    for (const star of stars) star.visible = false;
  }
  stage.start();

  return {
    /** The list of cards is on the page: here only its sound is heard. */
    show({ cards }) {
      if (cards.length > cardCount) sound.note(360 + cards.length * 40, { volume: 0.06, lasts: 0.1 });
      cardCount = cards.length;
    },
    async play({ solved }, { cards }) {
      putBack();
      await drive(roverSteps(level, cards));
      if (!solved) {
        sound.miss();
        await stage.wait(LOOK_MS.wrong);
        putBack();
        return;
      }
      stage.cheer(roverInWorld().add(new Vector3(0, 1.4, 0)), { up: 6, wide: 3.6, size: 0.15 });
      await stage.wait(calm ? LOOK_MS.solvedCalm : LOOK_MS.solved);
    },
    setSky: stage.setSky,
    setSound: (isOn) => sound.turn(isOn),
    dispose: () => stage.dispose(),
  };
};
