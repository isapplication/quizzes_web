import { CylinderGeometry, Group, type Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector3 } from "three";
import { makeBeach, SEA_LEVEL } from "../beach";
import { freeTree, made, madeMany, turned } from "../common";
import type { WordBuilderFeedback, WordBuilderLevel, WordBuilderWork } from "../levels";
import { label } from "../signs";
import { makeStage, type View } from "../stage";
import type { OpenScene } from "../types";
import { lashing, plank, post } from "../woodwork";
import { worn } from "../worn";

/*
 * Word builder: three wooden drums carry beginnings, roots and endings. The right word rings the bell. The scene does not
 * know which word that is.
 */

// ---------------------------------------------------------------- the frame

const AXLE = 2.85;
const TOP = 7;
/** The posts, left and right. */
const POST_X = 3.42;
const HOOKS_Y = 1.28;

function makeFrame(bronze: MeshStandardMaterial, iron: MeshStandardMaterial): Group {
  const frame = new Group();
  const knob = turned([[0, 0], [0.25, 0], [0.23, 0.07], [0.11, 0.14], [0.18, 0.27], [0.14, 0.4], [0, 0.45]], 30);
  for (const x of [-POST_X, POST_X]) {
    frame.add(post(TOP + 0.5, [x, -0.35, 0], { thick: 0.2 }), made(knob, bronze, [x, TOP + 0.14, 0]), lashing([x, TOP - 0.55, 0], 0.215, 5), lashing([x, 4.62, 0], 0.215, 4));
  }
  frame.add(
    plank([7.3, 0.26, 0.26], [0, TOP - 0.42, 0], { seed: 2, colour: 0x9a6b40 }),
    plank([7, 0.2, 0.2], [0, HOOKS_Y, 0], { seed: 4, colour: 0x8a5a34 }),
    made(new CylinderGeometry(0.075, 0.075, 7, 18).rotateZ(Math.PI / 2), iron, [0, AXLE, 0]),
    madeMany(new CylinderGeometry(0.19, 0.19, 0.16, 26).rotateX(Math.PI / 2), bronze, [[-POST_X, AXLE, 0.2], [POST_X, AXLE, 0.2]]),
    // The ropes that hold the sign.
    madeMany(new CylinderGeometry(0.022, 0.022, 1.35, 8), worn("card", 0xb59a68), [[-2.4, 5.9, 0.06], [2.4, 5.9, 0.06]]),
  );
  return frame;
}

/** The bell and its clapper, which swings further than the bell. */
function makeBell(bronze: MeshStandardMaterial, iron: MeshStandardMaterial): { bell: Group; clapper: Group } {
  const outline: [number, number][] = [
    [0, -0.02], [0.1, -0.03], [0.22, -0.1], [0.29, -0.28], [0.33, -0.55], [0.42, -0.76], [0.52, -0.86], [0.5, -0.9], [0.38, -0.8], [0.28, -0.56], [0.24, -0.28], [0, -0.1],
  ];
  const clapper = new Group();
  clapper.add(made(new CylinderGeometry(0.018, 0.018, 0.62, 8), iron, [0, -0.31, 0]), made(new SphereGeometry(0.09, 20, 14), iron, [0, -0.68, 0]));
  clapper.position.y = -0.18;
  const bell = new Group();
  bell.add(made(turned(outline, 48), new MeshStandardMaterial({ color: 0xc78f3c, metalness: 0.9, roughness: 0.28 })), made(new TorusGeometry(0.09, 0.03, 10, 24), bronze, [0, 0.06, 0]), clapper);
  bell.position.set(0, TOP - 0.66, 0);
  return { bell, clapper };
}

// ---------------------------------------------------------------- the drums

const RADIUS = 0.98;
const WIDE = 1.92;
/** From the middle of one drum to the next. */
const GAP = 2.06;
const FEWEST_SIDES = 6;

/** One empty side, then a side for each part. */
export const sidesFor = (parts: number): number => Math.max(FEWEST_SIDES, parts + 1);

/** The side that has to look at the learner: 0 is the empty one. */
export const sideOf = (part: string | null, parts: string[]): number => (part === null ? 0 : parts.indexOf(part) + 1);

/** Whether a side this many radians from the front is the one to read; halfway between two sides, both are. */
export const isInFront = (angle: number, step: number): boolean => Math.cos(angle) > Math.cos(step * 0.6);

/** The part that comes next when a drum is touched. */
export const partAfter = (part: string | null, parts: string[]): string => parts[(part === null ? 0 : parts.indexOf(part) + 1) % parts.length];

interface Drum {
  drum: Group;
  /** Radians from one side to the next. */
  step: number;
  /** The side that it turns to. */
  side: number;
  turn: number;
  speed: number;
  /** Half sides that it has turned past: each one clicks. */
  clicks: number;
  /** The words on it, each at the place of its side. */
  words: Mesh[];
}

/** A drum has its place in the word as name. */
function makeDrum(parts: string[], i: number, bronze: MeshStandardMaterial): Drum {
  const sides = sidesFor(parts.length);
  const step = (Math.PI * 2) / sides;
  const sideHigh = 2 * RADIUS * Math.sin(step / 2);
  /** From the axle to the middle of a side. */
  const depth = RADIUS * Math.cos(step / 2);
  const drum = new Group();
  const onSide = (thing: Group | Mesh, side: number, out: number) => {
    thing.position.set(0, Math.sin(side * step) * out, Math.cos(side * step) * out);
    thing.rotation.x = -side * step;
    drum.add(thing);
  };
  for (let side = 0; side < sides; side++) onSide(plank([WIDE, sideHigh * 1.04, 0.12], [0, 0, 0], { seed: side + i }), side, depth - 0.06);
  const words = ["?", ...parts].map((word) => label(word, { wide: WIDE - 0.22, tall: sideHigh * 0.8, pixels: 384, share: 0.76 }));
  words.forEach((word, side) => onSide(word, side, depth + 0.004));

  const ends = [-WIDE / 2 + 0.02, WIDE / 2 - 0.02];
  // An even number of corners stands on a side by itself; an odd one has to be turned half a side.
  const end = new CylinderGeometry(depth - 0.04, depth - 0.04, 0.06, sides).rotateZ(Math.PI / 2).rotateX(sides % 2 ? step / 2 : 0);
  drum.add(madeMany(end, worn("wood", 0x7a5030), ends.map((x) => [x, 0, 0])), madeMany(new CylinderGeometry(0.2, 0.2, 0.1, 24).rotateZ(Math.PI / 2), bronze, ends.map((x) => [x, 0, 0])));
  drum.position.set((i - 1) * GAP, AXLE, 0);
  drum.name = String(i);
  return { drum, step, side: 0, turn: 0, speed: 0, clicks: 0, words };
}

/** A board with the drum's number. */
function makeHook(i: number): Group {
  const hook = plank([1.56, 0.46, 0.08], [(i - 1) * GAP, HOOKS_Y, 0.16], { seed: i + 3 });
  const tag = label(String(i + 1), { wide: 1.42, tall: 0.34, pixels: 512, share: 0.95 });
  tag.position.z = 0.046;
  hook.add(tag);
  return hook;
}

// ---------------------------------------------------------------- the scene

const RING_SECONDS = 4.2;
const RING_LATE = [0, 0.55, 1.1, 1.65];
/** How long the learner looks at the answer before going on. */
const LOOK_MS = { wrong: 700, solved: 3400, solvedCalm: 1200 };

function view(tall: number): View {
  return {
    corners: [-3.7, 3.7].flatMap((x) => [new Vector3(x, 0.1, 1), new Vector3(x, TOP + 0.35, 0)]),
    middle: new Vector3(0, 3.6, 0),
    direction: new Vector3(-0.12 * (1 - tall), 0.08 + tall * 0.04, 1),
  };
}

export const openWordBuilder: OpenScene<WordBuilderLevel, WordBuilderWork, WordBuilderFeedback> = ({ box, level, tries, isSolved: wasSolved, calm, light, sky, onChange }) => {
  const stage = makeStage({ box, calm, light, sky, seaLevel: SEA_LEVEL, view, centre: new Vector3(0, 3, 0), shadowReach: 11, birdRoom: { low: 9, high: 20 } });
  const { scene, sound } = stage;
  const bronze = worn("bronze", 0xc08c46);
  const iron = worn("iron", 0x222222);
  const { bell, clapper } = makeBell(bronze, iron);
  const drums = level.parts.map((parts, i) => makeDrum(parts, i, bronze));
  const signBoard = plank([6.5, 0.92, 0.12], [0, 4.82, 0.1], { seed: 1 });
  scene.add(makeFrame(bronze, iron), bell, signBoard, ...drums.map(({ drum }) => drum), ...drums.map((_, i) => makeHook(i)));

  // ---- what the drums and the sign show

  let parts: WordBuilderWork["parts"] = level.parts.map(() => null);
  let isSolved = wasSolved;
  let isPlaying = false;
  let secondsOfRinging = 0;
  let sign: Mesh | null = null;

  function writeSign(text: string, paper: string) {
    if (sign) {
      signBoard.remove(sign);
      freeTree(sign);
    }
    sign = label(text, { wide: 6.3, tall: 0.76, pixels: 1280, share: 0.56, paper, isSentence: true });
    sign.position.z = 0.066;
    signBoard.add(sign);
  }
  const showMeaning = () => writeSign(level.meaning, "#efe6d0");
  const showWord = (word: string) => writeSign(word, "#c9f0cf");

  function show(work: WordBuilderWork) {
    if (isSolved) return;
    parts = [...work.parts];
    drums.forEach((drum, i) => { drum.side = sideOf(parts[i] ?? null, level.parts[i]); });
  }

  function turnAtOnce() {
    for (const drum of drums) {
      drum.turn = drum.side * drum.step;
      drum.clicks = Math.round(drum.turn / (drum.step / 2));
    }
  }

  // ---- movement

  /** A spring with a little play, like a heavy drum that falls into its notch. */
  function turnDrum(one: Drum, seconds: number) {
    const goal = one.side * one.step;
    if (calm) one.turn = goal;
    else {
      const steps = 4;
      for (let i = 0; i < steps; i++) {
        one.speed += (((goal - one.turn) * 90 - one.speed * 11) * seconds) / steps;
        one.turn += (one.speed * seconds) / steps;
      }
    }
    one.drum.rotation.x = one.turn;
    // Only the side in front can be read: the camera also sees the next one, and that would look like a choice.
    one.words.forEach((word, side) => { word.visible = isInFront(one.turn - side * one.step, one.step); });
    const clicks = Math.round(one.turn / (one.step / 2));
    if (clicks !== one.clicks) sound.note(180, { to: 90, volume: 0.1, lasts: 0.07 });
    one.clicks = clicks;
  }

  function swingBell(seconds: number, clock: number) {
    secondsOfRinging = Math.max(0, secondsOfRinging - seconds);
    if (calm) return;
    const isRinging = secondsOfRinging > 0;
    const swing = isRinging ? Math.sin((RING_SECONDS - secondsOfRinging) * 5.7) * Math.min(0.62, secondsOfRinging * 0.3) : Math.sin(clock * 0.9) * 0.02;
    bell.rotation.z = swing;
    clapper.rotation.z = -swing * 1.3;
  }

  stage.onMove((seconds, clock) => {
    for (const drum of drums) turnDrum(drum, seconds);
    swingBell(seconds, clock);
  });

  // ---- touch

  function turnTouched(event: MouseEvent) {
    if (isSolved || isPlaying) return;
    const drum = stage.touched(event, drums.map((one) => one.drum));
    if (!drum) return;
    const turned = Number(drum.thing.name);
    onChange({ parts: parts.map((part, i) => (i === turned ? partAfter(part, level.parts[i]) : part)) });
  }
  box.addEventListener("click", turnTouched);

  makeBeach(stage, {
    radius: 8.2,
    isClear: (x, z) => Math.abs(x) < 4 && z > -1.4,
    palms: [[-7, -3.2, 9.6, 2.7], [7.2, -3.6, 8.6, 0.3], [-5.8, -5.4, 7.4, 3.5]],
    lanterns: [{ x: -4.1, z: 1.1, scale: 1.9, strength: 1.5 }, { x: 4.1, z: 1.1, scale: 1.9, strength: 1.5 }],
    children: [{ look: "girl", x: -4.9, z: -0.8, scale: 2.35, facing: 0.45 }, { look: "boy", x: 4.9, z: -0.8, scale: 2.4, facing: -0.45 }],
    crab: { left: -3.6, right: 3.6, z: 2, scale: 1.2 },
    butterfly: { places: [[-POST_X, TOP + 0.62, 0], [POST_X, TOP + 0.62, 0], [-4.1, 1.3, 1.1], [1.8, 5.33, 0.1]], scale: 0.9 },
  });
  const lastTry = tries.at(-1);
  if (lastTry) {
    parts = [...lastTry.work.parts];
    drums.forEach((drum, i) => { drum.side = sideOf(parts[i] ?? null, level.parts[i]); });
    turnAtOnce();
  }
  if (isSolved && lastTry) showWord(lastTry.feedback.word);
  else showMeaning();
  stage.start();

  return {
    show,
    async play({ solved, feedback }, work) {
      show(work);
      isSolved = solved;
      if (!solved) {
        sound.miss();
        isPlaying = true;
        await stage.wait(LOOK_MS.wrong);
        isPlaying = false;
        return;
      }
      secondsOfRinging = RING_SECONDS;
      showWord(feedback.word);
      for (const late of RING_LATE) {
        sound.note(784, { volume: 0.16, lasts: 1.6, late });
        sound.note(1976, { volume: 0.05, lasts: 0.9, late });
      }
      stage.cheer(new Vector3(0, TOP - 0.4, 0.7), { up: 7, wide: 4, size: 0.17 });
      await stage.wait(calm ? LOOK_MS.solvedCalm : LOOK_MS.solved);
    },
    setSky: stage.setSky,
    setSound: (isOn) => sound.turn(isOn),
    dispose() {
      box.removeEventListener("click", turnTouched);
      stage.dispose();
    },
  };
};
