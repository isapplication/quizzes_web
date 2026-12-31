import {
  BoxGeometry, type BufferGeometry, CylinderGeometry, Group, InstancedMesh, MathUtils, type Mesh, MeshStandardMaterial, Object3D, SphereGeometry, TorusGeometry, Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { makeBeach, SEA_LEVEL } from "../beach";
import { made, madeMany, type Spot, turned } from "../common";
import { followDrag } from "../drag";
import type { CountCubesFeedback, CountCubesLevel, CountCubesWork } from "../levels";
import { label } from "../signs";
import { makeStage, type View } from "../stage";
import type { OpenScene } from "../types";
import { worn } from "../worn";

/*
 * Count the cubes: a stack of wooden crates on a turntable. The learner turns it and looks from above; when the count is
 * right, the layers lift apart. Until then nothing in the picture tells of a crate that can't be seen.
 */

// ---------------------------------------------------------------- the stack

export interface Crate {
  /** Places from the left, from the back and from below. */
  column: number;
  row: number;
  floor: number;
}

/** Every crate of the stack: a high one always stands on others. */
export const cratesOf = (heights: readonly number[][]): Crate[] =>
  heights.flatMap((line, row) => line.flatMap((high, column) => Array.from({ length: high }, (_, floor) => ({ column, row, floor }))));

const floorsOf = (heights: readonly number[][]): number => Math.max(...heights.flat());

// ---------------------------------------------------------------- sizes, in metres

const SIZE = 1.12;
/** How far apart the layers lift at the end. */
const LIFT = 0.62;
const TABLE = 2.62;
/** The corners of the stack stay this far from the middle, inside the ring of nails. */
const WIDEST = 2.4;
const TABLE_TOP = 0.22;
/** The turntable stands on a stone this high. */
const STONE_TOP = 0.36;

/** A stack of three by three has crates of full size; a larger one is made smaller until its corners stay on the table. */
export function stackScale(heights: readonly number[][]): number {
  const columns = Math.max(...heights.map((line) => line.length));
  return Math.min(1, WIDEST / ((Math.hypot(columns, heights.length) * SIZE) / 2));
}

// ---------------------------------------------------------------- turning

/** The stack is first seen a little from the side, so that three faces of a crate show. */
const FIRST_TURN = 0.55;
const QUARTER = Math.PI / 2;
/** How far the table tips towards the learner when it is seen from above. */
const TILT = 1.12;
const RADIANS_PER_PIXEL = 1 / 110;

/** The number of quarter turns nearest to where the stack was dragged. The 0 keeps a small turn back from being "-0". */
export const quarterTurnsAt = (angle: number): number => Math.round((angle - FIRST_TURN) / QUARTER) + 0;

// ---------------------------------------------------------------- the turntable

function makeStone(): Mesh {
  const outline = turned([[0, -0.3], [1.2, -0.3], [1.15, 0.1], [0.75, 0.28], [0.75, 0.36], [0, 0.36]]);
  return made(outline, new MeshStandardMaterial({ color: 0x9d9484, roughness: 0.95 }));
}

function makeTable(): Group {
  const bronze = worn("bronze", 0xc08c46);
  const nails = Array.from({ length: 24 }, (_, i): Spot => {
    const turn = (i / 24) * Math.PI * 2;
    return [Math.cos(turn) * 2.48, 0.225, Math.sin(turn) * 2.48];
  });
  const table = new Group();
  table.add(
    made(new CylinderGeometry(TABLE, TABLE, 0.2, 72), worn("wood", 0x9a6b40), [0, 0.12, 0]),
    made(new TorusGeometry(TABLE, 0.07, 12, 90).rotateX(Math.PI / 2), bronze, [0, 0.15, 0]),
    madeMany(new SphereGeometry(0.04, 10, 8), bronze, nails),
  );
  return table;
}

// ---------------------------------------------------------------- the crates

const HALF = SIZE / 2 - 0.012;
const BAR = 0.13;

/** The twelve bars round a crate. */
function frameShape(): BufferGeometry {
  const off = HALF - BAR / 2;
  const bars = [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [
    new BoxGeometry(HALF * 2, BAR, BAR).translate(0, a * off, b * off),
    new BoxGeometry(BAR, HALF * 2, BAR).translate(a * off, 0, b * off),
    new BoxGeometry(BAR, BAR, HALF * 2).translate(a * off, b * off, 0),
  ]));
  return mergeGeometries(bars);
}

/** Four nails in each of the six sides. */
function nailShape(): BufferGeometry {
  const off = HALF - BAR / 2;
  const nails = [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].flatMap((side) => {
    const spots: Spot[] = [[side * HALF, a * off, b * off], [a * off, side * HALF, b * off], [a * off, b * off, side * HALF]];
    return spots.map((spot) => new SphereGeometry(0.022, 6, 5).translate(...spot));
  })));
  return mergeGeometries(nails);
}

const FRAME_WOODS = [0x9a5520, 0xa86024, 0x8c4c1c];
const BODY_WOODS = [0xe0a052, 0xd18f42, 0xeab264];

/** Wood that shines a little by itself, so that every edge can be seen at night. */
function crateWood(colour: number): MeshStandardMaterial {
  const wood = worn("wood", colour);
  wood.emissive.set(0x4a2c12);
  wood.emissiveIntensity = 0.28;
  return wood;
}

/** The whole stack in seven drawings, however many crates it has: three woods for the sides, three for the frames, and the nails. */
function makeStack(heights: readonly number[][]) {
  const columns = Math.max(...heights.map((line) => line.length));
  const kindOf = ({ column, row, floor }: Crate) => (column * 5 + row * 3 + floor * 7) % 3;
  const crates = cratesOf(heights);
  const parts: { crates: Crate[]; drawing: InstancedMesh }[] = [];
  const stack = new Group();
  const addPart = (shape: BufferGeometry, material: MeshStandardMaterial, holders: Crate[]) => {
    if (!holders.length) return;
    const drawing = madeMany(shape, material, holders.map((): Spot => [0, 0, 0]));
    drawing.frustumCulled = false; // the layers move, so where it was at first says nothing
    parts.push({ crates: holders, drawing });
    stack.add(drawing);
  };
  const body = new RoundedBoxGeometry(HALF * 2 - 0.07, HALF * 2 - 0.07, HALF * 2 - 0.07, 2, 0.02);
  const frame = frameShape();
  BODY_WOODS.forEach((colour, kind) => addPart(body, crateWood(colour), crates.filter((crate) => kindOf(crate) === kind)));
  FRAME_WOODS.forEach((colour, kind) => addPart(frame, crateWood(colour), crates.filter((crate) => (kindOf(crate) + crate.floor) % 3 === kind)));
  addPart(nailShape(), new MeshStandardMaterial({ color: 0x77706a, metalness: 0.7, roughness: 0.5 }), crates);

  stack.scale.setScalar(stackScale(heights));
  stack.position.y = TABLE_TOP;

  const put = new Object3D();
  /** {@code open} goes from 0, a closed stack, to 1. */
  function liftLayers(open: number) {
    for (const part of parts) {
      part.crates.forEach(({ column, row, floor }, i) => {
        put.position.set((column - (columns - 1) / 2) * SIZE, SIZE / 2 + floor * (SIZE + LIFT * open), (row - (heights.length - 1) / 2) * SIZE);
        // Turned crates, so that no two next to each other show the same boards.
        put.rotation.y = ((column + row + floor) % 4) * QUARTER;
        put.updateMatrix();
        part.drawing.setMatrixAt(i, put.matrix);
      });
      part.drawing.instanceMatrix.needsUpdate = true;
    }
  }
  return { stack, liftLayers };
}

// ---------------------------------------------------------------- the scene

/** How long the learner looks at the answer before going on. */
const LOOK_MS = { wrong: 700, solved: 4200, solvedCalm: 1500 };

export const openCountCubes: OpenScene<CountCubesLevel, CountCubesWork, CountCubesFeedback> = ({ box, level, tries, isSolved: wasSolved, calm, light, sky, onChange }) => {
  const { heights } = level;
  const scale = stackScale(heights);
  const floors = floorsOf(heights);

  /** Leaves room for the layers to lift, so that the camera stands still when they do. */
  function view(tall: number): View {
    const high = 1 + (floors * SIZE + (floors - 1) * LIFT) * scale + 0.5 * (1 - tall);
    return {
      corners: [[-2.95, 0.1, 1], [2.95, 0.1, 1], [0, 0, 2.7], [-2.95, high, 0], [2.95, high, 0]].map(([x, y, z]) => new Vector3(x, y, z)),
      middle: new Vector3(0, high / 2, 0),
      direction: new Vector3(0, 0.23 + tall * 0.06, 1),
    };
  }

  const stage = makeStage({ box, calm, light, sky, seaLevel: SEA_LEVEL, view, fov: 36, centre: new Vector3(0, 2, 0), shadowReach: 10, birdRoom: { low: 8, high: 19 } });
  const { scene, sound } = stage;

  const { stack, liftLayers } = makeStack(heights);
  const table = makeTable();
  table.add(stack);
  const tilting = new Group();
  tilting.add(table);
  scene.add(makeStone(), tilting);

  // ---- the round

  let work: CountCubesWork = { count: 0, turns: 0, above: false };
  let isSolved = wasSolved;
  let isAbove = false;
  let goalTurn = FIRST_TURN;
  let turn = goalTurn;
  let tilt = 0;
  /** How far the layers are apart, from 0 to 1. A round that was solved before opens with them lifted. */
  let open = isSolved ? 1 : 0;
  let layerSigns: Mesh[] = [];

  /** How many crates each layer has. The server sends it when the round is solved, and nothing knows it before. */
  function writeLayers(layers: readonly number[] = []) {
    layerSigns = layers.map((count) => label(String(count), { wide: 0.62, tall: 0.52, pixels: 192 }));
    if (layerSigns.length) scene.add(...layerSigns);
  }

  function show(wanted: CountCubesWork) {
    if (wanted.turns !== work.turns || wanted.above !== work.above) sound.note(150, { to: 95, volume: 0.1, lasts: 0.25 });
    if (wanted.count !== work.count) sound.note(300 + wanted.count * 14, { volume: 0.05, lasts: 0.1 });
    // Only what changed: the learner may have dragged the stack to a place between two quarter turns, and it stays there.
    goalTurn += (wanted.turns - work.turns) * QUARTER;
    // The lifted layers with their numbers are only seen well from the side.
    isAbove = wanted.above && !isSolved;
    work = wanted;
  }

  // ---- movement

  function moveStack(seconds: number) {
    const follow = calm ? 1 : 1 - Math.exp(-seconds * 6);
    turn += (goalTurn - turn) * follow;
    tilt += ((isAbove ? TILT : 0) - tilt) * follow;
    table.rotation.y = turn;
    tilting.rotation.x = tilt;
    tilting.position.y = STONE_TOP + Math.sin(tilt) * 2.25;
  }
  function moveLayers(seconds: number) {
    const goal = isSolved ? 1 : 0;
    if (Math.abs(goal - open) > 0.001) {
      open += (goal - open) * (calm ? 1 : 1 - Math.exp(-seconds * 3));
      liftLayers(open);
    }
    // The numbers stand beside the layers, so they are only true while the stack stands upright.
    const size = Math.min(1, open * 1.6 - 0.6) * (1 - MathUtils.smoothstep(tilt, 0.05, 0.4));
    layerSigns.forEach((sign, floor) => {
      sign.visible = size > 0.02;
      sign.position.set(-2.42, STONE_TOP + TABLE_TOP + (SIZE / 2 + floor * (SIZE + LIFT * open)) * scale, 1.1);
      sign.scale.setScalar(Math.max(0.01, size));
    });
  }
  stage.onMove((seconds) => {
    moveStack(seconds);
    moveLayers(seconds);
  });

  // ---- touch

  followDrag(stage.renderer.domElement, (pixels) => { goalTurn += pixels * RADIANS_PER_PIXEL; }, () => {
    const turns = quarterTurnsAt(goalTurn);
    if (isSolved || turns === work.turns) return;
    work = { ...work, turns };
    onChange(work);
  });

  makeBeach(stage, {
    radius: 8,
    isClear: (x, z) => Math.hypot(x, z) < 3.2,
    palms: [[-6.6, -3.4, 9, 2.7], [6.8, -3.6, 8.4, 0.3], [-5.2, -5.4, 7.2, 3.5]],
    lanterns: [{ x: -3.35, z: 2.7, scale: 1.4, strength: 3.2 }, { x: 3.35, z: 2.7, scale: 1.4, strength: 3.2 }],
    children: [{ look: "girl", x: -4.2, z: -0.7, scale: 2.2, facing: 0.45 }, { look: "boy", x: 4.2, z: -0.7, scale: 2.25, facing: -0.45 }],
    crab: { left: -2.3, right: 2.3, z: 3.2, scale: 1 },
    butterfly: { places: [[-3.35, 1, 2.7], [3.35, 1, 2.7], [2.5, 0.62, 0.8]], scale: 0.9 },
  });
  liftLayers(open);
  if (isSolved) writeLayers(tries.at(-1)?.feedback.layers);
  stage.start();

  return {
    show,
    async play({ solved, feedback }, checked) {
      show(checked);
      if (!solved) {
        sound.miss();
        await stage.wait(LOOK_MS.wrong);
        return;
      }
      if (!isSolved) writeLayers(feedback.layers);
      isSolved = true;
      isAbove = false;
      stage.cheer(new Vector3(0, 4.6, 0.8), { up: 6, wide: 4, size: 0.16 });
      await stage.wait(calm ? LOOK_MS.solvedCalm : LOOK_MS.solved);
    },
    setSky: stage.setSky,
    setSound: (isOn) => sound.turn(isOn),
    dispose: () => stage.dispose(),
  };
};
