import {
  BoxGeometry, CircleGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Plane, SphereGeometry, TorusGeometry, Vector3,
} from "three";
import { makeBeach, SEA_LEVEL } from "../beach";
import { ease, made, madeMany, type Spot, turned, type Uniform } from "../common";
import { glass, juice, surfaceHeight } from "../glass";
import type { FractionPourFeedback, FractionPourLevel, FractionPourWork } from "../levels";
import { label } from "../signs";
import { makeStage, type View } from "../stage";
import type { OpenScene, Sky } from "../types";
import { worn } from "../worn";

/*
 * Fraction pour: cups of mango juice on a beach stand. The jar and the cups are equally wide, so half a jar of juice is a
 * cup half as high. The scene pours what the learner chooses; the server says whether the jar is right.
 */

// ---------------------------------------------------------------- how much is how high, in metres

/** The top of the table. */
const TABLE = 1.5;
const RADIUS = 0.58;
const WALL = 0.045;
const INSIDE = RADIUS - WALL - 0.012;
/** The glass under the juice. */
const JAR_FOOT = 0.06;
const CUP_FOOT = 0.07;
/** The glass goes on above the last mark. */
const RIM = 0.34;
/** Juice stands this much under the rim at most; more runs over. */
const BRIM = 0.05;

export interface Jar {
  /** How many wholes it holds: 1, or 2 when the line or a cup is above one whole. */
  wholes: number;
  /** One whole is this high, in the jar and in every cup. */
  wholeHigh: number;
}

/** "3/4" is 0.75 and "2" is 2. */
export function amountOf(fraction: string): number {
  const [top, bottom = 1] = fraction.split("/").map(Number);
  return top / bottom;
}

export function jarFor({ target, cups }: Pick<FractionPourLevel, "target" | "cups">): Jar {
  const isAboveOne = Math.max(...[target, ...cups].map(amountOf)) > 1;
  return isAboveOne ? { wholes: 2, wholeHigh: 1.7 } : { wholes: 1, wholeHigh: 2.6 };
}

const highOf = ({ wholes, wholeHigh }: Jar): number => wholes * wholeHigh;

/** How high the juice stands in the jar, and how much of a whole has run over the rim. */
export function juiceIn(jar: Jar, amount: number): { high: number; spilt: number } {
  const fullHigh = highOf(jar) + RIM - JAR_FOOT - BRIM;
  const high = Math.min(amount * jar.wholeHigh, fullHigh);
  return { high, spilt: amount - high / jar.wholeHigh };
}

/** Radians that a pouring cup is tipped. */
const TIPPED = 1.95;

/** Where the foot of a cup is while it pours from one side ({@code side} -1 or 1), seen from the jar's foot. The lip of every cup, low or high, is then over the jar. */
export function pouringPlace(cupHigh: number, jar: Jar, side: number): { x: number; y: number } {
  const away = cupHigh * Math.sin(TIPPED) + 0.18;
  const tallestOfUsual = 1.3;
  return { x: side * away, y: highOf(jar) + 0.62 - Math.max(0, cupHigh - tallestOfUsual) * Math.cos(TIPPED) };
}

// ---------------------------------------------------------------- the stand

const BOARDS = [0x9a6b3f, 0x8b5f38, 0xa57748, 0x93663c, 0x86592f];

function makeTable(): Group {
  const table = new Group();
  BOARDS.forEach((colour, i) => {
    // Each board is cut from another part of the same tree, so the grain does not run on.
    const cut = [i * 3.7, i * 1.3] as const;
    const board = new BoxGeometry(9.4 + (i % 2) * 0.12, 0.13, 0.62).translate(cut[0], cut[1], 0);
    table.add(made(board, worn("wood", colour), [(i % 2) * 0.07 - cut[0], TABLE - 0.065 - cut[1], (i - 2) * 0.64]));
  });
  const wood = worn("wood", 0x9a6b3f);
  const leg = new CylinderGeometry(0.11, 0.14, TABLE + 0.4, 14);
  const legPaint = worn("wood", 0x6d4a2c, "y");
  for (const x of [-4.1, 4.1]) {
    for (const z of [-1.2, 1.2]) table.add(made(leg, legPaint, [x, TABLE / 2 - 0.3, z]));
    table.add(made(new BoxGeometry(0.13, 0.16, 2.7), wood, [x, TABLE - 0.22, 0]));
  }
  table.add(made(new BoxGeometry(8.6, 0.16, 0.1), wood, [0, TABLE - 0.24, 1.42]));
  return table;
}

const CRATE_BOARD = 0.235;

/** Boards that lift the jar above the cups on a phone held upright. */
function makeCrate(boards: number): Group {
  const crate = new Group();
  const board = new BoxGeometry(1.7, 0.21, 1.6);
  const paints = [0xa57748, 0x8b5f38, 0x9a6b3f].map((colour) => worn("wood", colour));
  for (let i = 0; i < boards; i++) crate.add(made(board, paints[i % paints.length], [0, 0.12 + i * CRATE_BOARD, 0]));
  crate.position.set(0, TABLE, -0.55);
  return crate;
}

/** What the juice is made of. Orange, green on one side, with a blush where the sun was. */
function makeMango(x: number, z: number, turn: number, size = 1): Group {
  const fruit = new SphereGeometry(0.27, 28, 20).scale(1.3, 0.92, 0.95);
  const corners = fruit.attributes.position;
  const ripe = new Color(0xd2500a);
  const green = new Color(0x5f7d14);
  const blush = new Color(0x9c1c0c);
  const colour = new Color();
  const colours: number[] = [];
  for (let i = 0; i < corners.count; i++) {
    const cx = corners.getX(i);
    const cy = corners.getY(i);
    const cz = corners.getZ(i);
    corners.setY(i, cy + cx * cx * 0.35);
    colour.copy(ripe).lerp(green, MathUtils.smoothstep(-cx, -0.05, 0.4)).lerp(blush, MathUtils.smoothstep(cy + cz * 0.4, 0.05, 0.35) * 0.7).multiplyScalar(0.82 + Math.random() * 0.1);
    colours.push(colour.r, colour.g, colour.b);
  }
  fruit.setAttribute("color", new Float32BufferAttribute(colours, 3));
  fruit.computeVertexNormals();

  const mango = new Group();
  const stalk = made(new CylinderGeometry(0.018, 0.026, 0.12, 7), worn("wood", 0x6d4a2c, "y"), [-0.36, 0.06, 0]);
  stalk.rotation.z = 1.1;
  mango.add(made(fruit, new MeshStandardMaterial({ vertexColors: true, roughness: 0.38 })), stalk);
  mango.position.set(x, TABLE + 0.23 * size, z);
  mango.rotation.y = turn;
  mango.scale.setScalar(size);
  return mango;
}

// ---------------------------------------------------------------- glass and juice

const MANGO = 0xf07000;
const MANGO_TOP = 0xf59000;
/** How much light there is to shine through the juice. */
const JUICE_GLOW: Record<Sky, number> = { sunset: 0.9, day: 1, night: 0.32, rain: 0.62 };

/** A round glass, open at the top. */
const vessel = (high: number) =>
  turned([[0, 0], [RADIUS - 0.04, 0], [RADIUS, 0.04], [RADIUS, high - 0.03], [RADIUS + 0.035, high], [RADIUS + 0.01, high + 0.03], [RADIUS - WALL, high], [RADIUS - WALL, 0.07], [0, 0.06]], 56);

function glassOf(high: number, paint: MeshStandardMaterial): Mesh {
  const shell = made(vessel(high), paint);
  shell.castShadow = false;
  shell.renderOrder = 3;
  return shell;
}

/** The bronze tap that juice is poured out of, at the foot of the jar. */
function makeTap(): Group {
  const bronze = worn("bronze", 0xb08140);
  const tap = new Group();
  tap.add(
    made(new CylinderGeometry(0.055, 0.07, 0.26, 16).rotateX(Math.PI / 2), bronze, [0, 0, 0.1]),
    made(new CylinderGeometry(0.045, 0.05, 0.14, 14), bronze, [0, -0.06, 0.22]),
    made(new CylinderGeometry(0.022, 0.022, 0.13, 10), bronze, [0, 0.1, 0.14]),
    made(new BoxGeometry(0.2, 0.035, 0.05), bronze, [0, 0.17, 0.14]),
  );
  tap.position.set(0, 0.22, RADIUS);
  return tap;
}

/** The red line round the jar with its fraction on a wooden sign. */
function makeTargetLine(target: string, jar: Jar): Group {
  const y = amountOf(target) * jar.wholeHigh + JAR_FOOT;
  const red = new MeshStandardMaterial({ color: 0xd3271a, roughness: 0.5, emissive: 0xd3271a, emissiveIntensity: 0.35 });
  const signTall = 0.78;
  // A very low line keeps its place; only its sign stays above the table.
  const signY = Math.max(y, signTall / 2 + 0.03);
  const tag = label(target, { wide: 0.56, tall: 0.74 });
  tag.position.set(RADIUS + 0.4, signY, 0.12);
  const line = new Group();
  line.add(made(new TorusGeometry(RADIUS + 0.015, 0.028, 10, 64).rotateX(Math.PI / 2), red, [0, y, 0]), tag, made(new BoxGeometry(0.6, signTall, 0.04), worn("wood", 0x9a6b3f), [RADIUS + 0.4, signY, 0.09]));
  return line;
}

/** In a jar for two wholes, a thin white ring with a 1 says where one whole ends. */
function makeOneWholeMark(jar: Jar): Group {
  const y = jar.wholeHigh + JAR_FOOT;
  const tag = label("1", { wide: 0.3, tall: 0.36, hasGrain: false });
  tag.position.set(-RADIUS - 0.21, y, 0.12);
  const mark = new Group();
  mark.add(made(new TorusGeometry(RADIUS + 0.008, 0.014, 8, 64).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), [0, y, 0]), tag);
  return mark;
}

/** White marks at the left of the jar that cut each whole into equal parts: a hint. */
function makeMarks(partsInWhole: number, jar: Jar): Mesh {
  const arc = new TorusGeometry(RADIUS + 0.006, 0.01, 6, 24, 1.5).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 - 0.05);
  const spots = Array.from({ length: partsInWhole * jar.wholes }, (_, i): Spot => [0, ((i + 1) / partsInWhole) * jar.wholeHigh + JAR_FOOT, 0]);
  const marks = madeMany(arc, new MeshBasicMaterial({ color: 0xffffff }), spots);
  marks.castShadow = false;
  return marks;
}

/** Where juice runs down the outside of a jar that is too full, in radians round it, and how much of the way down each drip comes. */
const DRIPS = [{ turn: 0.5, long: 1 }, { turn: 1.1, long: 0.45 }, { turn: 1.45, long: 0.8 }, { turn: 2.15, long: 0.3 }, { turn: 2.6, long: 1 }, { turn: 3.4, long: 0.7 }];

interface JarFigure {
  figure: Group;
  tap: Group;
  setAmount(amount: number): void;
  /** Tilts the top of the juice a little, in radians. */
  rock(tilt: number): void;
}

function makeJar(jar: Jar, target: string, glow: Uniform<number>): JarFigure {
  const rimY = highOf(jar) + RIM;
  const orange = juice(MANGO, { glow });
  const topPaint = juice(MANGO_TOP, { glow });
  const body = made(new CylinderGeometry(INSIDE, INSIDE, 1, 48, 1, true).translate(0, 0.5, 0), orange);
  body.receiveShadow = false;
  body.position.y = JAR_FOOT;
  const top = made(new CircleGeometry(INSIDE, 48).rotateX(-Math.PI / 2), topPaint);

  // What runs over: drips down the outside and a puddle round the foot.
  const drip = new CylinderGeometry(0.014, 0.03, 1, 10).translate(0, -0.5, 0);
  const drips = DRIPS.map(({ turn, long }) => ({ long, run: made(drip, orange, [Math.cos(turn) * (RADIUS + 0.025), rimY, Math.sin(turn) * (RADIUS + 0.025)]) }));
  const puddle = made(new CylinderGeometry(1, 1, 0.02, 48), topPaint, [0, 0.01, 0]);

  const tap = makeTap();
  const figure = new Group();
  figure.add(body, top, ...drips.map(({ run }) => run), puddle, glassOf(rimY, glass()), tap, makeTargetLine(target, jar));
  if (jar.wholes > 1) figure.add(makeOneWholeMark(jar));
  return {
    figure,
    tap,
    setAmount(amount) {
      const { high, spilt } = juiceIn(jar, amount);
      const isEmpty = amount < 0.001;
      body.visible = !isEmpty;
      top.visible = !isEmpty;
      body.scale.y = Math.max(0.001, high);
      top.position.y = JAR_FOOT + high;
      const share = Math.min(1, spilt * 6);
      puddle.visible = share > 0.01;
      puddle.scale.set(RADIUS + share * 0.22, 1, RADIUS + share * 0.22);
      for (const { long, run } of drips) {
        run.visible = puddle.visible;
        run.scale.y = Math.max(0.001, share * long * rimY);
      }
    },
    rock: (tilt) => { top.rotation.x = tilt; },
  };
}

// ---------------------------------------------------------------- cups

interface Cup {
  /** Its fraction, which is also the name of its figure. */
  name: string;
  amount: number;
  high: number;
  figure: Group;
  /** Glass and juice, which tip over; the sign does not. */
  body: Group;
  tag: Mesh;
  home: Vector3;
  /** Shows {@code share} of the juice, with a level top however the cup is tipped. */
  fill(share: number): void;
}

function makeCup(name: string, jar: Jar, cupGlass: MeshStandardMaterial, glow: Uniform<number>): Cup {
  const amount = amountOf(name);
  const high = amount * jar.wholeHigh;
  const surface = new Plane(new Vector3(0, -1, 0), 0);
  const side = juice(MANGO, { surface, glow });
  const inside = made(new CylinderGeometry(INSIDE, INSIDE, high - 0.01, 40).translate(0, high / 2, 0), [side, juice(MANGO_TOP, { surface, glow }), side], [0, CUP_FOOT, 0]);
  inside.receiveShadow = false;
  const body = new Group();
  body.add(inside, glassOf(high + 0.16, cupGlass));

  const isLow = high < 0.5;
  const tag = label(name, { wide: 0.46, tall: 0.58, hasGrain: false });
  // The sign of a low cup leans against it.
  tag.position.set(0, isLow ? 0.26 : Math.min(high * 0.5, 0.55) + 0.05, RADIUS + (isLow ? 0.16 : 0.05));
  tag.rotation.x = isLow ? -0.25 : 0;
  const figure = new Group();
  figure.name = name;
  figure.add(body, tag);

  const room = { radius: INSIDE, bottom: CUP_FOOT, high: high - 0.01 };
  const farAbove = 99;
  function fill(share: number) {
    inside.visible = share > 0.01;
    surface.constant = farAbove;
    if (share > 0.995 || !inside.visible) return;
    body.updateWorldMatrix(true, false);
    surface.constant = surfaceHeight(body, room, share);
  }
  fill(1);
  return { name, amount, high, figure, body, tag, home: new Vector3(), fill };
}

/** Where cup number {@code i} stands: in a row before the jar, or at both sides of it. */
function homeOf(i: number, count: number, isStacked: boolean): Spot {
  if (isStacked) return [(i - (count - 1) / 2) * 1.36, TABLE, 1.02];
  const atLeft = Math.ceil(count / 2);
  return [i < atLeft ? -1.75 - (atLeft - 1 - i) * 1.38 : 1.95 + (i - atLeft) * 1.38, TABLE, 0.15];
}

// ---------------------------------------------------------------- the scene

const POUR_SECONDS = { full: 1.9, calm: 0.5 };
const EMPTY_SECONDS = { full: 1.1, calm: 0.4 };
/** How long the learner looks at the answer before going on. */
const LOOK_MS = { wrong: 700, solved: 3400, solvedCalm: 1200 };

interface Pouring {
  /** The cup that is poured into the jar, or null when juice runs out of the tap. */
  cup: Cup | null;
  from: number;
  to: number;
  seconds: number;
  lasts: number;
  hasSounded: boolean;
}

export const openFractionPour: OpenScene<FractionPourLevel, FractionPourWork, FractionPourFeedback> = ({ box, level, tries, isSolved: wasSolved, calm, light, sky, onChange }) => {
  const jar = jarFor(level);
  const glow: Uniform<number> = { value: JUICE_GLOW[sky] };
  const jarFigure = makeJar(jar, level.target, glow);
  const cupGlass = glass(0xe8f4f2, { clear: 0.06, edge: 0.5 });
  const cups = level.cups.map((name) => makeCup(name, jar, cupGlass, glow));
  const tallest = Math.max(...cups.map(({ high }) => high));
  const crateBoards = Math.max(3, Math.ceil((tallest - 0.58) / CRATE_BOARD));
  const crate = makeCrate(crateBoards);
  const bowl = made(turned([[0, 0], [0.2, 0.01], [0.34, 0.14], [0.38, 0.28], [0.345, 0.28], [0.31, 0.16], [0.18, 0.05], [0, 0.04]], 36), worn("wood", 0x7a4f2b));
  const fruits = [makeMango(-3.95, -0.75, 0.5), makeMango(-3.45, -1.05, 2.2, 0.92), makeMango(3.9, -0.95, -0.8)];
  const stream = made(new CylinderGeometry(0.045, 0.03, 1, 12, 6).translate(0, -0.5, 0), juice(MANGO, { glow }));
  stream.visible = false;

  let poured: string[] = [];
  let pouring: Pouring | null = null;
  let isSolved = wasSolved;
  let isPlaying = false;

  /** On a phone held upright the jar stands on a crate behind the cups; otherwise the cups stand at both sides of it. */
  function view(tall: number): View {
    const isStacked = tall > 0.45;
    crate.visible = isStacked;
    for (const fruit of fruits) fruit.visible = !isStacked;
    jarFigure.figure.position.set(0, TABLE + (isStacked ? crateBoards * CRATE_BOARD + 0.015 : 0), isStacked ? -0.55 : 0);
    bowl.position.set(0, TABLE, isStacked ? 0.42 : RADIUS + 0.42);
    cups.forEach((cup, i) => {
      cup.home.set(...homeOf(i, cups.length, isStacked));
      if (pouring?.cup !== cup) cup.figure.position.copy(cup.home);
    });

    const across = isStacked ? 3.1 : Math.max(3.2, cups.length * 0.78 + 1.15);
    const roomToPour = Math.max(1.55, tallest * 0.5 + 0.9);
    return {
      corners: [
        ...[-across, across].flatMap((x) => [new Vector3(x, TABLE - 0.9, 1.2), new Vector3(x, 2.6, 0)]),
        new Vector3(0, jarFigure.figure.position.y + highOf(jar) + roomToPour, 0),
      ],
      middle: new Vector3(0, isStacked ? 2.75 : 2.7, 0),
      direction: new Vector3(-0.1, 0.17 + tall * 0.1, 1),
    };
  }

  const stage = makeStage({ box, calm, light, sky, seaLevel: SEA_LEVEL, view, centre: new Vector3(0, 1.5, 0), shadowReach: 9, birdRoom: { low: 7, high: 17 } });
  const { scene, sound, spray } = stage;
  stage.renderer.localClippingEnabled = true; // for the juice in a tipped cup
  scene.add(makeTable(), crate, bowl, stream, jarFigure.figure, ...fruits, ...cups.map(({ figure }) => figure));

  // ---- the juice in the jar

  const amountIn = (names: string[]) => names.reduce((sum, name) => sum + amountOf(name), 0);

  let marks: Mesh | null = null;
  function showHint(feedback?: FractionPourFeedback) {
    if (marks || !feedback?.hint) return;
    marks = makeMarks(feedback.hint.count, jar);
    jarFigure.figure.add(marks);
  }

  function show({ cups: wanted }: FractionPourWork) {
    const shared = Math.min(poured.length, wanted.length);
    const hasSameStart = wanted.slice(0, shared).every((name, i) => name === poured[i]);
    const change = wanted.length - poured.length;
    if (isSolved || (hasSameStart && change === 0)) return;

    finishPouring();
    const from = amountIn(poured);
    const to = amountIn(wanted);
    const cup = cups.find(({ name }) => name === wanted.at(-1)) ?? null;
    poured = [...wanted];
    if (hasSameStart && change === 1 && cup) {
      pouring = { cup, from, to, seconds: 0, lasts: calm ? POUR_SECONDS.calm : POUR_SECONDS.full, hasSounded: false };
    } else if (hasSameStart && change === -1) {
      pouring = { cup: null, from, to, seconds: 0, lasts: calm ? EMPTY_SECONDS.calm : EMPTY_SECONDS.full, hasSounded: true };
      sound.rush({ pitch: 900, volume: 0.14, lasts: pouring.lasts, type: "bandpass" });
    } else {
      jarFigure.setAmount(to);
    }
  }

  /** Puts everything where it is after the pouring that is going on, if there is one. */
  function finishPouring() {
    if (!pouring) return;
    const { cup, to } = pouring;
    pouring = null;
    stream.visible = false;
    jarFigure.setAmount(to);
    if (!cup) return;
    cup.figure.position.copy(cup.home);
    cup.body.position.y = 0;
    cup.body.rotation.z = 0;
    cup.tag.visible = true;
    cup.fill(1);
    sound.note(520, { volume: 0.05, lasts: 0.2 });
  }

  // ---- movement

  function drawStream(from: Vector3, toY: number, thick: number) {
    stream.visible = toY < from.y;
    stream.position.copy(from);
    stream.scale.set(thick, from.y - toY, thick);
  }

  function runOutOfTap({ from, to }: Pouring, share: number) {
    const mouth = jarFigure.tap.getWorldPosition(new Vector3()).add(new Vector3(0, -0.12, 0.22));
    jarFigure.setAmount(MathUtils.lerp(from, to, ease(share)));
    drawStream(mouth, bowl.position.y + 0.1, 1.1);
  }

  /** The cup goes over the jar, tips, runs empty, comes back and is full again. */
  function pourCup(cup: Cup, one: Pouring, share: number, clock: number) {
    const foot = jarFigure.figure.position;
    const side = cup.home.x < 0 ? -1 : 1;
    const over = pouringPlace(cup.high, jar, side);
    const raised = ease(share / 0.28) * (1 - ease((share - 0.78) / 0.22));
    const tipped = ease((share - 0.24) / 0.16) * (1 - ease((share - 0.7) / 0.12));
    const gone = ease((share - 0.34) / 0.38);
    const refilled = ease((share - 0.84) / 0.16);

    cup.figure.position.lerpVectors(cup.home, new Vector3(over.x, foot.y + over.y, foot.z), raised);
    cup.figure.position.y += Math.sin(raised * Math.PI) * 0.45;
    cup.body.rotation.z = side * tipped * TIPPED;
    cup.body.position.y = tipped * RADIUS * 0.4;
    cup.tag.visible = raised < 0.05;
    cup.fill(share < 0.8 ? 1 - gone : refilled);
    const amount = MathUtils.lerp(one.from, one.to, gone);
    jarFigure.setAmount(amount);

    const isRunning = gone > 0.02 && gone < 0.97;
    if (!isRunning) {
      stream.visible = false;
      return;
    }
    const lip = cup.body.localToWorld(new Vector3(-side * RADIUS, cup.high + 0.16, 0));
    lip.x = MathUtils.clamp(lip.x, -RADIUS * 0.6, RADIUS * 0.6);
    const { high, spilt } = juiceIn(jar, amount);
    const landsAt = foot.y + JAR_FOOT + high;
    drawStream(lip, landsAt, 1 + Math.sin(clock * 31) * 0.12);
    if (!calm && Math.random() < 0.4) spray.burst(new Vector3(lip.x, landsAt, lip.z), 2, { colour: 0xffb648, up: 1, wide: 0.7, size: 0.07, seconds: 0.35, falls: 9, thick: 0.9 });
    if (!calm && spilt > 0) spray.burst(new Vector3(0, foot.y + highOf(jar) + RIM, foot.z + RADIUS), 1, { colour: 0xffa030, up: 0.8, wide: 1.4, size: 0.1, seconds: 0.7, falls: 9, thick: 0.9 });
    if (one.hasSounded) return;
    one.hasSounded = true;
    sound.rush({ pitch: 1300, volume: 0.16, lasts: 0.8, type: "bandpass" });
  }

  stage.onMove((seconds, clock) => {
    if (!calm) jarFigure.rock(Math.sin(clock * 2.1) * 0.006 + (pouring ? Math.sin(clock * 17) * 0.02 : 0));
    if (!pouring) return;
    pouring.seconds += seconds;
    const share = Math.min(1, pouring.seconds / pouring.lasts);
    if (share === 1) finishPouring();
    else if (pouring.cup) pourCup(pouring.cup, pouring, share, clock);
    else runOutOfTap(pouring, share);
  });

  // ---- touch

  function takeCup(event: MouseEvent) {
    if (isSolved || isPlaying || pouring) return;
    // The jar is asked too, so that a cup behind it is not taken through the glass.
    const touched = stage.touched(event, [jarFigure.figure, ...cups.map(({ figure }) => figure)]);
    if (!touched || touched.thing === jarFigure.figure) return;
    // Whether another cup may go in is for the page to say.
    onChange({ cups: [...poured, touched.thing.name] });
  }
  box.addEventListener("click", takeCup);

  makeBeach(stage, {
    radius: 7.5,
    isClear: (x, z) => Math.abs(x) < 4.6 && z > -2,
    palms: [[-6.4, -3.6, 8.6, 2.4], [6.6, -3.2, 7.4, 0.4], [-7.6, -1.4, 6.2, 3.3]],
    lanterns: [{ x: -4.25, y: TABLE, z: 0.85, scale: 1.15 }, { x: 4.3, y: TABLE, z: 0.7, scale: 1.15 }],
    children: [{ look: "girl", x: -2.9, z: -2.1, scale: 2.15, facing: 0.35 }, { look: "boy", x: 2.8, z: -2.2, scale: 2.2, facing: -0.3 }],
    crab: { left: -4.6, right: 4.6, z: 2.5, scale: 1.1 },
    butterfly: { places: [[-3.6, TABLE + 0.62, -0.9], [3.9, TABLE + 0.6, -0.95], [-4.3, TABLE + 0.85, 0.85], [1.2, 4.6, -1]], scale: 0.8 },
  });

  poured = [...(tries.at(-1)?.work.cups ?? [])];
  jarFigure.setAmount(amountIn(poured));
  tries.forEach(({ feedback }) => showHint(feedback));
  stage.start();

  return {
    show,
    async play({ solved, feedback }, work) {
      isPlaying = true;
      show(work);
      if (pouring) await stage.wait((pouring.lasts - pouring.seconds) * 1000);
      finishPouring();
      isPlaying = false;
      if (solved) {
        isSolved = true;
        stage.cheer(new Vector3(0, jarFigure.figure.position.y + highOf(jar) + 0.5, 0.3), { up: 7, wide: 3.4, size: 0.13 });
        await stage.wait(calm ? LOOK_MS.solvedCalm : LOOK_MS.solved);
        return;
      }
      showHint(feedback);
      if (feedback.result === "more") return;
      sound.miss();
      await stage.wait(LOOK_MS.wrong);
    },
    setSky(name) {
      stage.setSky(name);
      glow.value = JUICE_GLOW[name];
    },
    setSound: (isOn) => sound.turn(isOn),
    dispose() {
      box.removeEventListener("click", takeCup);
      stage.dispose();
    },
  };
};
