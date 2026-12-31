import {
  BoxGeometry, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, IcosahedronGeometry, MathUtils, Mesh, MeshStandardMaterial, Plane, PlaneGeometry, Shape, SphereGeometry, Vector2, Vector3,
} from "three";
import { makeBeach, SEA_LEVEL } from "../beach";
import { ease, made, madeMany, turned } from "../common";
import { glass } from "../glass";
import type { TimeOrderFeedback, TimeOrderLevel, TimeOrderWork } from "../levels";
import { inTwoLines, penOf, pictureOf } from "../signs";
import { makeStage, type View } from "../stage";
import type { OpenScene } from "../types";
import { lashing, post, WOODS } from "../woodwork";
import { worn } from "../worn";

/*
 * Time order: the boards of an old signpost have been mixed up. The oldest event belongs at the top. The scene never knows
 * the dates before the server sends them for the right order.
 */

// ---------------------------------------------------------------- where the boards hang, in metres

const MOST_BOARDS = 6;
/** From one board to the next. */
const RISE = 0.84;
const ROOM = MOST_BOARDS * RISE;
/** The room of the boards begins at this height. */
const LOWEST = 0.84;

/** The height of a board, counted from the top. Fewer boards hang in the middle of the post. */
export const slotY = (place: number, boards: number): number => LOWEST + ROOM - RISE * (place + 0.5) - ((MOST_BOARDS - boards) * RISE) / 2;

/** The place on the post that is nearest to this height. */
export const placeAt = (y: number, boards: number): number => MathUtils.clamp(Math.round((slotY(0, boards) - y) / RISE), 0, boards - 1);

export function moved(order: number[], from: number, to: number): number[] {
  const others = order.filter((_, place) => place !== from);
  return [...others.slice(0, to), order[from], ...others.slice(to)];
}

// ---------------------------------------------------------------- small drawings on a 24 by 24 grid

const ICONS = new Map(Object.entries({
  book: "M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1ZM12 6v14",
  telephone: "M5 3h4l2 5-3 2c1 3 3 5 6 6l2-3 5 2v4c0 1-1 2-2 2C10 21 3 13 3 5c0-1 1-2 2-2Z",
  wheel: "M12 2a10 10 0 1 0 .01 0ZM12 9a3 3 0 1 0 .01 0ZM12 2v7M12 15v7M2 12h7M15 12h7",
  paper: "M6 2h9l4 4v16H6ZM15 2v4h4M9 11h7M9 15h7",
  poppy: "M12 3c4 0 5 3 4 5 3 0 4 4 1 6-2 2-4 1-5-1-1 2-3 3-5 1-3-2-2-6 1-6-1-2 0-5 4-5ZM12 9a1.5 1.5 0 1 0 .01 0ZM12 14v8",
  ship: "M3 16h18l-3 5H6ZM12 3v13M12 4l7 9h-7M11 6l-6 7h6",
  flag: "M5 2v20M5 4h15v10H5M10 4v10M15 4v10",
  seal: "M5 3h14v12H5ZM8 7h8M8 10h8M12 14a3 3 0 1 0 .01 0ZM10 20l-1 3M14 20l1 3",
  quill: "M21 3C12 3 7 9 6 17l-3 4M6 17c7 0 12-4 15-14M9 14l6-6",
  dna: "M7 2c0 7 10 7 10 13 0 3-1 5-1 7M17 2c0 7-10 7-10 13 0 3 1 5 1 7M8 5h8M9 17h7M10 9h4",
  apple: "M12 8c-3-3-8-1-8 5 0 5 4 9 6 9 1 0 1-1 2-1s1 1 2 1c2 0 6-4 6-9 0-6-5-8-8-5ZM12 8c0-3 1-5 4-6",
  moon: "M12 2a10 10 0 1 0 .01 0ZM8 7a2 2 0 1 0 .01 0ZM15 12a3 3 0 1 0 .01 0ZM8 15a1.5 1.5 0 1 0 .01 0Z",
  plane: "M2 8h20M2 14h20M5 8v6M10 8v6M14 8v6M19 8v6M12 14v4M8 19h8",
  bird: "M2 9l5-2c1-3 6-4 8 0l7 7-7-1c-2 4-6 5-9 3-3-1-3-4-1-6ZM9 17l-1 5M12 16l1 5",
  globe: "M12 2a10 10 0 1 0 .01 0ZM2 12h20M12 2c-6 6-6 14 0 20M12 2c6 6 6 14 0 20",
}));
/** For a board without a drawing of its own: a carver's flower. */
const ORNAMENT = "M12 9.5a2.5 2.5 0 1 0 .01 0ZM12 9.5C9 6 10 3 12 1.5c2 1.5 3 4.5 0 8M12 14.5c-3 3.5-2 6.5 0 8 2-1.5 3-4.5 0-8M9.5 12C6 9 3 10 1.5 12c1.5 2 4.5 3 8 0M14.5 12c3.5-3 6.5-2 8 0-1.5 2-4.5 3-8 0";
/** A clock that runs backwards, for long ago, and two sparks, for new. */
const LONG_AGO = "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l4 2";
const NEW = "M10 4c.8 5 2.5 6.7 7.5 7.5C12.5 12.3 10.8 14 10 19c-.8-5-2.5-6.7-7.5-7.5C7.5 10.7 9.2 9 10 4ZM19 2.5c.3 2 1 2.7 3 3-2 .3-2.7 1-3 3-.3-2-1-2.7-3-3 2-.3 2.7-1 3-3Z";

function drawIcon(pen: CanvasRenderingContext2D, icon: string, { left, top, size, ink }: { left: number; top: number; size: number; ink: string }): void {
  pen.save();
  pen.translate(left, top);
  pen.scale(size / 24, size / 24);
  pen.lineWidth = 1.7;
  pen.lineJoin = "round";
  pen.lineCap = "round";
  pen.strokeStyle = ink;
  pen.stroke(new Path2D(icon));
  pen.restore();
}

// ---------------------------------------------------------------- the painted face of a board

const SIGN = { wide: 4.5, tall: 0.56, pixels: 1152 };
const INK = "#12324a";
/** Dots that the date takes at the right end. */
const DATE_WIDE = 280;

function paintDate(pen: CanvasRenderingContext2D, date: string, setSize: (px: number) => void): void {
  const { width, height } = pen.canvas;
  pen.fillStyle = INK;
  pen.beginPath();
  pen.roundRect(width - DATE_WIDE - 16, 14, DATE_WIDE, height - 28, 18);
  pen.fill();
  pen.fillStyle = "#ffd873";
  pen.textAlign = "center";
  setSize(50);
  setSize(50 * Math.min(1, (DATE_WIDE - 24) / pen.measureText(date).width));
  pen.fillText(date, width - 16 - DATE_WIDE / 2, height / 2 + 4);
}

function paintFace({ name, icon }: TimeOrderLevel["events"][number], date?: string) {
  const width = SIGN.pixels;
  const height = Math.round((width * SIGN.tall) / SIGN.wide);
  const pen = penOf(width, height);
  pen.fillStyle = "#f3e9d2";
  pen.fillRect(0, 0, width, height);
  for (let i = 0; i < 130; i++) {
    pen.fillStyle = `rgba(110,84,50,${Math.random() * 0.1})`;
    pen.fillRect(Math.random() * width - 200, Math.random() * height, 100 + Math.random() * 500, 1 + Math.random() * 2);
  }
  drawIcon(pen, ICONS.get(icon ?? "") ?? ORNAMENT, { left: 20, top: 14, size: height - 28, ink: "#a83a1c" });

  const setSize = (px: number) => { pen.font = `bold ${px}px 'Baloo 2', Nunito, 'Trebuchet MS', sans-serif`; };
  const widthOf = (words: string) => pen.measureText(words).width;
  const left = height + 14;
  const room = width - (date ? DATE_WIDE + 36 : 24) - left;
  pen.fillStyle = INK;
  pen.textBaseline = "middle";
  setSize(66);
  const lines = widthOf(name) > room ? inTwoLines(name, widthOf) : [name];
  const largest = lines.length === 1 ? 66 : 56;
  setSize(largest);
  const size = largest * Math.min(1, room / Math.max(...lines.map(widthOf)));
  setSize(size);
  lines.forEach((line, i) => pen.fillText(line, left, height / 2 + 4 + (i - (lines.length - 1) / 2) * size * 1.06));
  if (date) paintDate(pen, date, setSize);
  return pictureOf(pen);
}

// ---------------------------------------------------------------- boards shaped like arrows

const LONG = 5.1;
/** The front of the wood. */
const FACE = 0.085;
/** No board hangs quite straight. */
const LEANS = [0.01, -0.014, 0.006, -0.008, 0.013, -0.005];

interface Board {
  group: Group;
  /** The gold ball that says: in its place. */
  knob: Mesh;
  /** The gold frame of the chosen board. */
  frame: Group;
  /** The height where its move began, and how much of the move is done. */
  from: number;
  gone: number;
  showDate(date: string): void;
}

/** Returns a maker of boards, which share their shapes. */
function boardMaker(): (event: TimeOrderLevel["events"][number], i: number) => Board {
  const outline: [number, number][] = [[-LONG / 2, -0.35], [LONG / 2 - 0.28, -0.35], [LONG / 2, 0], [LONG / 2 - 0.28, 0.35], [-LONG / 2, 0.35], [-LONG / 2 + 0.1, 0.02]];
  const arrow = new ExtrudeGeometry(new Shape(outline.map(([x, y]) => new Vector2(x, y))), { depth: 0.1, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }).translate(0, 0, -0.05);
  const woods = WOODS.map((colour) => worn("wood", colour));
  const iron = worn("iron", 0x222222);
  const gold = new MeshStandardMaterial({ color: 0xffb52e, metalness: 0.85, roughness: 0.22, emissive: 0xc77700, emissiveIntensity: 0.75 });
  const paper = new PlaneGeometry(SIGN.wide, SIGN.tall);
  const ball = new SphereGeometry(0.1, 24, 16);
  const nail = new SphereGeometry(0.045, 14, 10);
  const flat = new BoxGeometry(SIGN.wide + 0.16, 0.05, 0.05);
  const upright = new BoxGeometry(0.05, 0.7, 0.05);
  const middle = -0.1;

  return (event, i) => {
    const paint = new MeshStandardMaterial({ roughness: 0.8, emissive: 0xffffff, emissiveIntensity: 0.26 });
    const write = (date?: string) => {
      paint.map?.dispose();
      paint.map = paintFace(event, date);
      paint.emissiveMap = paint.map;
      paint.needsUpdate = true;
    };
    write();
    const face = new Mesh(paper, paint);
    face.position.set(middle, 0, FACE);
    face.receiveShadow = true;
    const knob = made(ball, gold, [LONG / 2 - 0.22, 0, FACE + 0.03]);
    knob.visible = false;
    const frame = new Group();
    for (const side of [-1, 1]) {
      frame.add(made(flat, gold, [middle, side * 0.335, FACE]), made(upright, gold, [middle + side * (SIGN.wide / 2 + 0.055), 0, FACE]));
    }
    frame.visible = false;
    const group = new Group();
    group.add(made(arrow, woods[i % woods.length]), face, knob, frame, made(nail, iron, [-LONG / 2 + 0.22, 0.22, FACE - 0.01]));
    group.rotation.z = LEANS[i % LEANS.length];
    return { group, knob, frame, from: 0, gone: 1, showDate: write };
  };
}

// ---------------------------------------------------------------- the signpost

/** A dark sign with one drawing, at the end of the post where the oldest or the newest board hangs. */
function endSign(icon: string, y: number): Group {
  const wide = 0.62;
  const tall = 0.52;
  const pen = penOf(256, Math.round((256 * tall) / wide));
  const { width, height } = pen.canvas;
  pen.fillStyle = INK;
  pen.fillRect(0, 0, width, height);
  drawIcon(pen, icon, { left: (width - height * 0.8) / 2, top: height * 0.1, size: height * 0.8, ink: "#fffaf0" });
  const picture = pictureOf(pen);
  const face = new Mesh(new PlaneGeometry(wide, tall), new MeshStandardMaterial({ map: picture, roughness: 0.85, emissive: 0xffffff, emissiveMap: picture, emissiveIntensity: 0.28 }));
  face.position.z = 0.06;
  const sign = new Group();
  sign.add(made(new BoxGeometry(wide + 0.14, tall + 0.12, 0.09), worn("wood", 0x6d4a2c)), face);
  sign.position.y = y;
  return sign;
}

function makeSignpost(bronze: MeshStandardMaterial): Group {
  const signpost = new Group();
  signpost.add(
    post(ROOM + 2, [0, -0.4, -0.16], { thick: 0.21, colour: 0x8a6040 }),
    made(turned([[0, 0], [0.27, 0], [0.25, 0.08], [0.12, 0.16], [0.2, 0.3], [0.16, 0.46], [0, 0.52]], 32), bronze, [0, ROOM + 1.56, -0.16]),
    lashing([0, ROOM + 0.7, -0.16], 0.235, 4),
    endSign(LONG_AGO, ROOM + 1.1),
    endSign(NEW, 0.5),
  );
  const greys = [0x8d8474, 0x9a9182, 0x7d766a].map((color) => new MeshStandardMaterial({ color, roughness: 0.95 }));
  [0.4, 1.6, 2.7, 3.9, 5.1].forEach((angle, i) => {
    const shape = new IcosahedronGeometry(0.28 + (i % 3) * 0.06, 2).scale(1.2, 0.7, 1);
    const rock = made(shape, greys[i % 3], [Math.cos(angle) * 0.5, -0.02, Math.sin(angle) * 0.36 - 0.25]);
    rock.rotation.y = angle * 3;
    signpost.add(rock);
  });
  return signpost;
}

// ---------------------------------------------------------------- an hourglass beside the post

const HOURGLASS_SECONDS = 90;

/** {@code run(0 to 1)} sets how much of the sand has fallen; {@code thick} is the width of the falling thread. */
function makeHourglass(bronze: MeshStandardMaterial) {
  const sand = new MeshStandardMaterial({ color: 0xd9a75c, roughness: 0.95 });
  const upper = made(new ConeGeometry(0.47, 0.62, 32).rotateX(Math.PI), sand);
  const lower = made(new ConeGeometry(0.5, 0.42, 32), sand);
  const thread = made(new CylinderGeometry(0.013, 0.013, 0.95, 8), sand, [0, 0.72, 0]);
  const outline: [number, number][] = [
    [0.02, 0], [0.44, 0.02], [0.56, 0.22], [0.54, 0.52], [0.34, 0.84], [0.05, 1.04], [0.34, 1.24], [0.54, 1.56], [0.56, 1.86], [0.44, 2.06], [0.02, 2.08],
  ];
  const bulb = made(turned(outline, 44), glass(), [0, 0.16, 0]);
  bulb.castShadow = false;
  bulb.renderOrder = 3;
  const hourglass = new Group();
  hourglass.add(
    bulb, upper, lower, thread,
    madeMany(turned([[0, -0.07], [0.72, -0.07], [0.76, 0], [0.72, 0.07], [0, 0.07]], 44), worn("wood", 0x8a5a34), [[0, 0.07, 0], [0, 2.32, 0]]),
    madeMany(turned([[0, 0], [0.06, 0], [0.04, 0.3], [0.065, 1.1], [0.04, 1.9], [0.06, 2.2], [0, 2.2]], 16), bronze, [0, 1, 2, 3].map((i) => {
      const turn = (i * Math.PI) / 2 + 0.7;
      return [Math.cos(turn) * 0.6, 0.1, Math.sin(turn) * 0.6];
    })),
  );
  hourglass.position.set(4.35, -0.02, 0.75);
  hourglass.scale.setScalar(0.92);
  return {
    hourglass,
    run(fallen: number, thick: number) {
      const left = 1 - fallen * 0.75;
      const heap = 0.35 + fallen * 0.85;
      upper.scale.setScalar(left);
      upper.position.y = 1.24 + 0.31 * left;
      lower.scale.set(0.55 + fallen * 0.45, heap, 0.55 + fallen * 0.45);
      lower.position.y = 0.2 + 0.21 * heap;
      thread.scale.set(thick, 1, thick);
    },
  };
}

// ---------------------------------------------------------------- the scene

const MOVE_SECONDS = 0.5;
/** How long the learner looks at the answer before going on. */
const LOOK_MS = { wrong: 700, solved: 3400, solvedCalm: 1200 };
/** The upright plane in which a finger drags. */
const DRAG_PLANE = new Plane(new Vector3(0, 0, 1), -0.2);
/** A held board comes this much nearer. */
const HELD_Z = 0.45;

export const openTimeOrder: OpenScene<TimeOrderLevel, TimeOrderWork, TimeOrderFeedback> = ({ box, level, tries, isSolved: wasSolved, calm, light, sky, onChange }) => {
  const count = level.events.length;
  const bronze = worn("bronze", 0xc08c46);
  const signpost = makeSignpost(bronze);
  /** In the level's own order; {@code order} says where each of them hangs. */
  const boards = level.events.map(boardMaker());
  signpost.add(...boards.map(({ group }) => group));
  const { hourglass, run } = makeHourglass(bronze);

  /** There is no room for the hourglass on a phone held upright. */
  function view(tall: number): View {
    const isTall = tall > 0.45;
    hourglass.visible = !isTall;
    const across = isTall ? 2.85 : 5.4;
    return {
      corners: [-across, across].flatMap((x) => [new Vector3(x, 0.2, 1), new Vector3(x, ROOM + 1.75, 0)]),
      middle: new Vector3(0, 3.6, 0),
      direction: new Vector3(-0.1 * (1 - tall), 0.07 + tall * 0.04, 1),
    };
  }

  const stage = makeStage({ box, calm, light, sky, seaLevel: SEA_LEVEL, view, drags: true, centre: new Vector3(0, 3, 0), shadowReach: 11, birdRoom: { low: 9, high: 20 } });
  const { scene, sound } = stage;
  scene.add(signpost, hourglass);

  // ---- what hangs on the post

  let order = level.events.map((_, i) => i);
  let chosen = 0;
  let isSolved = wasSolved;
  let isPlaying = false;
  /** The board under the finger, and how far its middle is from the finger. */
  let held: { board: Board; away: number } | null = null;

  const showFrame = () => boards.forEach(({ frame }, i) => { frame.visible = !isSolved && i === order[chosen]; });

  function hangAtOnce() {
    order.forEach((i, place) => {
      boards[i].from = slotY(place, count);
      boards[i].gone = 1;
    });
  }

  function show(work: TimeOrderWork) {
    if (isSolved) return;
    const hasMoved = work.order.some((i, place) => i !== order[place]);
    const hasChosen = !hasMoved && work.chosen !== chosen;
    order = [...work.order];
    chosen = work.chosen;
    if (hasMoved) {
      for (const board of boards) {
        // The gold balls spoke about the order before.
        board.knob.visible = false;
        board.from = board.group.position.y;
        board.gone = 0;
      }
      sound.note(220, { to: 150, volume: 0.09, lasts: 0.14 });
    }
    if (hasChosen) sound.note(330, { volume: 0.05, lasts: 0.12 });
    showFrame();
  }

  function showResult({ inPlace, dates }: TimeOrderFeedback) {
    order.forEach((i, place) => {
      boards[i].knob.visible = isSolved || Boolean(inPlace?.[place]);
      if (isSolved && dates) boards[i].showDate(dates[place]);
    });
    showFrame();
  }

  // ---- movement

  const moveSeconds = calm ? 0.01 : MOVE_SECONDS;
  stage.onMove((seconds, clock) => {
    order.forEach((i, place) => {
      const board = boards[i];
      if (held?.board === board) return;
      board.gone = Math.min(1, board.gone + seconds / moveSeconds);
      const way = ease(board.gone);
      const arc = Math.sin(way * Math.PI) * (place === chosen ? 0.55 : 0.12);
      board.group.position.set(0, MathUtils.lerp(board.from, slotY(place, count), way), 0.06 + arc);
      if (!calm) board.group.rotation.x = Math.sin(clock * 1.3 + place * 1.9) * 0.006;
    });
    if (calm) run(0.4, 1);
    else run((clock / HOURGLASS_SECONDS) % 1, 1 + Math.sin(clock * 40) * 0.15);
  });

  // ---- touch

  function takeBoard(event: PointerEvent) {
    const canTake = event.button === 0 && !isSolved && !isPlaying && !held;
    const touched = canTake && stage.touched(event, boards.map(({ group }) => group));
    const finger = touched && stage.pointOn(event, DRAG_PLANE);
    if (!touched || !finger) return;
    const board = boards.find(({ group }) => group === touched.thing)!;
    const place = order.indexOf(boards.indexOf(board));
    held = { board, away: board.group.position.y - finger.y };
    box.setPointerCapture(event.pointerId);
    if (place !== chosen) onChange({ order, chosen: place });
  }

  function dragBoard(event: PointerEvent) {
    const finger = held && stage.pointOn(event, DRAG_PLANE);
    if (!held || !finger) return;
    const y = MathUtils.clamp(finger.y + held.away, slotY(count - 1, count) - 0.3, slotY(0, count) + 0.3);
    held.board.group.position.set(0, y, HELD_Z);
    const from = order.indexOf(boards.indexOf(held.board));
    const to = placeAt(y, count);
    if (from !== to) onChange({ order: moved(order, from, to), chosen: to });
  }

  function letGo() {
    if (!held) return;
    held.board.from = held.board.group.position.y;
    held.board.gone = 0;
    held = null;
    sound.thud();
  }
  box.addEventListener("pointerdown", takeBoard);
  box.addEventListener("pointermove", dragBoard);
  box.addEventListener("pointerup", letGo);
  box.addEventListener("pointercancel", letGo);

  makeBeach(stage, {
    radius: 8.2,
    isClear: (x, z) => Math.abs(x) < 3 && z > -1.4,
    palms: [[-6.9, -3.2, 9.4, 2.7], [7.2, -3.8, 8.6, 0.3], [-5.6, -5.4, 7.2, 3.5]],
    lanterns: [{ x: -3.5, z: 1.5, scale: 1.8, strength: 1.5 }, { x: 2.9, z: 1.7, scale: 1.8, strength: 1.5 }],
    children: [{ look: "boy", x: -4.3, z: -0.3, scale: 2.35, facing: 0.45 }, { look: "girl", x: 5, z: -1, scale: 2.3, facing: -0.45 }],
    crab: { left: -4.6, right: 4, z: 2.9, scale: 1.1 },
    butterfly: { places: [[0, ROOM + 2.14, -0.1], [4.35, 2.26, 0.75], [-3.5, 1.2, 1.5]], scale: 0.9 },
  });
  const lastTry = tries.at(-1);
  if (lastTry) {
    order = [...lastTry.work.order];
    chosen = lastTry.work.chosen ?? 0;
    showResult(lastTry.feedback);
  }
  hangAtOnce();
  showFrame();
  stage.start();

  return {
    show,
    async play({ solved, feedback }, work) {
      letGo();
      show(work);
      isSolved = solved;
      showResult(feedback);
      if (!solved) {
        sound.miss();
        isPlaying = true;
        await stage.wait(LOOK_MS.wrong);
        isPlaying = false;
        return;
      }
      stage.cheer(new Vector3(0, ROOM + 1.4, 0.6), { up: 8, wide: 4.2, size: 0.17 });
      await stage.wait(calm ? LOOK_MS.solvedCalm : LOOK_MS.solved);
    },
    setSky: stage.setSky,
    setSound: (isOn) => sound.turn(isOn),
    dispose() {
      box.removeEventListener("pointerdown", takeBoard);
      box.removeEventListener("pointermove", dragBoard);
      box.removeEventListener("pointerup", letGo);
      box.removeEventListener("pointercancel", letGo);
      stage.dispose();
    },
  };
};
