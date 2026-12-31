import { CylinderGeometry, Group, LatheGeometry, MathUtils, type Mesh, MeshStandardMaterial, Plane, SphereGeometry, TorusGeometry, Vector2, Vector3 } from "three";
import { makeBeach, SEA_LEVEL } from "../beach";
import { ease, made, madeMany, type Spot } from "../common";
import type { LineHunterFeedback, LineHunterLevel, LineHunterWork } from "../levels";
import { label } from "../signs";
import { makeStage, type Pointer, type View } from "../stage";
import type { OpenScene } from "../types";
import { worn } from "../worn";

/*
 * Line hunter: gems hang on a rope net by the sea. The learner sets a slope and a start height; a red rope is pulled across
 * and must meet all the gems. One square of the net is one metre. The server says which gems the rope goes through.
 */

// ---------------------------------------------------------------- where the line is on the net

/** The net goes from -5 to 5, across and up. */
const REACH = 5;
/** The handles may stand this far outside the net. */
const HANDLE_ROOM = 0.5;
/** The middle of the net above the sand. */
const MIDDLE = 6.1;
const STEEPEST = 4;

const heightOn = ({ slope, start }: LineHunterWork, x: number): number => slope * x + start;

/** Where the line comes into the net and where it leaves it, from left to right. */
export function lineEnds({ slope, start }: LineHunterWork): [left: number, right: number] {
  if (slope === 0) return [-REACH, REACH];
  const atBottom = (-REACH - start) / slope;
  const atTop = (REACH - start) / slope;
  return [Math.max(-REACH, Math.min(atBottom, atTop)), Math.min(REACH, Math.max(atBottom, atTop))];
}

/** The ring that sets the slope is one step to the right of the start, or where the line leaves the net when that is nearer. */
export function slopeHandle(work: LineHunterWork): { x: number; y: number } {
  const edge = Math.sign(work.slope) * (REACH + HANDLE_ROOM);
  const isOutside = Math.abs(heightOn(work, 1)) > REACH + HANDLE_ROOM;
  const x = isOutside ? (edge - work.start) / work.slope : 1;
  return { x, y: heightOn(work, x) };
}

export type Handle = "slope" | "start";
const TOUCH_REACH = 0.75;

/** What a finger at x, y on the net takes hold of: the ring, or anywhere on the middle rope the start. */
export function handleAt(work: LineHunterWork, x: number, y: number): Handle | null {
  const ring = slopeHandle(work);
  const toRing = Math.hypot(x - ring.x, y - ring.y);
  const toStart = Math.hypot(x, y - work.start);
  if (toRing < TOUCH_REACH && toRing < toStart) return "slope";
  return Math.abs(x) < TOUCH_REACH ? "start" : null;
}

/** The slope that brings the line to height {@code up} one step to the right of the start, in halves. */
export const slopeTo = (up: number, start: number): number => MathUtils.clamp(Math.round((up - start) * 2) / 2, -STEEPEST, STEEPEST) + 0;
const startAt = (up: number): number => MathUtils.clamp(Math.round(up), -REACH, REACH) + 0;

// ---------------------------------------------------------------- the net

const NET_STEPS = Array.from({ length: REACH * 2 + 1 }, (_, i) => i - REACH);
const signed = (number: number): string => String(number).replace("-", "−");

/** Two posts, two beams and the ropes between them, with a number for every step. */
function makeNet(): Group {
  const net = new Group();
  net.position.y = MIDDLE;
  const bottom = -REACH - 0.3;
  const top = REACH + 0.35;

  const post = new CylinderGeometry(0.17, 0.23, MIDDLE + REACH + 2, 18);
  const postPaint = worn("wood", 0xa87848, "y");
  const beam = new CylinderGeometry(0.12, 0.12, REACH * 2 + 2, 16).rotateZ(Math.PI / 2);
  const beamPaint = worn("wood", 0xa87848);
  const loops: Spot[] = [];
  for (const x of [-REACH - 0.55, REACH + 0.55]) {
    net.add(made(post, postPaint, [x, (REACH - MIDDLE) / 2 + 0.1, -0.12]));
    for (const y of [bottom, top]) for (let turn = 0; turn < 5; turn++) loops.push([x, y - 0.14 + turn * 0.07, -0.12]);
  }
  for (const y of [bottom, top]) net.add(made(beam, beamPaint, [0, y, -0.12]));
  net.add(madeMany(new TorusGeometry(0.225, 0.035, 8, 24).rotateX(Math.PI / 2 + 0.1), worn("card", 0xb59a68), loops));

  const hemp = new MeshStandardMaterial({ color: 0xb79c6c, roughness: 0.95 });
  const long = REACH * 2 + 0.9;
  const thin = new CylinderGeometry(0.021, 0.021, long, 7);
  const steps = NET_STEPS.filter((step) => step !== 0);
  net.add(
    madeMany(thin, hemp, steps.map((x) => [x, 0, 0])),
    madeMany(thin.clone().rotateZ(Math.PI / 2), hemp, steps.map((y) => [0, y, 0])),
    madeMany(new SphereGeometry(0.05, 9, 7), hemp, NET_STEPS.flatMap((x) => NET_STEPS.map((y): Spot => [x, y, 0]))),
  );
  const middleRope = new MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.85, emissive: 0xf2ead8, emissiveIntensity: 0.16 });
  const thick = new CylinderGeometry(0.045, 0.045, long, 10);
  net.add(made(thick, middleRope, [0, 0, 0.01]), made(thick.clone().rotateZ(Math.PI / 2), middleRope, [0, 0, 0.01]));

  const numberAt = (step: number, at: Spot) => {
    const number = label(signed(step), { wide: 0.34, tall: 0.3, hasGrain: false, share: 0.86 });
    number.position.set(...at);
    net.add(number);
  };
  for (const step of NET_STEPS) {
    numberAt(step, [step === 0 ? -0.3 : step, -0.3, 0.05]);
    if (step !== 0) numberAt(step, [-0.505, step, 0.05]);
  }
  return net;
}

// ---------------------------------------------------------------- gems

const GEM_COLOURS = [0xd0103a, 0x0c9a50, 0x1460d8];

interface Gem {
  x: number;
  y: number;
  figure: Group;
  stone: Mesh;
  paint: MeshStandardMaterial;
  /** Seconds since the rope met it, or null. */
  hitFor: number | null;
}

/** Cut stones in gold rings: a flat top, sloping sides and a point below. */
function makeGems(places: LineHunterLevel["gems"]): Gem[] {
  const outline: [number, number][] = [[0, -0.3], [0.27, 0.02], [0.27, 0.07], [0.17, 0.17], [0, 0.17]];
  const cut = new LatheGeometry(outline.map(([out, high]) => new Vector2(out, high)), 8).toNonIndexed();
  cut.computeVertexNormals();
  const hoop = new TorusGeometry(0.33, 0.03, 10, 40);
  const gold = new MeshStandardMaterial({ color: 0xffc04a, metalness: 0.9, roughness: 0.25, emissive: 0x9a5c00, emissiveIntensity: 0.4 });
  return places.map(([x, y], i) => {
    const colour = GEM_COLOURS[i % GEM_COLOURS.length];
    const paint = new MeshStandardMaterial({ color: colour, roughness: 0.05, metalness: 0.15, envMapIntensity: 2.4, emissive: colour, emissiveIntensity: 0.55, flatShading: true });
    const stone = made(cut, paint);
    stone.rotation.x = 0.35;
    const figure = new Group();
    figure.add(stone, made(hoop, gold));
    figure.position.set(x, y, 0.1);
    return { x, y, figure, stone, paint, hitFor: null };
  });
}

// ---------------------------------------------------------------- the scene

const DRAW_SECONDS = { full: 2.4, calm: 0.4 };
/** How long the learner looks at the answer before going on. */
const LOOK_MS = { wrong: 700, solved: 3400, solvedCalm: 1200 };
/** Notes of the first, second and third gem that the rope meets. */
const HIT_NOTES = [523, 659, 784];
/** Seconds after which a gem that was met hangs still again. */
const SETTLED = 9;

const UP = new Vector3(0, 1, 0);

/** Pulls a rope of one metre from one point to another. */
function stretch(rope: Mesh, from: Vector3, to: Vector3): void {
  const along = to.clone().sub(from);
  const long = along.length();
  rope.visible = long > 0.01;
  rope.position.copy(from);
  rope.scale.y = Math.max(0.001, long);
  rope.quaternion.setFromUnitVectors(UP, along.normalize());
}

/** The rope that is being pulled across. */
interface Drawing {
  work: LineHunterWork;
  hits: boolean[];
  seconds: number;
}

export const openLineHunter: OpenScene<LineHunterLevel, LineHunterWork, LineHunterFeedback> = ({ box, level, tries, isSolved: wasSolved, calm, light, sky, onChange }) => {
  const view = (tall: number): View => ({
    corners: [[-5.9, 0.3], [5.9, 0.3], [-5.9, MIDDLE + 5.75], [5.9, MIDDLE + 5.75], [0, -0.3]].map(([x, y]) => new Vector3(x, y, 0)),
    middle: new Vector3(0, 5.7, 0),
    direction: new Vector3(-0.13 * (1 - tall), 0.02 + tall * 0.02, 1),
  });
  const stage = makeStage({ box, calm, light, sky, seaLevel: SEA_LEVEL, view, drags: true, centre: new Vector3(0, 5, 0), shadowReach: 14, birdRoom: { low: 13, high: 27 } });
  const { scene, sound, spray } = stage;
  const net = makeNet();
  const gems = makeGems(level.gems);
  net.add(...gems.map(({ figure }) => figure));
  scene.add(net);

  // ---- the rope and its handles

  const coral = new MeshStandardMaterial({ color: 0xe0341a, roughness: 0.6, emissive: 0xc02a10, emissiveIntensity: 0.45 });
  const faded = new MeshStandardMaterial({ color: 0x6f5a4c, roughness: 0.9 });
  const makeRope = (paint: MeshStandardMaterial, thick: number) => {
    const piece = made(new CylinderGeometry(thick, thick, 1, 12).translate(0, 0.5, 0), paint);
    piece.visible = false;
    return piece;
  };
  const rope = makeRope(coral, 0.062);
  const ropeBefore = makeRope(faded, 0.035);
  /** Only the first step of the line: where it goes after that is for the learner to work out. */
  const firstStep = makeRope(coral, 0.045);
  const startKnob = made(new SphereGeometry(0.15, 22, 16), coral, [0, 0, 0.12]);
  const slopeRing = made(new TorusGeometry(0.14, 0.045, 12, 28), coral, [1, 0, 0.12]);
  const pullRing = made(new TorusGeometry(0.24, 0.06, 12, 32).rotateY(Math.PI / 2), worn("bronze", 0xc89040));
  pullRing.visible = false;
  net.add(rope, ropeBefore, firstStep, startKnob, slopeRing, pullRing);

  let work: LineHunterWork = tries.at(-1)?.work ?? { slope: 0, start: 0 };
  let isSolved = wasSolved;
  let isPlaying = false;
  let drawing: Drawing | null = null;

  const onNet = (line: LineHunterWork, x: number, z = 0.12) => new Vector3(x, heightOn(line, x), z);

  function drawHandles() {
    const isAiming = !isPlaying && !isSolved;
    startKnob.visible = isAiming;
    slopeRing.visible = isAiming;
    firstStep.visible = false;
    if (!isAiming) return;
    const ring = slopeHandle(work);
    startKnob.position.y = work.start;
    slopeRing.position.set(ring.x, ring.y, 0.12);
    stretch(firstStep, onNet(work, 0), onNet(work, ring.x));
  }

  function show(wanted: LineHunterWork) {
    const isSame = wanted.slope === work.slope && wanted.start === work.start;
    if (isSolved || isSame) return;
    work = { slope: wanted.slope, start: wanted.start };
    drawHandles();
  }

  /** Lays a whole line of an earlier try at once. */
  function layRope(piece: Mesh, line: LineHunterWork, z: number) {
    const [left, right] = lineEnds(line);
    stretch(piece, onNet(line, left, z), onNet(line, right, z));
  }

  // ---- drawing the line

  /** Where the rope has come to, from its left end to {@code x}. */
  function pullRopeTo(line: LineHunterWork, x: number) {
    const [left] = lineEnds(line);
    stretch(rope, onNet(line, left), onNet(line, x));
    pullRing.position.copy(onNet(line, x));
    pullRing.rotation.z = Math.atan(line.slope);
    pullRing.visible = true;
  }

  function startDrawing(line: LineHunterWork, hits: boolean[]) {
    if (rope.visible) {
      ropeBefore.position.copy(rope.position).setZ(0.05);
      ropeBefore.quaternion.copy(rope.quaternion);
      ropeBefore.scale.copy(rope.scale);
      ropeBefore.visible = true;
    }
    for (const gem of gems) gem.hitFor = null;
    drawing = { work: line, hits, seconds: 0 };
    sound.rush({ pitch: 700, volume: 0.1, lasts: calm ? DRAW_SECONDS.calm : DRAW_SECONDS.full, type: "bandpass" });
  }

  function lightGem(gem: Gem) {
    gem.hitFor = 0;
    const met = gems.filter(({ hitFor }) => hitFor !== null).length;
    sound.note(HIT_NOTES[Math.min(met, HIT_NOTES.length) - 1], { volume: 0.12, lasts: 0.8, type: "triangle" });
    spray.burst(new Vector3(gem.x, gem.y + MIDDLE, 0.3), calm ? 3 : 16, { colour: 0xffe08a, up: 1.8, wide: 2.2, size: 0.22, seconds: 0.8, falls: 3, thick: 0.8 });
  }

  /** Draws the rope up to {@code share} of its way and lights the gems that it has met. */
  function drawRope({ work: line, hits }: Drawing, share: number) {
    const [left, right] = lineEnds(line);
    const x = MathUtils.lerp(left, right, ease(share));
    pullRopeTo(line, x);
    gems.forEach((gem, i) => {
      const isMet = hits[i] && gem.hitFor === null && (share === 1 || x >= gem.x);
      if (isMet) lightGem(gem);
    });
  }

  function finishDrawing() {
    if (drawing) drawRope(drawing, 1);
    drawing = null;
  }

  function moveGem(gem: Gem, i: number, seconds: number, clock: number) {
    if (!calm) gem.stone.rotation.y = clock * 0.5 + i;
    if (gem.hitFor === null) {
      gem.figure.scale.setScalar(1);
      gem.paint.emissiveIntensity = 0.55;
      return;
    }
    gem.hitFor += seconds;
    const jump = calm ? 0 : Math.exp(-gem.hitFor * 2.4) * Math.sin(gem.hitFor * 13);
    gem.figure.scale.setScalar(1.18 + jump * 0.45);
    gem.paint.emissiveIntensity = 1.5 + jump;
  }

  stage.onMove((seconds, clock) => {
    gems.forEach((gem, i) => moveGem(gem, i, seconds, clock));
    if (!drawing) return;
    drawing.seconds += seconds;
    pullRing.rotation.x += seconds * 7;
    const share = drawing.seconds / (calm ? DRAW_SECONDS.calm : DRAW_SECONDS.full);
    if (share < 1) drawRope(drawing, share);
    else finishDrawing();
  });

  // ---- touch

  const netPlane = new Plane(new Vector3(0, 0, 1), 0);
  /** What the finger holds, and how far above its height the handle was when it was taken. */
  let held: { handle: Handle; above: number } | null = null;

  function pointOnNet(event: Pointer): { x: number; y: number } | null {
    const at = stage.pointOn(event, netPlane);
    return at && { x: at.x, y: at.y - MIDDLE };
  }
  function take(event: PointerEvent) {
    held = null;
    const at = pointOnNet(event);
    if (!at || isPlaying || isSolved) return;
    const handle = handleAt(work, at.x, at.y);
    if (!handle) return;
    held = { handle, above: handle === "slope" ? heightOn(work, 1) - at.y : 0 };
    box.setPointerCapture(event.pointerId);
    drag(event);
  }
  function drag(event: PointerEvent) {
    const at = held && pointOnNet(event);
    if (!held || !at || isPlaying) return;
    const up = at.y + held.above;
    const next = held.handle === "start" ? { ...work, start: startAt(up) } : { ...work, slope: slopeTo(up, work.start) };
    if (next.slope !== work.slope || next.start !== work.start) onChange(next);
  }
  function letGo() {
    held = null;
  }
  box.addEventListener("pointerdown", take);
  box.addEventListener("pointermove", drag);
  box.addEventListener("pointerup", letGo);
  box.addEventListener("pointercancel", letGo);

  makeBeach(stage, {
    radius: 9,
    isClear: (x, z) => Math.abs(x) < 6.6 && z > -1,
    palms: [[-9.2, -3, 11, 2.8], [9.4, -3.4, 10, 0.3], [-7.8, -5.6, 8.6, 3.5]],
    lanterns: [{ x: -6.5, z: 0.7, scale: 2.2, strength: 1.6 }, { x: 6.5, z: 0.7, scale: 2.2, strength: 1.6 }],
    children: [{ look: "girl", x: -7.3, z: -0.6, scale: 2.4, facing: 0.5 }, { look: "boy", x: 7.3, z: -0.6, scale: 2.5, facing: -0.5 }],
    crab: { left: -4.6, right: 4.6, z: 1.6, scale: 1.5 },
    butterfly: { places: [[-5.5, 12.3, -0.1], [5.5, 12.3, -0.1], [-6.5, 1.6, 0.8], [6.5, 1.6, 0.8]], scale: 1.05 },
  });

  const [tryBefore, lastTry] = [tries.at(-2), tries.at(-1)];
  if (tryBefore) layRope(ropeBefore, tryBefore.work, 0.05);
  if (lastTry) {
    pullRopeTo(lastTry.work, lineEnds(lastTry.work)[1]);
    gems.forEach((gem, i) => { gem.hitFor = lastTry.feedback.hits[i] ? SETTLED : null; });
  }
  drawHandles();
  stage.start();

  return {
    show,
    async play({ solved, feedback }, checked) {
      show(checked);
      isPlaying = true;
      held = null;
      drawHandles();
      startDrawing({ ...checked }, feedback.hits);
      await stage.wait((calm ? DRAW_SECONDS.calm : DRAW_SECONDS.full) * 1000);
      finishDrawing();
      isPlaying = false;
      isSolved = solved;
      drawHandles();
      if (solved) stage.cheer(new Vector3(0, MIDDLE + 2.5, 0.8), { up: 9, wide: 6, size: 0.24 });
      else sound.miss();
      await stage.wait(solved ? (calm ? LOOK_MS.solvedCalm : LOOK_MS.solved) : LOOK_MS.wrong);
    },
    setSky: (name) => void stage.setSky(name),
    setSound: (isOn) => sound.turn(isOn),
    dispose() {
      box.removeEventListener("pointerdown", take);
      box.removeEventListener("pointermove", drag);
      box.removeEventListener("pointerup", letGo);
      box.removeEventListener("pointercancel", letGo);
      stage.dispose();
    },
  };
};
