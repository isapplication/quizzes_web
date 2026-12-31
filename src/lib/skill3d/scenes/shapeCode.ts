import {
  BoxGeometry, CircleGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, InstancedMesh, MathUtils, type Mesh, MeshStandardMaterial, Object3D, OctahedronGeometry, PointLight, Shape,
  SphereGeometry, TorusGeometry, Vector2, Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { makeBeach, SEA_LEVEL } from "../beach";
import { ease, made, madeMany, randomAt, type Spot, turned } from "../common";
import { CODE_SHAPES, type ShapeCodeFeedback, type ShapeCodeLevel, type ShapeCodeWork } from "../levels";
import { makeStage, type View } from "../stage";
import type { OpenScene } from "../types";
import { lashing, plank } from "../woodwork";
import { worn } from "../worn";

/*
 * Shape code: a carved board by the sea holds the tries; the right row of glazed tiles opens the chest. The scene never
 * knows the code. It draws the learner's row, and the gold balls and white rings that the server sent for each try.
 */

// ---------------------------------------------------------------- where everything is on the board, in metres

/** The row being made stands under the last six tries. */
const ROWS = 7;
/** From one tile to the next, across and up. */
const CELL = 0.8;
const RISE = 0.74;
const BOARD_WIDE = 5;
const BOARD_HIGH = ROWS * RISE + 0.45;
/** The front of the planks. */
const FACE = 0.09;
const LEAN = -0.16;
/** The board has room for this many tiles; a shorter row stands in the middle of it. */
const MOST_PLACES = 4;

export const placeX = (place: number, places: number): number => -BOARD_WIDE / 2 + 0.62 + (MOST_PLACES - places) * CELL * 0.5 + place * CELL;
export const rowY = (line: number): number => 0.22 + RISE * (line + 0.5);
/** The balls and rings of a try stand two by two at the right of its row. */
export const pegSpot = (line: number, peg: number, z: number): Spot => [1.56 + (peg % 2) * 0.32, rowY(line) + (peg < 2 ? 0.155 : -0.155), z];
/** The first try that is still on the board: older ones make room. */
export const firstShown = (tryCount: number): number => Math.max(0, tryCount - (ROWS - 1));

// ---------------------------------------------------------------- tiles

const TILE_COLOURS: Record<string, number> = { triangle: 0xb3200e, circle: 0x0b4fa0, square: 0x14702c, star: 0xd08a00, diamond: 0x5a1f94, cross: 0x0a7378 };

const roundOutline = (points: number, radiusOf: (point: number) => number, start = 0): [number, number][] =>
  Array.from({ length: points }, (_, i) => {
    const turn = start + (i / points) * Math.PI * 2;
    return [Math.cos(turn) * radiusOf(i), Math.sin(turn) * radiusOf(i)];
  });

const OUTLINES: Record<string, [number, number][]> = {
  triangle: [[0, 0.17], [0.17, -0.12], [-0.17, -0.12]],
  circle: roundOutline(36, () => 0.145),
  square: [[-0.13, -0.13], [0.13, -0.13], [0.13, 0.13], [-0.13, 0.13]],
  star: roundOutline(10, (point) => (point % 2 ? 0.078 : 0.19), Math.PI / 2),
  diamond: [[0, 0.19], [0.145, 0], [0, -0.19], [-0.145, 0]],
  cross: [
    [-0.055, 0.17], [0.055, 0.17], [0.055, 0.055], [0.17, 0.055], [0.17, -0.055], [0.055, -0.055], [0.055, -0.17], [-0.055, -0.17], [-0.055, -0.055], [-0.17, -0.055], [-0.17, 0.055], [-0.055, 0.055],
  ],
};

/** Returns a maker of glazed tiles with a raised shape, which share their shapes and glazes. */
function tileMaker(names: readonly string[]): (name: string) => Group {
  const disc = turned([[0, -0.05], [0.27, -0.05], [0.292, -0.02], [0.292, 0.035], [0.27, 0.055], [0.235, 0.048], [0, 0.048]], 40).rotateX(Math.PI / 2);
  const cream = new MeshStandardMaterial({ color: 0xf6efdd, roughness: 0.28 });
  const looks = new Map(names.map((name) => {
    const outline = new Shape(OUTLINES[name].map(([x, y]) => new Vector2(x, y)));
    const raised = new ExtrudeGeometry(outline, { depth: 0.022, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, 0.044);
    const glaze = new MeshStandardMaterial({ color: TILE_COLOURS[name], roughness: 0.2, envMapIntensity: 1.1 });
    return [name, { raised, glaze }];
  }));
  return (name) => {
    const look = looks.get(name);
    if (!look) throw new Error(`Shape code: this level has no shape called "${name}".`);
    const tile = new Group();
    tile.add(made(disc, look.glaze), made(look.raised, cream));
    return tile;
  };
}

// ---------------------------------------------------------------- the board

const goldPaint = () => new MeshStandardMaterial({ color: 0xffb52e, metalness: 0.85, roughness: 0.22, emissive: 0xc77700, emissiveIntensity: 0.75 });
const hollowPaint = () => new MeshStandardMaterial({ color: 0x140c06, roughness: 1 });

/** Planks between two posts, with a hollow for every tile and a small one for every ball. */
function makeBoard(places: number): Group {
  const board = new Group();
  const plankHigh = BOARD_HIGH / 6;
  for (let i = 0; i < 6; i++) board.add(plank([BOARD_WIDE + (randomAt(i, 3) - 0.5) * 0.16, plankHigh - 0.025, 0.16], [0, plankHigh * (i + 0.5), 0], { seed: i }));
  board.add(made(new BoxGeometry(BOARD_WIDE - 0.1, BOARD_HIGH - 0.1, 0.06), worn("wood", 0x4a3018), [0, BOARD_HIGH / 2, -0.1]));
  for (const x of [-BOARD_WIDE / 2 - 0.16, BOARD_WIDE / 2 + 0.16]) {
    board.add(made(new CylinderGeometry(0.13, 0.17, BOARD_HIGH + 1.3, 16), worn("wood", 0x9a6b40, "y"), [x, BOARD_HIGH / 2 - 0.1, -0.05]));
    board.add(made(new SphereGeometry(0.17, 18, 12), worn("bronze", 0xb08140), [x, BOARD_HIGH + 0.62, -0.05]));
    board.add(lashing([x, 0.6, -0.05]), lashing([x, BOARD_HIGH - 0.6, -0.05]));
  }

  const cells = Array.from({ length: ROWS * places }, (_, i) => ({ line: Math.floor(i / places), place: i % places }));
  const tileSpots = (z: number) => cells.map(({ line, place }): Spot => [placeX(place, places), rowY(line), z]);
  const pegSpots = (z: number) => cells.map(({ line, place }) => pegSpot(line, place, z));
  const bronze = worn("bronze", 0xc08c46);
  const hollow = hollowPaint();
  board.add(
    madeMany(new TorusGeometry(0.318, 0.022, 10, 40), bronze, tileSpots(FACE)),
    madeMany(new CircleGeometry(0.31, 36), hollow, tileSpots(FACE - 0.006)),
    madeMany(new TorusGeometry(0.112, 0.013, 8, 26), bronze, pegSpots(FACE)),
    madeMany(new CircleGeometry(0.108, 24), hollow, pegSpots(FACE - 0.005)),
  );
  board.rotation.x = LEAN;
  board.position.set(0, 0.35, 0);
  return board;
}

/** The gold frame round the row that is being made. */
function makeFrame(places: number): Group {
  const wide = places * CELL + 0.06;
  const middle = (placeX(0, places) + placeX(places - 1, places)) / 2;
  const gold = goldPaint();
  const flat = new BoxGeometry(wide, 0.035, 0.06);
  const upright = new BoxGeometry(0.035, 0.77, 0.06);
  const frame = new Group();
  for (const side of [-1, 1]) frame.add(made(flat, gold, [middle, side * 0.37, 0.02]), made(upright, gold, [middle + (side * wide) / 2, 0, 0.02]));
  return frame;
}

// ---------------------------------------------------------------- the chest

const CHEST = { long: 2.3, deep: 1.35, tall: 0.95 };
const COINS = 230;
const GEMS = [0xc0102a, 0x0a58c0, 0x0c8a48, 0x7a22b8, 0xc0102a];

function makeTreasure(): Group {
  const treasure = new Group();
  const gold = new MeshStandardMaterial({ color: 0xffb93a, metalness: 0.95, roughness: 0.25 });
  const coins = new InstancedMesh(new CylinderGeometry(0.085, 0.085, 0.018, 22), gold, COINS);
  const put = new Object3D();
  for (let i = 0; i < COINS; i++) {
    const x = (randomAt(i, 1) - 0.5) * (CHEST.long - 0.3);
    const z = (randomAt(i, 2) - 0.5) * (CHEST.deep - 0.3);
    const heap = 0.3 * Math.cos(x * 1.25) * Math.cos(z * 1.7);
    put.position.set(x, 0.66 + heap + randomAt(i, 3) * 0.05, z);
    put.rotation.set((randomAt(i, 4) - 0.5) * 1.5, randomAt(i, 5) * 6, (randomAt(i, 6) - 0.5) * 1.5);
    put.updateMatrix();
    coins.setMatrixAt(i, put.matrix);
  }
  coins.castShadow = true;
  coins.receiveShadow = true;
  treasure.add(coins);

  GEMS.forEach((colour, i) => {
    const paint = new MeshStandardMaterial({ color: colour, roughness: 0.06, metalness: 0.1, envMapIntensity: 2.2, emissive: colour, emissiveIntensity: 0.35, flatShading: true });
    const gem = made(new OctahedronGeometry(0.14, 0).scale(1, 0.8, 1), paint, [-0.75 + i * 0.38, 0.98 - Math.abs(i - 2) * 0.06, 0.25 - (i % 2) * 0.4]);
    gem.rotation.set(i, i * 2, i * 0.5);
    treasure.add(gem);
  });
  return treasure;
}

/** The lid, hinged at its back edge, with iron bands and the lock plate. */
function makeLid(iron: MeshStandardMaterial): Group {
  const halfRound = (radius: number, long: number) => new CylinderGeometry(radius, radius, long, 40, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.62, 1);
  const wood = worn("wood", 0x9a5c30);
  wood.side = DoubleSide;
  const hollow = hollowPaint();
  const front = CHEST.deep / 2;
  const lid = new Group();
  lid.add(made(halfRound(front + 0.02, CHEST.long + 0.08), wood));
  for (const x of [-0.86, 0.86]) lid.add(made(halfRound(front + 0.06, 0.17), iron, [x, 0.005, 0]));
  lid.add(
    made(new RoundedBoxGeometry(0.44, 0.5, 0.05, 3, 0.05), worn("bronze", 0xb08140), [0, -0.1, front + 0.08]),
    made(new CircleGeometry(0.05, 20), hollow, [0, -0.05, front + 0.11]),
    made(new BoxGeometry(0.045, 0.15, 0.004), hollow, [0, -0.13, front + 0.11]),
  );
  for (const part of lid.children) part.position.z += front;
  lid.position.set(0, CHEST.tall, -front);
  return lid;
}

function makeChest() {
  const { long, deep, tall } = CHEST;
  const oak = worn("wood", 0x9a5c30);
  const iron = worn("iron", 0x222222);
  const chest = new Group();
  for (let i = 0; i < 4; i++) {
    // Each board is cut from another part of the same tree, so the grain does not run on.
    const board = new RoundedBoxGeometry(long, tall / 4 - 0.012, 0.09, 2, 0.015).translate(i * 2.1, i, 0);
    for (const z of [-deep / 2, deep / 2]) chest.add(made(board, oak, [-i * 2.1, (tall / 4) * (i + 0.5) - i, z]));
  }
  for (const x of [-long / 2, long / 2]) chest.add(made(new BoxGeometry(0.09, tall, deep), worn("wood", 0x8a5028, "y"), [x, tall / 2, 0]));
  chest.add(made(new BoxGeometry(long, 0.08, deep), oak, [0, 0.05, 0]));
  const rivet = new SphereGeometry(0.035, 12, 8);
  for (const x of [-0.86, 0.86]) {
    chest.add(made(new BoxGeometry(0.17, tall + 0.02, deep + 0.13), iron, [x, tall / 2, 0]));
    for (const y of [0.15, 0.48, 0.8]) chest.add(made(rivet, iron, [x, y, deep / 2 + 0.075]));
  }
  const lid = makeLid(iron);
  const treasure = makeTreasure();
  const glow = new PointLight(0xffb545, 0, 9, 1.6);
  glow.position.set(0, 1.5, 0.5);
  chest.add(lid, treasure, glow);
  return { chest, lid, treasure, glow };
}

// ---------------------------------------------------------------- the loose tiles

const PILE_GAP = 0.82;

/** A pile of each shape on a tray in front of the board. A pile has the name of its shape. */
function makePiles(names: readonly string[], makeTile: (name: string) => Group): Group[] {
  return names.map((name, i) => {
    const pile = new Group();
    for (let deep = 0; deep < 3; deep++) {
      const tile = makeTile(name);
      tile.position.set((randomAt(i, deep) - 0.5) * 0.07, 0.09 + deep * 0.105, 0);
      tile.rotation.set(-Math.PI / 2 + 0.02, 0, randomAt(i, deep + 4) * 0.5 - 0.25);
      pile.add(tile);
    }
    const leaning = makeTile(name);
    leaning.position.set(0, 0.6, -0.1);
    leaning.rotation.x = -0.42;
    leaning.scale.setScalar(1.12);
    pile.add(leaning);
    pile.position.x = (i - (names.length - 1) / 2) * PILE_GAP;
    pile.name = name;
    return pile;
  });
}

// ---------------------------------------------------------------- the scene

/** How long the learner looks at the answer before going on. */
const LOOK_MS = { wrong: 700, solved: 3400, solvedCalm: 1200 };
/** The lid stands open at this angle. */
const LID_OPEN = -1.75;

interface ShownTry extends ShapeCodeFeedback {
  row: string[];
}

/** A tile on its way to its place; {@code gone} is 0 at the start and 1 when it lies there. */
interface FallingTile {
  tile: Group;
  home: Vector3;
  gone: number;
}

export const openShapeCode: OpenScene<ShapeCodeLevel, ShapeCodeWork, ShapeCodeFeedback> = ({ box, level, tries, isSolved: wasSolved, calm, light, sky, onChange }) => {
  const { places } = level;
  const names = CODE_SHAPES.slice(0, level.shapes);
  const makeTile = tileMaker(names);
  const { chest, lid, treasure, glow } = makeChest();
  const board = makeBoard(places);
  const frame = makeFrame(places);
  const triedTiles = new Group();
  const rowTiles = new Group();
  board.add(frame, triedTiles, rowTiles);
  const piles = makePiles(names, makeTile);
  const tray = new Group();
  tray.position.z = 2;
  tray.add(...piles, made(new RoundedBoxGeometry(names.length * PILE_GAP + 0.3, 0.07, 0.85, 2, 0.02), worn("wood", 0x8b6a45), [0, 0.01, -0.02]));

  /** On a phone held upright the chest stands in front of the board and the page's buttons are right below, so the loose tiles are left out. */
  function view(tall: number): View {
    const isTall = tall > 0.45;
    chest.position.set(isTall ? 0.15 : 4.45, 0, isTall ? 1.9 : 0.9);
    chest.rotation.y = isTall ? 0 : -0.42;
    chest.scale.setScalar(isTall ? 0.82 : 1);
    tray.visible = !isTall;
    const left = isTall ? -2.75 : -3.4;
    const right = isTall ? 2.75 : 6.2;
    return {
      corners: [left, right].flatMap((x) => [new Vector3(x, 6.3, -0.6), new Vector3(x, -0.1, 2.4)]),
      middle: new Vector3((left + right) / 2, isTall ? 2.8 : 3, 0),
      direction: new Vector3(isTall ? 0 : 0.06, 0.13 + tall * 0.06, 1),
    };
  }

  const stage = makeStage({ box, calm, light, sky, seaLevel: SEA_LEVEL, view, centre: new Vector3(1.2, 2, 0), shadowReach: 11, birdRoom: { low: 8, high: 19 } });
  const { scene, sound } = stage;
  scene.add(board, chest, tray);

  // ---- what is on the board

  const shownTries: ShownTry[] = tries.map(({ work, feedback }) => ({ row: work.row, ...feedback }));
  let row: string[] = [];
  let isSolved = wasSolved;
  let isPlaying = false;
  let falling: FallingTile[] = [];

  const ball = new SphereGeometry(0.108, 24, 16);
  const ring = new TorusGeometry(0.076, 0.031, 12, 30);
  const gold = goldPaint();
  const pearl = new MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.25 });
  const pegOf = (isRight: boolean, spot: Spot): Mesh => (isRight ? made(ball, gold, spot) : made(ring, pearl, spot));
  const currentLine = () => shownTries.length - firstShown(shownTries.length);

  function tileAt(name: string, place: number, line: number): Group {
    const tile = makeTile(name);
    tile.position.set(placeX(place, places), rowY(line), FACE + 0.03);
    return tile;
  }

  function drawTries() {
    triedTiles.clear();
    shownTries.slice(firstShown(shownTries.length)).forEach((shown, line) => {
      shown.row.forEach((name, place) => triedTiles.add(tileAt(name, place, line)));
      for (let peg = 0; peg < shown.right + shown.misplaced; peg++) triedTiles.add(pegOf(peg < shown.right, pegSpot(line, peg, FACE + 0.03)));
    });
    frame.position.set(0, rowY(currentLine()), FACE);
    frame.visible = !isSolved;
  }

  function show({ row: wanted }: ShapeCodeWork) {
    if (isSolved) return;
    let same = 0;
    while (same < row.length && row[same] === wanted[same]) same++;
    const isOneMore = same === row.length && wanted.length === same + 1;
    if (wanted.length < row.length) sound.thud();

    const takenBack = rowTiles.children.slice(same);
    rowTiles.remove(...takenBack);
    falling = falling.filter(({ tile }) => !takenBack.includes(tile));
    for (let place = same; place < wanted.length; place++) rowTiles.add(tileAt(wanted[place], place, currentLine()));
    if (isOneMore) {
      sound.note(300 + names.findIndex((name) => name === wanted[same]) * 55, { volume: 0.06, lasts: 0.2 });
      const tile = rowTiles.children[same] as Group;
      if (!calm) falling.push({ tile, home: tile.position.clone(), gone: 0 });
    }
    row = [...wanted];
  }

  // ---- movement

  function dropTile(one: FallingTile, seconds: number) {
    const { tile, home } = one;
    one.gone = Math.min(1, one.gone + seconds * 3.4);
    if (one.gone === 1) {
      tile.position.copy(home);
      tile.rotation.y = 0;
      sound.note(190, { to: 120, volume: 0.08, lasts: 0.1 });
      return;
    }
    const left = 1 - ease(one.gone);
    const bounce = Math.max(0, Math.sin((one.gone - 0.7) * 10)) * 0.03;
    tile.position.set(home.x, home.y + left * 0.25, home.z + left * 0.9 + bounce);
    tile.rotation.y = left * 2.4;
  }

  /** How far the lid is open. A round that was solved before opens with the chest open. */
  let opened = isSolved ? 1 : 0;
  function moveChest(seconds: number, clock: number) {
    if (isSolved) opened = calm ? 1 : Math.min(1, opened + seconds * 0.9);
    const swing = Math.sin(opened * Math.PI * 3) * (1 - opened) * 0.04 * opened;
    lid.rotation.x = LID_OPEN * (ease(opened) + swing);
    glow.intensity = ease(opened) * (26 + (calm ? 0 : Math.sin(clock * 9) * 3));
    treasure.visible = isSolved;
    const isShaking = isSolved && !calm && opened < 0.3;
    chest.position.y = isShaking ? Math.abs(Math.sin(clock * 40)) * 0.02 : 0;
  }

  stage.onMove((seconds, clock) => {
    for (const one of falling) dropTile(one, seconds);
    falling = falling.filter(({ gone }) => gone < 1);
    moveChest(seconds, clock);
  });

  // ---- touch

  function takeTile(event: MouseEvent) {
    const isBusy = isSolved || isPlaying || !tray.visible;
    if (isBusy) return;
    const pile = stage.touched(event, piles);
    if (!pile) return;
    if (row.length === places) sound.thud();
    else onChange({ row: [...row, pile.thing.name] });
  }
  box.addEventListener("click", takeTile);

  makeBeach(stage, {
    radius: 8,
    isClear: (x, z) => Math.abs(x) < 3 && z > -1.5,
    palms: [[-6.6, -3.4, 9.2, 2.7], [8, -3.6, 8.2, 0.3], [-5, -5.2, 7, 3.6]],
    lanterns: [{ x: -3.15, z: 1.5, scale: 1.7 }, { x: 6.1, z: 1.6, scale: 1.7 }],
    children: [{ look: "girl", x: 3.35, z: -1.1, scale: 2.2, facing: -0.1 }, { look: "boy", x: 5.7, z: -1.3, scale: 2.3, facing: -0.35 }],
    crab: { left: -4.4, right: 5.6, z: 3.2, scale: 1.1 },
    butterfly: { places: [[-2.65, 6.35, -0.95], [2.66, 6.35, -0.95], [4.4, 1.55, 1], [-3.1, 1.15, 1.5]] },
  });
  drawTries();
  stage.start();

  return {
    show,
    async play({ solved, feedback }, work) {
      shownTries.push({ row: work.row, ...feedback });
      row = [];
      falling = [];
      rowTiles.clear();
      isSolved = solved;
      drawTries();
      if (!solved) {
        sound.miss();
        isPlaying = true;
        await stage.wait(LOOK_MS.wrong);
        isPlaying = false;
        return;
      }
      sound.thud();
      stage.cheer(chest.position.clone().add(new Vector3(0, 2, 0)), { up: 9, wide: 3.6, size: 0.16 });
      await stage.wait(calm ? LOOK_MS.solvedCalm : LOOK_MS.solved);
    },
    setSky: stage.setSky,
    setSound: (isOn) => sound.turn(isOn),
    dispose() {
      box.removeEventListener("click", takeTile);
      stage.dispose();
    },
  };
};
