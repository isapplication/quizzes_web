import {
  BackSide, BoxGeometry, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, MathUtils, Matrix4, type Mesh, MeshBasicMaterial, MeshStandardMaterial, Plane, Shape, SphereGeometry,
  TorusGeometry, Vector2, Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { freeTree, made, type Spot, turned } from "../common";
import { islandShape, makeIsland, makePalm, makeSeaRock } from "../island";
import type { AngleLaunchFeedback, AngleLaunchLevel, AngleLaunchWork } from "../levels";
import { makeSeaLife } from "../seaLife";
import { label } from "../signs";
import { makeStage, type View } from "../stage";
import type { OpenScene } from "../types";
import { makeBlowingSand, makeFlag } from "../wind";
import { worn } from "../worn";

/*
 * Angle launch: a toy cannon fires a parcel over the sea onto a mat on another island. One metre is one unit, and the
 * parcel flies in the plane z = 0. The server says where the parcel ends; the way there follows the same sums as the server's.
 */

// ---------------------------------------------------------------- the flight, in metres and seconds

const GRAVITY = 10;
const SEA_LEVEL = -3;
const MAT_HALF = 1.5;
const ISLAND_HALF = 4;
const ROCK_HALF = 0.6;
/** The home island ends here. */
const SHORE = 4;
const STEP_SECONDS = 1 / 120;
const [FLATTEST, STEEPEST] = [5, 85];
/** The barrel turns this high above the ground. The sums start at height 0. */
const LAUNCH_HEIGHT = 2.1;
const PARCEL_HALF = 0.8;

export interface Place {
  x: number;
  y: number;
}

/** Where the parcel is, counted from the cannon. */
export function positionAt(seconds: number, { angle, power }: AngleLaunchWork): Place {
  const turn = MathUtils.degToRad(angle);
  return { x: power * Math.cos(turn) * seconds, y: power * Math.sin(turn) * seconds - (GRAVITY * seconds ** 2) / 2 };
}

/** The way to the place that the server named, in steps of 1/120 second as the server counts them. It never goes on under the sea. */
export function flightPath({ x, y, rock }: AngleLaunchLevel, work: AngleLaunchWork, end: AngleLaunchFeedback["end"]): Place[] {
  const isAtEnd = (at: Place): boolean => {
    if (at.y <= SEA_LEVEL || (at.y < 0 && at.x <= SHORE)) return true;
    if (end === "sea") return false;
    if (end === "rock") return !!rock && Math.abs(at.x - rock.x) < ROCK_HALF && at.y < rock.height;
    return Math.abs(at.x - x) <= ISLAND_HALF && at.y <= y;
  };
  const path: Place[] = [{ x: 0, y: 0 }];
  for (let step = 1; ; step++) {
    const at = positionAt(step * STEP_SECONDS, work);
    path.push(at);
    if (isAtEnd(at)) return path;
  }
}

/** In the picture the parcel leaves the barrel high above the ground and lands on its lower side: {@code share} of the way is gone. */
const inPicture = ({ x, y }: Place, share = 0): Place => ({ x, y: y + MathUtils.lerp(LAUNCH_HEIGHT, PARCEL_HALF, share) });

const AIM_DOTS = 8;

/** The first part of the way, as dots: at most one second and at most half the way to the mat, as the rest is for the learner to work out. */
export function aimDots(work: AngleLaunchWork, matX: number): Place[] {
  const across = positionAt(1, work).x;
  const last = Math.min(1, matX / 2 / across);
  const first = Math.min(0.3, last * 0.4);
  return Array.from({ length: AIM_DOTS }, (_, i) => inPicture(positionAt(MathUtils.lerp(first, last, i / (AIM_DOTS - 1)), work)));
}

/** The little jumps after a landing. */
const JUMPS = [
  { high: 0.95, seconds: 0.62, tips: 0.2, from: 0, drifts: 0.22 },
  { high: 0.34, seconds: 0.38, tips: -0.09, from: 0.22, drifts: 0.08 },
  { high: 0.1, seconds: 0.22, tips: 0.03, from: 0.3, drifts: 0.03 },
];

/** How high the parcel is above its place, how far it is tipped and how far it has slid, so many seconds after it landed. */
export function bounceAt(seconds: number): { up: number; tipped: number; slid: number } {
  let start = 0;
  for (const jump of JUMPS) {
    const share = (seconds - start) / jump.seconds;
    if (share < 1) return { up: 4 * jump.high * share * (1 - share), tipped: Math.sin(share * Math.PI) * jump.tips, slid: jump.from + share * jump.drifts };
    start += jump.seconds;
  }
  return { up: 0, tipped: 0, slid: 0.33 };
}

const BUOY_EVERY = 10;
const BUOY_Z = 9;

/** A buoy for every ten metres up to the mat, nearer to the camera where the beach would be in its way. */
export function buoyPlaces(matX: number, groundAt: (x: number, z: number) => number): { metres: number; z: number }[] {
  const count = Math.ceil((matX + 6) / BUOY_EVERY) - 1;
  return Array.from({ length: count }, (_, i) => {
    const metres = (i + 1) * BUOY_EVERY;
    let z = BUOY_Z;
    while (z < 16 && groundAt(metres, z) > SEA_LEVEL - 0.35) z += 0.5;
    return { metres, z };
  });
}

// ---------------------------------------------------------------- the cannon

const CORAL = 0xd8452a;
const INK = 0x12324a;
const plain = (color: number, roughness = 0.75) => new MeshStandardMaterial({ color, roughness });

/** In one piece from the knob at the back to the flared mouth, with raised bands as on real guns. */
const BARREL: [number, number][] = [
  [0, -1.42], [0.2, -1.38], [0.26, -1.2], [0.17, -1.02], [0.3, -0.94], [0.86, -0.8], [0.98, -0.62], [0.98, -0.44], [0.92, -0.4], [0.9, 0.1], [0.96, 0.14], [0.96, 0.32], [0.88, 0.38], [0.8, 1.7], [0.86, 1.74],
  [0.86, 1.9], [0.78, 1.95], [0.68, 3.05], [0.74, 3.1], [0.8, 3.35], [0.86, 3.5], [0.84, 3.62], [0.56, 3.64], [0.54, 3.2], [0.54, 1.6], [0, 1.58],
];
const MOUTH = 3.8;
const CHEEK: [number, number][] = [[-2.5, 0.28], [-2.45, 0.72], [-1.5, 0.98], [-1.4, 1.36], [-0.5, 1.62], [-0.35, 1.98], [0.55, 1.98], [0.75, 1.55], [1.15, 1.3], [1.15, 0.62], [0.4, 0.5], [-1.6, 0.3]];
const SPOKES = 10;

function makeWheel(oak: MeshStandardMaterial, iron: MeshStandardMaterial): Group {
  const ring = (inner: number, outer: number, wide: number) =>
    turned([[inner, -wide / 2], [outer, -wide / 2], [outer, wide / 2], [inner, wide / 2], [inner, -wide / 2]], 60).rotateX(Math.PI / 2);
  const hub = turned([[0, -0.24], [0.13, -0.24], [0.17, -0.12], [0.23, 0], [0.17, 0.12], [0.13, 0.24], [0, 0.24]]).rotateX(Math.PI / 2);
  const wheel = new Group();
  wheel.add(made(ring(0.76, 0.96, 0.22), oak), made(ring(0.955, 1, 0.25), iron), made(hub, iron));
  const spoke = new CylinderGeometry(0.05, 0.07, 0.62, 8).translate(0, 0.48, 0);
  const spokePaint = worn("wood", 0x8a5c36, "y");
  for (let i = 0; i < SPOKES; i++) {
    const bar = made(spoke, spokePaint);
    bar.rotation.z = (i * Math.PI * 2) / SPOKES;
    wheel.add(bar);
  }
  return wheel;
}

/** Points along +x; turn {@code barrel} round z to aim. */
function makeCannon(): { cannon: Group; barrel: Group } {
  const bronze = worn("bronze", 0x9a6a32);
  const iron = worn("iron", 0x2a2a2c);
  const oak = worn("wood", 0x8a5c36);
  const barrel = new Group();
  barrel.add(made(turned(BARREL, 56).rotateZ(-Math.PI / 2), bronze), made(new CylinderGeometry(0.2, 0.2, 2.5, 20).rotateX(Math.PI / 2), bronze, [0.1, 0, 0]));
  barrel.position.y = LAUNCH_HEIGHT;

  const cannon = new Group();
  const beam = new RoundedBoxGeometry(0.4, 0.34, 2, 2, 0.05);
  cannon.add(barrel, made(beam, oak, [0.75, 0.82, 0]), made(beam, oak, [-1.9, 0.55, 0]));
  const outline = new Shape(CHEEK.map(([x, y]) => new Vector2(x, y)));
  const cheek = new ExtrudeGeometry(outline, { depth: 0.24, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }).translate(0, 0, -0.12);
  const strap = new TorusGeometry(0.25, 0.05, 8, 24, Math.PI);
  for (const side of [-1, 1]) {
    const wheel = makeWheel(oak, iron);
    wheel.position.set(0.1, 1, side * 1.52);
    cannon.add(made(cheek, oak, [0, 0, side * 1.02]), made(strap, iron, [0.1, LAUNCH_HEIGHT - 0.02, side * 1.18]), wheel);
  }
  return { cannon, barrel };
}

// ---------------------------------------------------------------- parcel, mat, buoys and lantern posts

/** Cardboard with a red ribbon and a bow. */
function makeParcel(): Group {
  const side = PARCEL_HALF * 2;
  const ribbon = plain(CORAL, 0.45);
  const parcel = new Group();
  parcel.add(
    made(new RoundedBoxGeometry(side, side, side, 3, 0.07), worn("card", 0xb98a55)),
    made(new RoundedBoxGeometry(side + 0.05, side + 0.05, 0.26, 2, 0.02), ribbon),
    made(new RoundedBoxGeometry(0.26, side + 0.05, side + 0.05, 2, 0.02), ribbon),
  );
  const loop = new TorusGeometry(0.27, 0.075, 10, 22).scale(1, 1, 1.9);
  for (const turn of [-0.7, 0.7]) {
    const bow = made(loop, ribbon, [turn * 0.42, side / 2 + 0.18, 0]);
    bow.rotation.z = turn;
    parcel.add(bow);
  }
  return parcel;
}

/** Red with a pale cross. */
function makeMat({ x, y }: Place): Group {
  const mat = new Group();
  const stripe = plain(0xe9dfc9, 0.95);
  mat.add(
    made(new RoundedBoxGeometry(MAT_HALF * 2, 0.22, 3, 2, 0.08), plain(0xb03a24, 0.95), [0, 0.1, 0]),
    made(new BoxGeometry(0.5, 0.06, 3), stripe, [0, 0.23, 0]),
    made(new BoxGeometry(MAT_HALF * 2, 0.06, 0.5), stripe, [0, 0.23, 0]),
  );
  mat.position.set(x, y, 0);
  return mat;
}

/** Returns a maker of painted buoys, each with a board that says how far out it floats. */
function buoyMaker(): (metres: number) => Group {
  const float = turned([[0, -0.5], [0.55, -0.5], [0.95, -0.2], [1.02, 0.1], [0.95, 0.38], [0.62, 0.52], [0.3, 0.62], [0.22, 0.85], [0, 0.85]]);
  const band = turned([[0.985, 0.02], [1.05, 0.08], [1.05, 0.2], [0.985, 0.26]]);
  const pole = new CylinderGeometry(0.075, 0.09, 2.6, 12);
  const board = new BoxGeometry(3.2, 2, 0.12);
  const paints = { red: worn("paint", 0xc2361f), white: worn("paint", 0xe8e0cf), pole: worn("wood", 0x7d5c3a, "y"), board: worn("wood", 0x8a6a44) };
  return (metres) => {
    const face = label(`${metres} m`, { wide: 3.16, tall: 1.96, paper: "#e9e2d0", share: 0.6, pixels: 512 });
    face.position.set(0, 2.75, 0.065);
    const back = face.clone();
    back.position.z = -0.065;
    back.rotation.y = Math.PI;
    const buoy = new Group();
    buoy.add(made(float, paints.red), made(band, paints.white), made(pole, paints.pole, [0, 1.9, -0.1]), made(board, paints.board, [0, 2.75, 0]), face, back);
    return buoy;
  };
}

/** The post that a lantern hangs from; it stands at the island's place {@code at}. */
function makeLanternPost(at: Spot): Group {
  const iron = worn("iron", 0x222222);
  const post = new Group();
  post.add(
    made(new CylinderGeometry(0.06, 0.08, 2.1, 10), worn("wood", 0x6d4f31, "y"), [0, 1.05, 0]),
    made(new BoxGeometry(0.5, 0.07, 0.07), iron, [0.18, 2.02, 0]),
    made(new ConeGeometry(0.23, 0.16, 12), iron, [0.34, 1.97, 0]),
  );
  post.position.set(...at);
  return post;
}

// ---------------------------------------------------------------- dotted ways

interface Dots {
  figure: Group;
  show(points: Place[]): void;
  /** Shows only the first ones. */
  reveal(count: number): void;
}

/** A row of small white balls, with a dark rim that keeps them visible against bright water. */
function makeDots(most: number, opacity: number): Dots {
  const look = { transparent: opacity < 1, opacity };
  const rows = [
    new InstancedMesh(new SphereGeometry(0.33, 10, 8), new MeshBasicMaterial({ color: INK, side: BackSide, ...look }), most),
    new InstancedMesh(new SphereGeometry(0.24, 10, 8), new MeshBasicMaterial({ color: 0xffffff, toneMapped: false, ...look }), most),
  ];
  const figure = new Group().add(...rows);
  const place = new Matrix4();
  let shown = 0;
  for (const row of rows) {
    row.count = 0;
    row.frustumCulled = false;
  }
  return {
    figure,
    show(points) {
      shown = Math.min(most, points.length);
      for (const row of rows) {
        points.slice(0, shown).forEach(({ x, y }, i) => row.setMatrixAt(i, place.makeTranslation(x, y, 0)));
        row.count = shown;
        row.instanceMatrix.needsUpdate = true;
      }
    },
    reveal(count) {
      for (const row of rows) row.count = Math.min(shown, count);
    },
  };
}

const TRAIL_DOTS = 60;
/** Steps of the path from one dot to the next. */
const trailGap = (path: Place[]): number => Math.max(12, Math.ceil(path.length / TRAIL_DOTS));

function trailOf(path: Place[]): Place[] {
  const gap = trailGap(path);
  return path.flatMap((at, i) => (i > 0 && i % gap === 0 ? [inPicture(at, i / path.length)] : []));
}

// ---------------------------------------------------------------- the scene

/** The flight is shown a little faster than it is, and never longer than this. */
const FLIGHT = { pace: 1.35, calmPace: 4, longestSeconds: 3 };
/** How long the learner looks at the answer before going on. */
const LOOK_MS = { wrong: 1100, solved: 2700, solvedCalm: 1200 };

interface Flight {
  work: AngleLaunchWork;
  path: Place[];
  end: AngleLaunchFeedback["end"];
  /** What the sign says: metres from the cannon. */
  metres: number;
  /** Seconds in the air so far, by the flight's own clock. */
  gone: number;
}

function flightOf(level: AngleLaunchLevel, work: AngleLaunchWork, { end, metresPast }: AngleLaunchFeedback): Flight {
  const path = flightPath(level, work, end);
  return { work, path, end, metres: metresPast == null ? path[path.length - 1].x : level.x + metresPast, gone: 0 };
}

const lastsFor = ({ path }: Flight): number => (path.length - 1) * STEP_SECONDS;
const endOf = ({ path }: Flight): Vector3 => {
  const { x, y } = path[path.length - 1];
  return new Vector3(x, y + PARCEL_HALF, 0);
};

export const openAngleLaunch: OpenScene<AngleLaunchLevel, AngleLaunchWork, AngleLaunchFeedback> = ({ box, level, tries, isSolved: wasSolved, calm, light, sky, onChange }) => {
  const { x: matX, y: matY, rock } = level;

  let work: AngleLaunchWork = tries.at(-1)?.work ?? { angle: 45, power: level.power ?? 20 };
  let isSolved = wasSolved;
  /** The parcel in the air, and the last one that came down. */
  let flying: Flight | null = null;
  let landed: Flight | null = null;
  /** While a far miss is played, its end is in the picture too. */
  let isFollowing = false;

  /** Wide screens look from the side; tall ones from behind the cannon, so that the far island still fits. */
  function view(tall: number): View {
    const path = (flying ?? landed)?.path ?? [];
    const peak = path.reduce((best, at) => (at.y > best.y ? at : best), { x: 0, y: 0 });
    const highest = Math.max(rock ? rock.height + 3 : 0, matY + 8, peak.y + 3, 13);
    const corners: [number, number][] = [
      [-7, 0], [-5, 7], [matX + 5.5, SEA_LEVEL], [matX + 5.5, matY + 7], [matX / 2, highest], [0, SEA_LEVEL - 1], [peak.x, peak.y + 3],
      ...(rock ? [[rock.x, rock.height + 2] as [number, number]] : []),
      ...(isFollowing ? [[path[path.length - 1].x + 3, SEA_LEVEL] as [number, number]] : []),
    ];
    return {
      corners: corners.map(([x, y]) => new Vector3(x, y, 0)),
      middle: new Vector3(matX / 2, highest / 2 + 1, 0),
      direction: new Vector3(-0.3 - tall * 0.75, 0.17 + tall * 0.05, 1 - tall * 0.25),
    };
  }

  const stage = makeStage({ box, calm, light, sky, seaLevel: SEA_LEVEL, view, drags: true, fov: 40, centre: new Vector3(matX / 2, 0, 0), shadowReach: Math.max(44, matX / 2 + 9), rainUntil: Math.max(65, matX + 25) });
  const { scene, sound, spray, time } = stage;
  const hasLittleRoom = light || stage.isSmallScreen;

  // ---- the two islands

  const home = islandShape({ x: -1, radius: 5, top: 0, seaLevel: SEA_LEVEL, seed: 3 });
  const target = islandShape({ x: matX, radius: ISLAND_HALF, top: matY, seaLevel: SEA_LEVEL, seed: 11 });
  const isUnderCannon = (x: number, z: number) => Math.abs(x + 0.2) < 1.9 && Math.abs(z) < 1.6;
  const isOnMat = (x: number, z: number) => Math.abs(x - matX) < MAT_HALF + 0.15 && Math.abs(z) < 1.7;
  const grassCount = hasLittleRoom ? 2600 : 6500;
  scene.add(makeIsland(home, { grassCount, isClear: isUnderCannon, time }), makeIsland(target, { grassCount, isClear: isOnMat, time }), makeMat({ x: matX, y: matY }));
  scene.add(makeFlag({ x: matX + 3.5, y: matY - 0.15, z: -0.9, high: 4.2, time, colour: CORAL }));
  if (rock) scene.add(makeSeaRock({ x: rock.x, top: rock.height, seaLevel: SEA_LEVEL }));

  const palms = [
    { x: -4.3, z: -1.5, high: 8.2, lean: 2.7, on: home }, { x: -2.7, z: -3.5, high: 6.6, lean: 3.9, on: home },
    { x: matX + 2.4, z: -2.5, high: 7.4, lean: -0.5, on: target }, { x: matX - 1.9, z: -3, high: 6, lean: 3.7, on: target },
  ];
  for (const { on, ...palm } of palms) stage.addPalm(makePalm({ ...palm, y: on.heightAt(palm.x, palm.z) - 0.1, seed: Math.round(palm.x * 7), time }));
  for (const { x, z, on } of [{ x: 2.6, z: -2.2, on: home }, { x: matX - 3.2, z: -1.5, on: target }]) {
    const y = on.heightAt(x, z);
    scene.add(makeLanternPost([x, y, z]));
    stage.addLantern({ x: x + 0.34, y: y + 1.18, z, scale: 1.15, strength: 2.8 });
  }
  const rockFoot = (x: number, z: number) => (rock ? SEA_LEVEL + (2.1 - Math.hypot(x - rock.x, z)) * 1.2 : -99);
  const groundAt = (x: number, z: number) => Math.max(home.heightAt(x, z), target.heightAt(x, z), rockFoot(x, z));
  stage.world.setSeabed(groundAt, { left: -24, back: -22, width: matX + 48, length: 46 });

  const makeBuoy = buoyMaker();
  const buoys = buoyPlaces(matX, groundAt).map(({ metres, z }) => {
    const buoy = makeBuoy(metres);
    buoy.position.set(metres, SEA_LEVEL, z);
    return buoy;
  });
  scene.add(...buoys);

  // ---- cannon, parcel and dots

  const { cannon, barrel } = makeCannon();
  const parcel = makeParcel();
  parcel.visible = false;
  const aim = makeDots(AIM_DOTS, 1);
  const trail = makeDots(TRAIL_DOTS, 1);
  const trailBefore = makeDots(TRAIL_DOTS, 0.4);
  scene.add(cannon, parcel, aim.figure, trail.figure, trailBefore.figure);

  function drawAim() {
    barrel.rotation.z = MathUtils.degToRad(work.angle);
    aim.show(flying || isSolved ? [] : aimDots(work, matX));
  }
  function show(wanted: AngleLaunchWork) {
    const isSame = wanted.angle === work.angle && wanted.power === work.power;
    if (isSolved || isSame) return;
    work = { angle: wanted.angle, power: wanted.power };
    drawAim();
  }

  // ---- the sign that says how far the parcel came

  /** For a sign one metre tall. */
  const SIGN_WIDE = 2.6;
  let distance: { sign: Mesh; over: Vector3 } | null = null;
  function hideDistance() {
    if (!distance) return;
    scene.remove(distance.sign);
    freeTree(distance.sign);
    distance = null;
  }
  function showDistance({ metres, path }: Flight) {
    hideDistance();
    const number = metres.toLocaleString(document.documentElement.lang || undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const sign = label(`${number} m`, { wide: SIGN_WIDE, tall: 1, hasGrain: false });
    Object.assign(sign.material as MeshStandardMaterial, { depthTest: false, transparent: true }); // drawn after everything else, so nothing hides it
    sign.receiveShadow = false;
    sign.renderOrder = 5;
    sign.layers.set(1);
    scene.add(sign);
    const { x, y } = path[path.length - 1];
    distance = { sign, over: new Vector3(x, y + 4, 0) };
  }
  /** Keeps the sign turned to the camera, equally large from any distance and inside the picture. */
  function placeDistance() {
    if (!distance) return;
    const { camera } = stage;
    const { sign, over } = distance;
    const away = camera.position.distanceTo(over);
    const pictureWide = 2 * away * Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
    const tall = Math.min(away * 0.05, (pictureWide * 0.18) / SIGN_WIDE); // on a phone it must not hide the island
    const share = (SIGN_WIDE * tall) / pictureWide;
    const seen = over.clone().project(camera);
    seen.x = MathUtils.clamp(seen.x, -0.97 + share, 0.97 - share);
    sign.position.copy(seen.unproject(camera));
    sign.quaternion.copy(camera.quaternion);
    sign.scale.setScalar(tall);
  }

  // ---- launch and landing

  /** 1 right after the shot, 0 when the cannon stands still again. */
  let recoil = 0;
  let secondsSinceLanding = 0;

  function launch(flight: Flight) {
    hideDistance();
    trailBefore.show(landed ? trailOf(landed.path) : []);
    trail.show(trailOf(flight.path));
    trail.reveal(0);
    flying = flight;
    isFollowing = true;
    recoil = 1;
    parcel.visible = true;
    parcel.rotation.set(0, 0, 0);
    stage.watch = parcel.position;
    drawAim();
    stage.fitView();
    sound.boom();
    const mouth = new Vector3(Math.cos(barrel.rotation.z) * MOUTH, LAUNCH_HEIGHT + Math.sin(barrel.rotation.z) * MOUTH, 0);
    spray.burst(mouth, calm || light ? 5 : 26, { colour: 0xb9b6b0, up: 2.4, wide: 3, size: 0.8, seconds: 1.6, falls: -0.8, grows: 1.9, thick: 0.42 });
  }

  /** Sand and dust thrown up where the parcel comes down. */
  function throwDust(at: Vector3) {
    spray.burst(new Vector3(at.x, at.y - PARCEL_HALF + 0.1, at.z), calm || light ? 4 : 22, { colour: 0xb89a6c, up: 1.6, wide: 4.2, size: 0.55, seconds: 1, falls: 2.5, grows: 1.5, thick: 0.38 });
  }

  const staysOnIsland = ({ end }: Flight) => end === "mat" || end === "island";
  /** Draws a flight that is over. */
  function layFlight(flight: Flight) {
    landed = flight;
    trail.show(trailOf(flight.path));
    parcel.position.copy(endOf(flight));
    parcel.rotation.set(0, 0, 0);
    if (flight.end === "sea" || flight.end === "island") showDistance(flight);
  }

  function land() {
    if (!flying) return;
    const flight = flying;
    flying = null;
    stage.watch = null;
    secondsSinceLanding = 0;
    layFlight(flight);
    if (flight.end === "sea") {
      parcel.visible = false;
      stage.splash(parcel.position.x, 0, 1.35);
      sound.splash();
    } else {
      throwDust(parcel.position);
      sound.thud();
    }
  }

  // ---- movement

  function flyParcel(flight: Flight, seconds: number) {
    const lasts = lastsFor(flight);
    flight.gone += seconds * Math.max(calm ? FLIGHT.calmPace : FLIGHT.pace, lasts / FLIGHT.longestSeconds);
    if (flight.gone >= lasts) return land();
    const { x, y } = inPicture(positionAt(flight.gone, flight.work), flight.gone / lasts);
    parcel.position.set(x, y, 0);
    if (!calm) {
      parcel.rotation.z -= seconds * 4;
      parcel.rotation.x += seconds * 2;
    }
    trail.reveal(Math.floor(flight.gone / STEP_SECONDS / trailGap(flight.path)));
  }

  /** It bounces on an island, and slides into the sea from a rock or a cliff. */
  function settleParcel(flight: Flight, seconds: number) {
    if (!parcel.visible) return;
    secondsSinceLanding += seconds;
    if (staysOnIsland(flight)) {
      if (calm) return;
      const { up, tipped, slid } = bounceAt(secondsSinceLanding);
      parcel.position.copy(endOf(flight)).add(new Vector3(slid, up, 0));
      parcel.rotation.z = -tipped;
      return;
    }
    parcel.position.x -= seconds * 3;
    parcel.position.y -= seconds * (4 + secondsSinceLanding * 22);
    parcel.rotation.z += seconds * 5;
    if (parcel.position.y > SEA_LEVEL) return;
    parcel.visible = false;
    stage.splash(parcel.position.x, 0);
    sound.splash();
  }

  function rockBuoys(clock: number) {
    for (const buoy of buoys) {
      buoy.position.y = SEA_LEVEL + Math.sin(clock / 0.9 + buoy.position.x) * 0.16;
      buoy.rotation.z = Math.sin(clock / 1.1 + buoy.position.x * 2) * 0.05;
    }
  }

  stage.onMove((seconds, clock) => {
    if (flying) flyParcel(flying, seconds);
    else if (landed) settleParcel(landed, seconds);
    recoil = Math.max(0, recoil - seconds * 3.5);
    if (!calm) {
      cannon.position.x = -Math.sin(recoil * Math.PI) * 0.7;
      rockBuoys(clock);
    }
    placeDistance();
  });

  // ---- touch: a finger anywhere in the picture is what the cannon aims at

  const flightPlane = new Plane(new Vector3(0, 0, 1), 0);
  function aimAt(event: PointerEvent) {
    if (flying || isSolved || isFollowing) return;
    const at = stage.pointOn(event, flightPlane);
    if (!at) return;
    const angle = MathUtils.clamp(Math.round(MathUtils.radToDeg(Math.atan2(at.y - LAUNCH_HEIGHT, at.x))), FLATTEST, STEEPEST);
    if (angle !== work.angle) onChange({ ...work, angle });
  }
  function startAiming(event: PointerEvent) {
    box.setPointerCapture(event.pointerId);
    aimAt(event);
  }
  function keepAiming(event: PointerEvent) {
    if (box.hasPointerCapture(event.pointerId)) aimAt(event);
  }
  box.addEventListener("pointerdown", startAiming);
  box.addEventListener("pointermove", keepAiming);

  // ---- what lives here

  if (!light) {
    for (const shape of [home, target]) scene.add(makeBlowingSand(shape, { count: hasLittleRoom ? 260 : 620, time, pixels: stage.pixels }));
    const seaLife = makeSeaLife({ seaLevel: SEA_LEVEL, time, onSplash: stage.splash, fishCount: hasLittleRoom ? 20 : 40 });
    scene.add(seaLife.group);
    seaLife.settle([home, target], matX);
    if (!calm) stage.onMove(seaLife.move);
  }
  void stage.addChildren([
    { look: "girl", x: matX - 2.6, y: target.heightAt(matX - 2.6, 1.1), z: 1.1, scale: 2.3, facing: -0.75 },
    { look: "boy", x: matX + 2.5, y: target.heightAt(matX + 2.5, 0.8), z: 0.8, scale: 2.38, facing: -0.6 },
  ]);

  const [tryBefore, lastTry] = [tries.at(-2), tries.at(-1)];
  if (tryBefore) trailBefore.show(trailOf(flightOf(level, tryBefore.work, tryBefore.feedback).path));
  if (lastTry) {
    const flight = flightOf(level, lastTry.work, lastTry.feedback);
    layFlight(flight);
    parcel.visible = staysOnIsland(flight);
    secondsSinceLanding = Infinity; // it lies still
  }
  drawAim();
  stage.start();

  return {
    show,
    async play({ solved, feedback }, launched) {
      show(launched);
      const flight = flightOf(level, launched, feedback);
      launch(flight);
      const pace = Math.max(calm ? FLIGHT.calmPace : FLIGHT.pace, lastsFor(flight) / FLIGHT.longestSeconds);
      await stage.wait((lastsFor(flight) / pace) * 1000);
      land();
      isSolved = solved;
      drawAim();
      if (solved) stage.cheer(endOf(flight).add(new Vector3(0, 1.5, 0)), { up: 11, wide: 5.5, size: 0.3 });
      else sound.miss();
      await stage.wait(solved ? (calm ? LOOK_MS.solvedCalm : LOOK_MS.solved) : LOOK_MS.wrong);
      isFollowing = false;
      stage.fitView();
    },
    setSky: (name) => void stage.setSky(name),
    setSound: (isOn) => sound.turn(isOn),
    dispose() {
      box.removeEventListener("pointerdown", startAiming);
      box.removeEventListener("pointermove", keepAiming);
      stage.dispose();
    },
  };
};
