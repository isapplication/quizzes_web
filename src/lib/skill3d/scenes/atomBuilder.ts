import {
  type BufferGeometry, CylinderGeometry, Group, InstancedMesh, MathUtils, type Mesh, MeshStandardMaterial, Object3D, SphereGeometry, TorusGeometry, Vector3,
} from "three";
import { makeBeach, SEA_LEVEL } from "../beach";
import { ease, freeTree, made, madeMany, randomAt, type Spot, turned } from "../common";
import type { AtomBuilderFeedback, AtomBuilderLevel, AtomBuilderWork, AtomPart } from "../levels";
import { label, penOf, pictureOf } from "../signs";
import { makeStage, type View } from "../stage";
import type { OpenScene } from "../types";
import { plank, post } from "../woodwork";
import { worn } from "../worn";

/*
 * Atom builder: a bronze model by the sea. Marbles from three bowls become the nucleus and the electrons on the rings. The
 * scene draws any atom the learner makes and never compares it with the one that is asked for.
 */

// ---------------------------------------------------------------- the atom

const KINDS: readonly AtomPart[] = ["protons", "neutrons", "electrons"];
/** The most marbles of each kind that the model holds; calcium-44 is the largest it has to show. */
export const MOST: Readonly<AtomBuilderWork> = { protons: 20, neutrons: 24, electrons: 20 };
/** Electrons that fit on each ring, from the inside. */
const SHELL_ROOM = [2, 8, 8, 2];

/** How many electrons run on each ring. */
export function fillShells(electrons: number): number[] {
  let left = Math.min(electrons, MOST.electrons);
  return SHELL_ROOM.map((room) => {
    const here = Math.min(room, left);
    left -= here;
    return here;
  });
}

/** The signs that chemists use everywhere: no language needs another one. */
const SYMBOLS = ["", "H", "He", "Li", "Be", "B", "C", "N", "O", "F", "Ne", "Na", "Mg", "Al", "Si", "P", "S", "Cl", "Ar", "K", "Ca"];
/** What the board under the model says. */
export const elementSign = (protons: number): string => (SYMBOLS[protons] ? `${protons}  ${SYMBOLS[protons]}` : String(protons));

// ---------------------------------------------------------------- the bronze model: a hoop on a stone foot, with rings turning on one axle

const CENTRE = new Vector3(0, 4.55, 0);
const HOOP = 3.05;
/** The inner ring is where the axle begins, however many rings there are. */
const INNER_RING = 1.32;
/** Three rings are enough for argon; the fourth one makes the others move closer together. */
const RING_SIZES: Record<3 | 4, number[]> = { 3: [INNER_RING, 2.02, 2.7], 4: [INNER_RING, 1.84, 2.34, 2.83] };
const RING_TILTS = [1.22, 0.98, 1.34, 1.08];
/** How fast the electrons run on each ring, and which way round. */
const RING_PACES = [0.55, -0.32, 0.22, -0.16];

function stoneFoot(): Mesh {
  const outline: [number, number][] = [[0, 0], [1.25, 0], [1.25, 0.22], [1.05, 0.3], [0.8, 0.38], [0.62, 0.62], [0.58, 0.95], [0.72, 1.12], [0.8, 1.18], [0.8, 1.3], [0, 1.3]];
  const shape = turned(outline, 48);
  const { position } = shape.attributes;
  // Cut by hand, so nowhere perfectly round.
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const rough = 1 + (randomAt(Math.round(x * 9), Math.round(z * 9 + y * 13)) - 0.5) * 0.018;
    position.setXYZ(i, x * rough, y, z * rough);
  }
  shape.computeVertexNormals();
  return made(shape, new MeshStandardMaterial({ color: 0x9d9484, roughness: 0.95 }));
}

function makeModel(bronze: MeshStandardMaterial): Group {
  const middle = CENTRE.toArray();
  const stemHigh = HOOP - 0.98;
  const model = new Group();
  model.add(
    stoneFoot(),
    made(turned([[0, 0], [0.34, 0], [0.3, 0.06], [0.12, 0.1], [0.1, 0.24], [0, 0.24]], 28), bronze, [0, 1.29, 0]),
    made(new TorusGeometry(HOOP, 0.055, 14, 120), bronze, middle),
    made(new TorusGeometry(HOOP, 0.1, 10, 24, 0.3).rotateZ(-Math.PI / 2 - 0.15), bronze, middle),
    made(new CylinderGeometry(0.028, 0.036, stemHigh, 12), bronze, [0, CENTRE.y - (HOOP + 0.98) / 2, 0]),
    made(turned([[0, 0], [0.1, 0.01], [0.24, 0.1], [0.3, 0.22], [0.27, 0.22], [0.2, 0.12], [0, 0.06]], 28), bronze, [0, CENTRE.y - 1.02, 0]),
    madeMany(new CylinderGeometry(0.022, 0.022, HOOP - INNER_RING, 10).rotateZ(Math.PI / 2), bronze, [-1, 1].map((side): Spot => [(side * (HOOP + INNER_RING)) / 2, CENTRE.y, 0])),
    madeMany(new SphereGeometry(0.12, 20, 14), bronze, [-1, 1].map((side): Spot => [side * (HOOP + 0.06), CENTRE.y, 0])),
  );
  return model;
}

function makeRings(sizes: number[], bronze: MeshStandardMaterial): Group[] {
  const sleeve = new CylinderGeometry(0.055, 0.055, 0.1, 14).rotateZ(Math.PI / 2);
  return sizes.map((radius, i) => {
    const ring = new Group();
    ring.add(made(new TorusGeometry(radius, 0.024, 10, 110), bronze), madeMany(sleeve, bronze, [[-radius, 0, 0], [radius, 0, 0]]));
    ring.position.copy(CENTRE);
    ring.rotation.x = RING_TILTS[i];
    return ring;
  });
}

// ---------------------------------------------------------------- marbles

const BALL = 0.235;

/** Red with plus signs all round, so that colour is not the only thing that tells protons from neutrons. */
function plusPicture() {
  const pen = penOf(512, 256);
  pen.fillStyle = "#b8200f";
  pen.fillRect(0, 0, 512, 256);
  pen.fillStyle = "#fff4e6";
  for (let i = 0; i < 4; i++) {
    const x = 64 + i * 128;
    pen.fillRect(x - 28, 121, 56, 14);
    pen.fillRect(x - 7, 100, 14, 56);
  }
  return pictureOf(pen);
}

interface MarbleLook {
  shape: BufferGeometry;
  paint: MeshStandardMaterial;
  /** How many lie in the bowl. */
  heap: number;
  sign: string;
  /** Pitches of the marble that is taken, and of the one that has arrived. */
  taken: number;
  home: number;
}

function marbleLooks(): Record<AtomPart, MarbleLook> {
  const ball = new SphereGeometry(BALL, 30, 22);
  return {
    protons: {
      shape: ball, heap: 15, sign: "p⁺", taken: 330, home: 150,
      paint: new MeshStandardMaterial({ map: plusPicture(), roughness: 0.16, envMapIntensity: 1.3, emissive: 0x8a1206, emissiveIntensity: 0.25 }),
    },
    neutrons: { shape: ball, heap: 15, sign: "n⁰", taken: 262, home: 150, paint: new MeshStandardMaterial({ color: 0x8b8578, roughness: 0.2, envMapIntensity: 0.8 }) },
    electrons: {
      shape: new SphereGeometry(0.125, 22, 16), heap: 40, sign: "e⁻", taken: 523, home: 880,
      paint: new MeshStandardMaterial({ color: 0x0a3fd0, roughness: 0.1, emissive: 0x0a4dff, emissiveIntensity: 0.8 }),
    },
  };
}

interface Marble {
  kind: AtomPart;
  ball: Mesh;
  /** Where its flight began. */
  from: Vector3;
  /** 0 when it leaves the bowl, 1 when it has arrived. */
  gone: number;
  isHome: boolean;
  /** Its place in the nucleus, from the centre. */
  place: Vector3;
}

const between = new Vector3();
/** Marbles in the nucleus pull together and push each other away where they touch, as a real pile would. */
export function packNucleus(places: Vector3[], seconds: number): void {
  const pull = Math.exp(-seconds * 5);
  for (const place of places) place.multiplyScalar(pull);
  for (let round = 0; round < 6; round++) {
    for (let a = 0; a < places.length; a++) {
      for (let b = a + 1; b < places.length; b++) {
        between.copy(places[b]).sub(places[a]);
        const apart = between.length() || 0.001;
        const overlap = BALL * 1.9 - apart;
        if (overlap <= 0) continue;
        between.multiplyScalar((overlap / apart) * 0.5);
        places[b].add(between);
        places[a].sub(between);
      }
    }
  }
}

// ---------------------------------------------------------------- the bench with the bowls

const BENCH = { y: 0.92, z: 2.25 };
const BOWL_GAP = 1.92;

/** Each bowl has the name of the kind it holds. */
function makeBowls(looks: Record<AtomPart, MarbleLook>): Group[] {
  const shape = turned([[0, 0], [0.34, 0.01], [0.6, 0.16], [0.74, 0.38], [0.7, 0.4], [0.55, 0.2], [0.3, 0.07], [0, 0.05]], 44);
  const wood = worn("wood", 0x8a5a34);
  const put = new Object3D();
  return KINDS.map((kind, i) => {
    const { shape: ball, paint, heap: many } = looks[kind];
    const heap = new InstancedMesh(ball, paint, many);
    for (let n = 0; n < many; n++) {
      const out = Math.sqrt(n / many) * 0.52;
      const turn = n * 2.39996;
      put.position.set(Math.cos(turn) * out, 0.34 + (1 - out * out * 2.6) * 0.2 + randomAt(n, i) * 0.03, Math.sin(turn) * out);
      put.rotation.set(randomAt(n, 1) * 6, randomAt(n, 2) * 6, 0);
      put.updateMatrix();
      heap.setMatrixAt(n, put.matrix);
    }
    heap.castShadow = true;
    heap.receiveShadow = true;
    const bowl = new Group();
    bowl.add(made(shape, wood), heap);
    bowl.position.set((i - 1) * BOWL_GAP, BENCH.y, BENCH.z);
    bowl.name = kind;
    return bowl;
  });
}

function makeBench(looks: Record<AtomPart, MarbleLook>): Group {
  const bench = new Group();
  bench.add(plank([5.9, 0.13, 1.15], [0, BENCH.y - 0.065, BENCH.z], { seed: 1 }), plank([5.5, 0.16, 0.08], [0, BENCH.y - 0.22, BENCH.z + 0.46], { seed: 2 }));
  for (const x of [-2.5, 2.5]) for (const z of [-0.38, 0.38]) bench.add(post(BENCH.y + 0.2, [x, -0.25, BENCH.z + z], { thick: 0.1 }));
  KINDS.forEach((kind, i) => {
    const tag = label(looks[kind].sign, { wide: 1.36, tall: 0.34, pixels: 512, share: 0.86 });
    tag.position.set((i - 1) * BOWL_GAP, BENCH.y - 0.24, BENCH.z + 0.6);
    bench.add(tag);
  });
  return bench;
}

// ---------------------------------------------------------------- the scene

const FLY_SECONDS = 0.75;
/** How long the learner looks at the answer before going on. */
const LOOK_MS = { wrong: 700, solved: 3400, solvedCalm: 1200 };
const NOTHING: AtomBuilderWork = { protons: 0, neutrons: 0, electrons: 0 };
const UP = new Vector3(0, 1, 0);

function view(tall: number): View {
  const benchReach = 3.3 - tall * 0.3;
  return {
    corners: [new Vector3(-3.5, 7.7, 0), new Vector3(3.5, 7.7, 0), new Vector3(-benchReach, 0.1, 2.8), new Vector3(benchReach, 0.1, 2.8)],
    middle: new Vector3(0, 3.9, 0),
    direction: new Vector3(-0.12 * (1 - tall), 0.12, 1),
  };
}

export const openAtomBuilder: OpenScene<AtomBuilderLevel, AtomBuilderWork, AtomBuilderFeedback> = ({ box, level, tries, isSolved: wasSolved, calm, light, sky, onChange }) => {
  const stage = makeStage({ box, calm, light, sky, seaLevel: SEA_LEVEL, view, centre: new Vector3(0, 3, 0), shadowReach: 11, birdRoom: { low: 9, high: 20 } });
  const { scene, sound } = stage;
  const bronze = worn("bronze", 0xc08c46);
  const looks = marbleLooks();
  const bowls = makeBowls(looks);
  scene.add(makeModel(bronze), makeBench(looks), ...bowls);

  const nameBoard = plank([2.5, 0.56, 0.08], [0, 2.02, 1.18], { seed: 4 });
  scene.add(nameBoard);
  for (const x of [-1.05, 1.05]) scene.add(post(2.05, [x, 0, 1.1], { thick: 0.05 }));
  let nameSign: Mesh | null = null;
  function showElement(protons: number) {
    if (nameSign) {
      nameBoard.remove(nameSign);
      freeTree(nameSign);
    }
    nameSign = label(elementSign(protons), { wide: 2.34, tall: 0.44, pixels: 512, share: 0.9 });
    nameSign.position.z = 0.045;
    nameBoard.add(nameSign);
  }

  // ---- what is in the model

  let work = NOTHING;
  let isSolved = wasSolved;
  let isPlaying = false;
  /** The oldest of each kind first. */
  let marbles: Marble[] = [];
  /** On their way back to their bowl. */
  let leaving: Marble[] = [];
  let rings: Group[] = [];
  const ringSets: Partial<Record<3 | 4, Group[]>> = {};

  /** A level such as calcium shows its fourth ring from the start; a learner who goes past 18 electrons gets it then. */
  function fitRings(electrons: number) {
    const needed = fillShells(Math.max(electrons, level.protons - level.charge))[3] > 0 ? 4 : 3;
    if (rings.length === needed) return;
    for (const ring of rings) ring.visible = false;
    rings = ringSets[needed] ??= makeRings(RING_SIZES[needed], bronze);
    for (const ring of rings) ring.visible = true;
    scene.add(...rings);
  }

  const bowlOf = (kind: AtomPart) => bowls[KINDS.indexOf(kind)].position.clone().add(new Vector3(0, 0.6, 0));

  function add(kind: AtomPart, isAtOnce: boolean) {
    const { shape, paint, taken } = looks[kind];
    const from = bowlOf(kind);
    const ball = made(shape, paint, from.toArray());
    // Nearly upright, so that a plus sign looks at the learner.
    ball.rotation.set(Math.random() * 0.8 - 0.4, Math.random() * 6, 0);
    scene.add(ball);
    const place = new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.16);
    marbles.push({ kind, ball, from, gone: isAtOnce ? 1 : 0, isHome: isAtOnce, place });
    if (!isAtOnce) sound.note(taken, { volume: 0.07, lasts: 0.25 });
  }

  function takeAway(kind: AtomPart) {
    const last = marbles.findLastIndex((marble) => marble.kind === kind);
    const [marble] = marbles.splice(last, 1);
    leaving.push({ ...marble, from: marble.ball.position.clone(), gone: 0 });
    sound.note(196, { volume: 0.06, lasts: 0.2 });
  }

  function draw(wanted: AtomBuilderWork, isAtOnce: boolean) {
    fitRings(wanted.electrons);
    for (const kind of KINDS) {
      for (let count = work[kind]; count < wanted[kind]; count++) add(kind, isAtOnce);
      for (let count = work[kind]; count > wanted[kind]; count--) takeAway(kind);
    }
    if (!nameSign || work.protons !== wanted.protons) showElement(wanted.protons);
    work = { ...wanted };
  }

  // ---- movement

  const flySeconds = calm ? 0.01 : FLY_SECONDS;
  const nucleus = () => marbles.filter(({ kind }) => kind !== "electrons").map(({ place }) => place);
  let spin = 0;
  const goal = new Vector3();

  /** Follows {@code goal}, which moves on: electrons stay on their ring, the nucleus gives way softly. */
  function moveMarble(marble: Marble, seconds: number) {
    const { ball, kind } = marble;
    marble.gone = Math.min(1, marble.gone + seconds / flySeconds);
    if (marble.gone < 1) {
      const way = ease(marble.gone);
      const arc = Math.sin(way * Math.PI);
      ball.position.lerpVectors(marble.from, goal, way);
      ball.position.y += arc * 0.7;
      ball.position.z += arc * 0.9;
      return;
    }
    const isSoft = marble.isHome && kind !== "electrons";
    ball.position.lerp(goal, isSoft ? 1 - Math.exp(-seconds * 14) : 1);
    if (!marble.isHome) sound.note(looks[kind].home, { volume: 0.05, lasts: 0.12 });
    marble.isHome = true;
  }

  function moveAtom(seconds: number) {
    packNucleus(nucleus(), seconds);
    for (const marble of marbles) {
      if (marble.kind === "electrons") continue;
      goal.copy(marble.place).applyAxisAngle(UP, spin * 0.25).add(CENTRE);
      moveMarble(marble, seconds);
    }
    const ringSizes = rings.length === 4 ? RING_SIZES[4] : RING_SIZES[3];
    const electrons = marbles.filter(({ kind }) => kind === "electrons");
    let next = 0;
    fillShells(electrons.length).forEach((count, shell) => {
      for (let i = 0; i < count; i++) {
        const turn = (i / count) * Math.PI * 2 + spin * RING_PACES[shell] + 0.6;
        goal.set(Math.cos(turn), Math.sin(turn), 0).multiplyScalar(ringSizes[shell]);
        rings[shell].localToWorld(goal);
        moveMarble(electrons[next++], seconds);
      }
    });
  }

  function moveLeaving(seconds: number) {
    for (const marble of leaving) {
      marble.gone += seconds / flySeconds;
      marble.ball.position.lerpVectors(marble.from, bowlOf(marble.kind), ease(marble.gone));
      marble.ball.position.z += Math.sin(MathUtils.clamp(marble.gone, 0, 1) * Math.PI) * 0.9;
      if (marble.gone >= 1) scene.remove(marble.ball);
    }
    leaving = leaving.filter(({ gone }) => gone < 1);
  }

  stage.onMove((seconds, clock) => {
    if (!calm) {
      spin += seconds * (isSolved ? 3 : 1);
      rings.forEach((ring, i) => { ring.rotation.x = RING_TILTS[i] + Math.sin(clock * 0.4 + i * 2) * 0.07; });
      looks.electrons.paint.emissiveIntensity = 0.8 + Math.sin(clock * 5) * 0.15;
    }
    moveAtom(seconds);
    moveLeaving(seconds);
  });

  // ---- touch

  function takeMarble(event: MouseEvent) {
    if (isSolved || isPlaying) return;
    const bowl = stage.touched(event, bowls);
    if (!bowl) return;
    const kind = bowl.thing.name as AtomPart;
    if (work[kind] >= MOST[kind]) sound.thud();
    else onChange({ ...work, [kind]: work[kind] + 1 });
  }
  box.addEventListener("click", takeMarble);

  makeBeach(stage, {
    radius: 8,
    isClear: (x, z) => Math.abs(x) < 3 && z > -1.5,
    palms: [[-6.8, -3.4, 9.4, 2.7], [7, -3.6, 8.4, 0.3], [-5.4, -5.4, 7.2, 3.5]],
    lanterns: [{ x: -3.6, z: 1.9, scale: 1.8, strength: 1.4 }, { x: 3.6, z: 1.9, scale: 1.8, strength: 1.4 }],
    children: [{ look: "girl", x: -4.3, z: -0.7, scale: 2.3, facing: 0.45 }, { look: "boy", x: 4.3, z: -0.8, scale: 2.4, facing: -0.45 }],
    crab: { left: -4.4, right: 4.4, z: 3.5, scale: 1.1 },
    butterfly: { places: [[-1.1, 2.36, 1.2], [-3.6, 1.3, 1.9], [3.6, 1.3, 1.9]], scale: 0.9 },
  });
  draw(tries.at(-1)?.work ?? NOTHING, true);
  // The nucleus of a reopened page has settled long ago.
  for (let round = 0; round < 20; round++) packNucleus(nucleus(), 0.05);
  stage.start();

  return {
    show(wanted) {
      if (!isSolved) draw(wanted, false);
    },
    async play({ solved }, checked) {
      draw(checked, false);
      isSolved = solved;
      if (!solved) {
        sound.miss();
        isPlaying = true;
        await stage.wait(LOOK_MS.wrong);
        isPlaying = false;
        return;
      }
      stage.cheer(CENTRE.clone().add(new Vector3(0, 1.5, 0.8)), { up: 8, wide: 4, size: 0.17 });
      await stage.wait(calm ? LOOK_MS.solvedCalm : LOOK_MS.solved);
    },
    setSky: stage.setSky,
    setSound: (isOn) => sound.turn(isOn),
    dispose() {
      box.removeEventListener("click", takeMarble);
      stage.dispose();
    },
  };
};
