import {
  ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, MathUtils, type Mesh, MeshStandardMaterial, Object3D, Shape, SphereGeometry, TorusGeometry, Vector3,
} from "three";
import { makeBeach, SEA_LEVEL } from "../beach";
import { ease, freeTree, made, randomAt, type Spot, turned } from "../common";
import type { BalanceScaleFeedback, BalanceScaleLevel, BalanceScaleWork, Pan } from "../levels";
import { label } from "../signs";
import { makeStage, type View } from "../stage";
import type { OpenScene } from "../types";
import { plank, post } from "../woodwork";
import { worn } from "../worn";

/*
 * Balance the scale: sacks of a secret weight and irons of weight 1 on a bronze scale. The scene never knows what a sack
 * weighs: which side is down, and what each side would weigh with a wrong guess, comes from the server.
 */

type SideName = "left" | "right";
type Kind = keyof Pan;
const SIDES: SideName[] = ["left", "right"];
const KINDS: Kind[] = ["sacks", "ones"];

// ---------------------------------------------------------------- what the sign says

/** 2x + 3, as in class. */
export function written({ sacks, ones }: Pan): string {
  const unknown = sacks > 1 ? `${sacks}x` : "x";
  if (!sacks) return String(ones);
  return ones ? `${unknown} + ${ones}` : unknown;
}
export const equation = ({ left, right, tips }: Pick<BalanceScaleWork, SideName | "tips">): string => `${written(left)} ${tips ? "≠" : "="} ${written(right)}`;

// ---------------------------------------------------------------- where everything is, in metres

/** From the middle of the beam to a pan's hook, from the hook down to the pan, and the pan's radius. */
const ARM = 2.35;
const HANG = 3;
const PAN = 1.42;
const PIVOT = 5.35;
const BEAM = new Vector3(0, PIVOT + 0.28, -0.05);
const BASKET = new Vector3(2.75, 0.55, 1.75);

/** Things lie on the pan a little under its rim. */
const PAN_FLOOR = -0.07;
const SACK_GAP = 0.78;
const FOUR_SACKS_GAP = 0.7;
const IRON = { gap: 0.37, rowGap: 0.42, inRow: 5, high: 0.27 };
/** The front row and the row behind it. */
const ON_THE_PAN = IRON.inRow * 2;

/** Irons that find no more room are piled on the back row: this many lie on top of each other there. */
const pileHigh = (ones: number): number => Math.max(1, Math.ceil((ones - IRON.inRow) / IRON.inRow));

/** Behind a high pile of irons the sacks lie on a shelf, or nobody would see them. It is on both pans, so that it weighs nothing. */
export function shelfHeight({ left, right }: BalanceScaleLevel): number {
  const highest = Math.max(...[left, right].map(({ sacks, ones }) => (sacks ? pileHigh(ones) : 1)));
  return highest > 1 ? (highest - 1) * IRON.high + 0.1 : 0;
}

export function sackSpot(n: number, { sacks, ones }: Pan, shelf = 0): Spot {
  const isBehindIrons = ones > 0 || shelf > 0;
  return [(n - (sacks - 1) / 2) * (sacks > 3 ? FOUR_SACKS_GAP : SACK_GAP), PAN_FLOOR + shelf, isBehindIrons ? -IRON.rowGap : 0];
}

export function ironSpot(n: number, { sacks, ones }: Pan): Spot {
  const place = n % IRON.inRow;
  const front = sacks ? 0.62 : 0.42;
  if (n < ON_THE_PAN) {
    const row = Math.floor(n / IRON.inRow);
    const inThisRow = Math.min(IRON.inRow, ones - row * IRON.inRow);
    return [(place - (inThisRow - 1) / 2) * IRON.gap, PAN_FLOOR, front - row * IRON.rowGap];
  }
  // On top of the back row, each right above another.
  const floor = Math.floor(n / IRON.inRow) - 1;
  return [(place - (IRON.inRow - 1) / 2) * IRON.gap, PAN_FLOOR + floor * IRON.high, front - IRON.rowGap];
}

// ---------------------------------------------------------------- how far the beam leans

const MOST_LEAN = 0.21;
/** The server says which side is heavier, not by how much: the beam then leans as if it were this much. */
const SOME = 3;

/** Radians; above 0 the left side is down. */
export const leanOf = (heavierRight: number): number => MathUtils.clamp(-heavierRight * 0.05, -MOST_LEAN, MOST_LEAN);

// ---------------------------------------------------------------- the scale

const bronzePaint = () => worn("bronze", 0xc08c46);
const brassPaint = () => new MeshStandardMaterial({ color: 0xb98336, metalness: 0.85, roughness: 0.34 });

function makeFoot(): Group {
  const foot = new Group();
  const column = turned([
    [0, 0], [1.05, 0], [1.1, 0.1], [0.92, 0.22], [0.44, 0.34], [0.22, 0.62], [0.15, 1], [0.14, 2], [0.21, 2.2], [0.13, 2.4], [0.11, 4.6], [0.2, 4.8], [0.13, 5], [0.13, PIVOT + 0.1], [0, PIVOT + 0.12],
  ], 56);
  foot.add(made(column, bronzePaint(), [0, 0.28, -0.25]));
  [-0.85, -0.28, 0.29, 0.86].forEach((z, i) => foot.add(plank([3.5, 0.2, 0.55], [0, 0.17, z - 0.25], { seed: i + 1 })));
  for (const x of [-1.4, 1.4]) foot.add(plank([0.26, 0.2, 2.3], [x, -0.03, -0.25], { seed: 6, colour: 0x7a5030 }));
  return foot;
}

function makeBeam(iron: MeshStandardMaterial): Group {
  const brass = brassPaint();
  const arms = new Shape();
  arms.moveTo(-ARM - 0.08, 0);
  arms.quadraticCurveTo(-ARM * 0.5, 0.1, 0, 0.3);
  arms.quadraticCurveTo(ARM * 0.5, 0.1, ARM + 0.08, 0);
  arms.quadraticCurveTo(ARM * 0.5, -0.1, 0, -0.16);
  arms.quadraticCurveTo(-ARM * 0.5, -0.1, -ARM - 0.08, 0);
  const beam = new Group();
  beam.add(
    made(new ExtrudeGeometry(arms, { depth: 0.12, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 3, curveSegments: 24 }).translate(0, 0, -0.06), bronzePaint()),
    made(new CylinderGeometry(0.17, 0.17, 0.3, 32).rotateX(Math.PI / 2), brass, [0, 0.05, 0]),
    made(new SphereGeometry(0.13, 24, 18), brass, [0, 0.4, 0]),
    made(new ConeGeometry(0.045, 1, 12).rotateX(Math.PI), iron, [0, -0.62, 0.14]),
  );
  beam.position.copy(BEAM);
  return beam;
}

const LINKS = 26;

/** A chain from the rim of the pan up to its ring; every second link is turned. */
function makeChain(from: Vector3, to: Vector3, link: TorusGeometry, iron: MeshStandardMaterial): InstancedMesh {
  const chain = new InstancedMesh(link, iron, LINKS);
  const put = new Object3D();
  for (let i = 0; i < LINKS; i++) {
    put.position.lerpVectors(from, to, (i + 0.5) / LINKS);
    put.lookAt(to);
    put.rotateX(Math.PI / 2);
    if (i % 2) put.rotateY(Math.PI / 2);
    put.updateMatrix();
    chain.setMatrixAt(i, put.matrix);
  }
  chain.castShadow = true;
  return chain;
}

function makePans(shelf: number, iron: MeshStandardMaterial): Record<SideName, Group> {
  const brass = brassPaint();
  const dish = turned([
    [0, -0.1], [0.9, -0.08], [PAN - 0.1, -0.02], [PAN, 0.05], [PAN + 0.04, 0.06], [PAN + 0.02, 0.02], [PAN - 0.06, -0.08], [0.9, -0.14], [0, -0.16],
  ], 64);
  const link = new TorusGeometry(0.045, 0.014, 6, 12).scale(1, 1.5, 1);
  const ring = new TorusGeometry(0.1, 0.025, 8, 24);
  const top = new Vector3(0, HANG, 0);
  const makePan = () => {
    const pan = new Group();
    pan.add(made(dish, brass), made(ring, iron, [0, HANG, 0]));
    for (let i = 0; i < 3; i++) {
      const turn = (i / 3) * Math.PI * 2 - Math.PI / 2;
      pan.add(makeChain(new Vector3(Math.cos(turn) * PAN, 0.06, Math.sin(turn) * PAN), top, link, iron));
    }
    if (shelf) {
      pan.add(plank([2.3, 0.07, 0.62], [0, PAN_FLOOR + shelf - 0.035, -IRON.rowGap], { seed: 4 }));
      for (const x of [-0.95, 0.95]) pan.add(plank([0.09, shelf - 0.07, 0.5], [x, PAN_FLOOR + (shelf - 0.07) / 2, -IRON.rowGap], { seed: 5, along: "y" }));
    }
    return pan;
  };
  return { left: makePan(), right: makePan() };
}

// ---------------------------------------------------------------- sacks and irons

function sackShape() {
  const sack = turned([[0, 0], [0.26, 0], [0.34, 0.05], [0.37, 0.2], [0.35, 0.38], [0.25, 0.54], [0.11, 0.62], [0.1, 0.66], [0.17, 0.76], [0.15, 0.78], [0.06, 0.72], [0, 0.72]], 36);
  const { position } = sack.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    // Many small folds where the sack is tied, a few soft dents below.
    const isNeck = y > 0.5;
    const dent = 1 + (isNeck ? 0.13 : 0.035) * Math.sin(Math.atan2(z, x) * (isNeck ? 9 : 5) + y * 4);
    position.setX(i, x * dent);
    position.setZ(i, z * dent * 0.92);
  }
  sack.computeVertexNormals();
  return sack;
}

/** Returns makers of sacks and irons, which share their shapes, paints and marks. */
function thingMakers(): Record<Kind, (n: number) => Group> {
  const linen = worn("card", 0xc9a064);
  const rope = worn("card", 0x7d5a30);
  const sack = sackShape();
  const knot = new TorusGeometry(0.115, 0.028, 8, 24).rotateX(Math.PI / 2);
  const x = label("x", { wide: 0.34, tall: 0.34, paper: null, ink: "#3b2208", share: 0.95, pixels: 128 });
  const iron = turned([[0, 0], [0.135, 0], [0.15, 0.02], [0.15, 0.22], [0.135, 0.245], [0.06, 0.26], [0.045, 0.3], [0.075, 0.34], [0.06, 0.38], [0, 0.39]], 28);
  const blackIron = new MeshStandardMaterial({ color: 0x39444c, metalness: 0.65, roughness: 0.42 });
  const one = label("1", { wide: 0.22, tall: 0.22, paper: null, ink: "#fff3d6", share: 0.95, pixels: 96 });
  return {
    sacks(n) {
      const thing = new Group();
      const mark = x.clone();
      mark.position.set(0, 0.26, 0.352);
      mark.rotation.x = -0.05;
      thing.add(made(sack, linen), made(knot, rope, [0, 0.635, 0]), mark);
      thing.rotation.y = (randomAt(n, 8) - 0.5) * 0.3;
      return thing;
    },
    ones() {
      const thing = new Group();
      const mark = one.clone();
      mark.position.set(0, 0.12, 0.153);
      thing.add(made(iron, blackIron), mark);
      return thing;
    },
  };
}

/** What is taken off lands in here. */
function makeBasket(): Group {
  const cane = worn("card", 0xa87843);
  const basket = new Group();
  for (let row = 0; row < 9; row++) basket.add(made(new TorusGeometry(0.46 + row * 0.022, 0.042, 8, 40).rotateX(Math.PI / 2), cane, [0, 0.05 + row * 0.075, 0]));
  basket.add(made(new CylinderGeometry(0.46, 0.46, 0.05, 32), cane, [0, 0.05, 0]));
  const rib = new CylinderGeometry(0.018, 0.018, 0.68, 6);
  for (let i = 0; i < 18; i++) {
    const turn = (i / 18) * Math.PI * 2;
    const upright = made(rib, cane, [Math.cos(turn) * 0.56, 0.36, Math.sin(turn) * 0.56]);
    upright.rotation.set(Math.sin(turn) * 0.26, 0, -Math.cos(turn) * 0.26);
    basket.add(upright);
  }
  basket.position.set(BASKET.x, 0, BASKET.z);
  return basket;
}

/** The board with the equation. */
function makeSign() {
  const stand = new Group();
  const board = plank([3.3, 0.86, 0.12], [0, 1.18, 1.55], { seed: 2 });
  stand.add(board, ...[-1.35, 1.35].map((x) => post(1.5, [x, -0.2, 1.48], { thick: 0.08 })));
  const papers = { equation: "#efe6d0", answer: "#c9f0cf" };
  let words: Mesh | null = null;
  let shown = "";
  return {
    stand,
    write(text: string, paper: keyof typeof papers = "equation") {
      // "x = 5" may be the last equation and then the answer.
      const wanted = paper + text;
      if (wanted === shown) return;
      shown = wanted;
      if (words) {
        board.remove(words);
        freeTree(words);
      }
      words = label(text, { wide: 3.1, tall: 0.7, pixels: 768, share: 0.72, paper: papers[paper] });
      words.position.z = 0.066;
      board.add(words);
    },
  };
}

// ---------------------------------------------------------------- the scene

/** How long the learner looks at the answer before going on. */
const LOOK_MS = { wrong: 2600, wrongCalm: 1400, solved: 3400, solvedCalm: 1200 };
const FLIGHT_SECONDS = 0.75;

interface Thing {
  figure: Group;
  goal: Vector3;
}

/** Something on its way to the basket. {@code passed} starts below 0 for those that wait for their turn. */
interface Flight {
  figure: Group;
  from: Vector3;
  passed: number;
}

function view(tall: number): View {
  const high = 6 + 0.7 * (1 - tall);
  return {
    corners: [-3.85, 3.85].flatMap((x) => [new Vector3(x, 0.1, 1), new Vector3(x, high, 0)]),
    middle: new Vector3(0, 3, 0),
    direction: new Vector3(0.1 * (1 - tall), 0.17 + tall * 0.05, 1),
  };
}

export const openBalanceScale: OpenScene<BalanceScaleLevel, BalanceScaleWork, BalanceScaleFeedback> = ({ box, level, tries, isSolved: wasSolved, calm, light, sky, onChange }) => {
  const stage = makeStage({ box, calm, light, sky, seaLevel: SEA_LEVEL, view, centre: new Vector3(0, 2.6, 0), shadowReach: 11, birdRoom: { low: 8, high: 19 } });
  const { scene, sound } = stage;

  const iron = worn("iron", 0x222222);
  const shelf = shelfHeight(level);
  const beam = makeBeam(iron);
  const pans = makePans(shelf, iron);
  const sign = makeSign();
  const makeThing = thingMakers();
  scene.add(makeFoot(), beam, pans.left, pans.right, makeBasket(), sign.stand);

  // ---- the round

  // An earlier check only holds the guess: a round always opens with everything on the pans.
  let work: BalanceScaleWork = { left: level.left, right: level.right, tips: 0, guess: 0 };
  let isSolved = wasSolved;
  /** What each side would weigh with a wrong guess, while the learner looks at it. */
  let tried: { left: number; right: number } | null = null;
  const lying: Record<SideName, Record<Kind, Thing[]>> = { left: { sacks: [], ones: [] }, right: { sacks: [], ones: [] } };
  let flying: Flight[] = [];

  function writeSign() {
    if (tried) sign.write(`${tried.left} ≠ ${tried.right}`);
    else sign.write(equation(work));
  }
  const showWeight = (sack: number | undefined) => { if (sack !== undefined) sign.write(`x = ${sack}`, "answer"); };

  function throwAway({ figure }: Thing, order: number) {
    if (calm) {
      figure.removeFromParent();
      return;
    }
    const from = figure.getWorldPosition(new Vector3());
    scene.attach(figure);
    flying.push({ figure, from, passed: -order * 0.04 });
  }

  /** Puts things on a pan and takes them off until it holds these amounts; what stays moves together. */
  function layOut(side: SideName, amounts: Pan) {
    for (const kind of KINDS) {
      const things = lying[side][kind];
      things.splice(amounts[kind]).reverse().forEach(throwAway);
      const spotOf = (n: number) => (kind === "sacks" ? sackSpot(n, amounts, shelf) : ironSpot(n, amounts));
      things.forEach(({ goal }, n) => goal.set(...spotOf(n)));
      while (things.length < amounts[kind]) {
        const figure = makeThing[kind](things.length);
        const goal = new Vector3(...spotOf(things.length));
        figure.position.copy(goal);
        pans[side].add(figure);
        things.push({ figure, goal });
      }
    }
  }

  const countOf = ({ left, right }: Pick<BalanceScaleWork, SideName>) => left.sacks + left.ones + right.sacks + right.ones;
  function show(wanted: BalanceScaleWork) {
    if (isSolved) return;
    const taken = countOf(work) - countOf(wanted);
    if (taken === 1) sound.note(420, { to: 300, volume: 0.08, lasts: 0.15 });
    else if (taken) sound.thud();
    if (wanted.guess !== work.guess) sound.note(300 + wanted.guess * 20, { volume: 0.05, lasts: 0.1 });
    work = wanted;
    for (const side of SIDES) layOut(side, wanted[side]);
    writeSign();
  }

  // ---- movement

  let lean = 0;
  let leanSpeed = 0;
  function tipBeam(seconds: number) {
    const goal = leanOf(tried ? tried.right - tried.left : work.tips * SOME);
    if (calm) lean = goal;
    else {
      // Four small steps for each picture: a spring gets wild when the pictures come slowly.
      for (let step = 0; step < 4; step++) {
        leanSpeed += (((goal - lean) * 16 - leanSpeed * 2.6) * seconds) / 4;
        lean += (leanSpeed * seconds) / 4;
      }
    }
    beam.rotation.z = lean;
  }

  function hangPans(seconds: number, clock: number) {
    const follow = calm ? 1 : 1 - Math.exp(-seconds * 9);
    SIDES.forEach((side, i) => {
      const out = side === "left" ? -ARM : ARM;
      const pan = pans[side];
      pan.position.set(BEAM.x + Math.cos(lean) * out, BEAM.y + Math.sin(lean) * out - HANG - 0.08, BEAM.z);
      pan.rotation.z = calm ? 0 : -leanSpeed * 0.16 + Math.sin(clock * 1.1 + i * 2) * 0.006;
      for (const kind of KINDS) for (const { figure, goal } of lying[side][kind]) figure.position.lerp(goal, follow);
    });
  }

  function fly(one: Flight, seconds: number) {
    one.passed += seconds / FLIGHT_SECONDS;
    const { figure, from } = one;
    const share = MathUtils.clamp(one.passed, 0, 1);
    figure.position.lerpVectors(from, BASKET, ease(share));
    figure.position.y += Math.sin(share * Math.PI) * 1.3;
    figure.rotation.z = share * 2;
    if (share < 1) return;
    scene.remove(figure);
    sound.thud();
    stage.spray.burst(BASKET, 6, { colour: 0xcbb28a, up: 1.4, wide: 1, size: 0.16, seconds: 0.6, thick: 0.5 });
  }

  stage.onMove((seconds, clock) => {
    tipBeam(seconds);
    hangPans(seconds, clock);
    for (const one of flying) fly(one, seconds);
    flying = flying.filter(({ passed }) => passed < 1);
  });

  // ---- touch

  function tapThing(event: MouseEvent) {
    if (isSolved || tried) return;
    const things = SIDES.flatMap((side) => KINDS.flatMap((kind) => lying[side][kind].map(({ figure }) => ({ figure, side, kind }))));
    const touched = stage.touched(event, things.map(({ figure }) => figure));
    const found = things.find(({ figure }) => figure === touched?.thing);
    if (found) onChange({ ...work, [found.side]: { ...work[found.side], [found.kind]: work[found.side][found.kind] - 1 } });
  }
  box.addEventListener("click", tapThing);

  makeBeach(stage, {
    radius: 8.4,
    isClear: (x, z) => Math.abs(x) < 3 && z > -1.5,
    palms: [[-7.2, -3.2, 9.4, 2.7], [7.4, -3.6, 8.6, 0.3], [-5.8, -5.4, 7.4, 3.5]],
    lanterns: [{ x: -4.3, z: 1.3, scale: 1.8, strength: 1.4 }, { x: 4.4, z: 1.3, scale: 1.8, strength: 1.4 }],
    children: [{ look: "boy", x: -4.9, z: -0.8, scale: 2.35, facing: 0.45 }, { look: "girl", x: 4.9, z: -0.8, scale: 2.3, facing: -0.45 }],
    crab: { left: -3.4, right: 1.9, z: 2.5, scale: 1.1 },
    butterfly: { places: [[-4.3, 1.25, 1.3], [4.4, 1.25, 1.3], [-1.2, 1.66, 1.58]], scale: 0.9 },
  });
  for (const side of SIDES) layOut(side, work[side]);
  writeSign();
  if (isSolved) showWeight(tries.at(-1)?.feedback.sack);
  stage.start();

  return {
    show,
    async play({ solved, feedback }, checked) {
      show(checked);
      if (!solved) {
        sound.miss();
        const { left, right } = feedback;
        if (left === undefined || right === undefined) return;
        tried = { left, right };
        writeSign();
        await stage.wait(calm ? LOOK_MS.wrongCalm : LOOK_MS.wrong);
        tried = null;
        writeSign();
        return;
      }
      isSolved = true;
      showWeight(feedback.sack);
      stage.cheer(new Vector3(0, PIVOT + 0.2, 0.7), { up: 6, wide: 4, size: 0.16 });
      await stage.wait(calm ? LOOK_MS.solvedCalm : LOOK_MS.solved);
    },
    setSky: stage.setSky,
    setSound: (isOn) => sound.turn(isOn),
    dispose() {
      box.removeEventListener("click", tapThing);
      stage.dispose();
    },
  };
};
