import {
  type BufferGeometry, CanvasTexture, CapsuleGeometry, Color, type ColorRepresentation, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, MathUtils, Mesh,
  MeshStandardMaterial, Shape, ShapeGeometry, SphereGeometry, SplineCurve, SRGBColorSpace, Vector2, Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { noise, randomAt, type Spot } from "./common";

/* Small animals of the shore: a crab that runs sideways and a butterfly that visits. */

// ---------------------------------------------------------------- crab

type PaintAt = (colour: Color, x: number, y: number, z: number) => void;

function coloured(shape: BufferGeometry, paintAt: PaintAt): BufferGeometry {
  const plain = shape.index ? shape.toNonIndexed() : shape;
  plain.deleteAttribute("uv");
  const { position } = plain.attributes;
  const colours: number[] = [];
  const colour = new Color();
  for (let i = 0; i < position.count; i++) {
    paintAt(colour, position.getX(i), position.getY(i), position.getZ(i));
    colours.push(colour.r, colour.g, colour.b);
  }
  plain.setAttribute("color", new Float32BufferAttribute(colours, 3));
  return plain;
}

/** Red with paler spots on its back, and pale below. */
const crabRed: PaintAt = (colour, x, y, z) => {
  const isBelly = y < -0.03;
  colour.setHSL(0.028 + noise(x * 9 + 4, z * 9 + 4) * 0.03, 0.86, isBelly ? 0.4 : 0.13 + noise(x * 14, z * 14 + y * 6) * 0.15);
};

/** One stretch of a leg, thicker at its root, from the origin along x. */
const stretchOf = (long: number, thick: number, thin: number) =>
  coloured(new CylinderGeometry(thin, thick, long, 8).rotateZ(-Math.PI / 2).translate(long / 2, 0, 0), crabRed);

function crabShell(): BufferGeometry {
  const shell = new SphereGeometry(0.26, 30, 20).scale(1.25, 0.48, 0.92);
  const corners = shell.attributes.position;
  for (let i = 0; i < corners.count; i++) {
    const x = corners.getX(i);
    const y = corners.getY(i);
    const z = corners.getZ(i);
    const rough = 1 + (y > 0 ? noise(x * 16, z * 16) * 0.07 : 0);
    corners.setXYZ(i, x * rough, y * rough, z * rough * (1 + x * x * 0.4));
  }
  shell.computeVertexNormals();
  return coloured(shell, crabRed);
}

export interface CrabOptions {
  /** It stays between {@code left} and {@code right}, at one {@code z}. */
  left: number;
  right: number;
  z: number;
  scale?: number;
}

export interface Animal {
  figure: Group;
  move(seconds: number): void;
}

const CRAB_STANDS = 0.17;
const LEGS_A_SIDE = 4;

/** A crab that waits, looks about, and scuttles sideways along the front of a place. {@code heightAt(x, z)} is the ground. */
export function makeCrab({ heightAt, left, right, z, scale = 1 }: CrabOptions & { heightAt: (x: number, z: number) => number }): Animal {
  const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, envMapIntensity: 0.7 });
  const add = (shape: BufferGeometry, parent: Group): Mesh => {
    const mesh = new Mesh(shape, paint);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const figure = new Group();
  const body = new Group();
  const legs: { root: Group; knee: Group; late: number }[] = [];
  const movingJaws: Mesh[] = [];
  figure.add(body);
  add(crabShell(), body);

  for (const side of [-1, 1]) {
    const stalk = coloured(new CylinderGeometry(0.012, 0.016, 0.12, 8).translate(side * 0.09, 0.15, 0.19), crabRed);
    const eye = coloured(new SphereGeometry(0.028, 12, 10).translate(side * 0.09, 0.22, 0.19), (colour) => colour.set(0x0b0a0a));
    add(mergeGeometries([stalk, eye]), body);

    for (let i = 0; i < LEGS_A_SIDE; i++) {
      const root = new Group();
      const knee = new Group();
      const turn = (i - 1.5) * 0.42;
      root.position.set(side * 0.24, -0.02, -0.02 - (i - 1.5) * 0.085);
      root.rotation.y = side > 0 ? turn : Math.PI - turn;
      add(stretchOf(0.22, 0.03, 0.024), root);
      knee.position.x = 0.22;
      add(stretchOf(0.27, 0.024, 0.006), knee);
      root.add(knee);
      body.add(root);
      legs.push({ root, knee, late: i * 1.7 + (side > 0 ? 0 : 1) });
    }

    const arm = new Group();
    const hand = new Group();
    arm.position.set(side * 0.22, 0, 0.16);
    arm.rotation.y = side > 0 ? -0.75 : -Math.PI + 0.75;
    add(stretchOf(0.2, 0.036, 0.034), arm);
    hand.position.x = 0.2;
    hand.rotation.y = side * -0.75;
    add(coloured(new SphereGeometry(0.085, 18, 14).scale(1.35, 0.75, 0.85).translate(0.08, 0, 0), crabRed), hand);
    for (const jawSide of [-1, 1]) {
      const jaw = add(coloured(new ConeGeometry(0.04, 0.17, 10).rotateZ(-Math.PI / 2).translate(0.09, 0, 0), crabRed), hand);
      jaw.position.set(0.14, 0, jawSide * 0.034);
      jaw.rotation.y = jawSide * -0.22;
      if (jawSide > 0) movingJaws.push(jaw);
    }
    hand.scale.setScalar(side > 0 ? 1.25 : 1); // one claw is larger
    arm.add(hand);
    body.add(arm);
  }
  figure.scale.setScalar(scale);

  let x = left + (right - left) * 0.3;
  let goal = x;
  let secondsToWait = 2;
  let beat = 0;
  let seconds = 0;
  const isRunning = () => Math.abs(goal - x) > 0.03;
  const chooseGoal = () => {
    goal = left + Math.random() * (right - left);
    if (Math.abs(goal - x) < 1) goal = x > (left + right) / 2 ? left : right;
  };
  const pose = () => {
    figure.position.set(x, heightAt(x, z), z);
    body.position.y = CRAB_STANDS + (isRunning() ? Math.abs(Math.sin(beat)) * 0.02 : Math.sin(seconds * 1.6) * 0.006);
    body.rotation.y = Math.sin(seconds * 0.5) * 0.14;
    for (const { root, knee, late } of legs) {
      const step = isRunning() ? Math.sin(beat + late) : 0;
      root.rotation.z = 0.55 + Math.max(0, step) * 0.35;
      knee.rotation.z = -1.35 - step * 0.22;
    }
    movingJaws.forEach((jaw, i) => { jaw.rotation.y = -0.22 - Math.max(0, Math.sin(seconds * 2.2 + i * 2)) * 0.3; });
  };
  pose();

  return {
    figure,
    move(passed) {
      seconds += passed;
      secondsToWait -= passed;
      if (isRunning()) {
        const pace = Math.min(2.1, Math.abs(goal - x) * 3 + 0.3);
        x += Math.sign(goal - x) * pace * passed;
        beat += passed * 19 * Math.min(1, pace);
        secondsToWait = 1.2 + Math.random() * 3.5;
      } else if (secondsToWait <= 0) {
        chooseGoal();
      }
      pose();
    },
  };
}

// ---------------------------------------------------------------- butterfly

export interface ButterflyOptions {
  /** Where it rests. Keep them away from what must be read. */
  places: Spot[];
  scale?: number;
  colour?: ColorRepresentation;
}

const WING_EDGE = "#1a120c";
const WING_SPOTS = "#fff3dc";
const FRONT_WING: [number, number][] = [[0, 0], [0.1, 0.2], [0.34, 0.36], [0.42, 0.26], [0.34, 0.06], [0.16, -0.02], [0, 0]];
const BACK_WING: [number, number][] = [[0, 0], [0.18, 0], [0.31, -0.1], [0.27, -0.27], [0.13, -0.27], [0.03, -0.12], [0, 0]];

/** A wing lying flat, with the picture stretched from its root to its tip. */
function wingOf(outline: [number, number][]): ShapeGeometry {
  const wing = new ShapeGeometry(new Shape(new SplineCurve(outline.map(([x, y]) => new Vector2(x, y))).getPoints(40)), 1);
  const long = Math.max(...outline.map(([x]) => x));
  const { position, uv } = wing.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / long, 0.5 + (position.getY(i) / long) * 0.6);
  return wing.rotateX(-Math.PI / 2);
}

function wingPicture(middle: Color): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const pen = canvas.getContext("2d")!;
  const light = pen.createRadialGradient(20, 128, 20, 60, 128, 210);
  light.addColorStop(0, "#" + middle.clone().offsetHSL(0, 0, 0.12).getHexString());
  light.addColorStop(0.62, "#" + middle.getHexString());
  light.addColorStop(0.74, WING_EDGE);
  pen.fillStyle = light;
  pen.fillRect(0, 0, 256, 256);

  pen.strokeStyle = WING_EDGE;
  pen.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    pen.beginPath();
    pen.moveTo(0, 128);
    pen.quadraticCurveTo(110, 128 + (i - 4) * 18, 256, 128 + (i - 4) * 46);
    pen.stroke();
  }
  pen.fillStyle = WING_SPOTS;
  for (let i = 0; i < 26; i++) {
    pen.beginPath();
    pen.arc(188 + randomAt(i, 2) * 58, randomAt(i, 3) * 256, 2.5 + randomAt(i, 4) * 4, 0, Math.PI * 2);
    pen.fill();
  }
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  return picture;
}

/** A butterfly that flutters between its places and rests on them. */
export function makeButterfly({ places, scale = 1, colour = 0xf08a24 }: ButterflyOptions): Animal {
  const figure = new Group();
  const picture = wingPicture(new Color(colour));
  const paint = new MeshStandardMaterial({ map: picture, side: DoubleSide, roughness: 0.8, emissive: 0xffffff, emissiveMap: picture, emissiveIntensity: 0.12 });
  const front = wingOf(FRONT_WING);
  const back = wingOf(BACK_WING);
  const wings = [1, -1].map((side) => {
    const joint = new Group();
    const mirror = new Group();
    mirror.scale.x = side;
    mirror.add(new Mesh(front, paint), new Mesh(back, paint));
    joint.add(mirror);
    joint.position.x = side * 0.012;
    figure.add(joint);
    return { joint, side };
  });
  const dark = new MeshStandardMaterial({ color: 0x1c140e, roughness: 0.9 });
  figure.add(new Mesh(new CapsuleGeometry(0.018, 0.24, 6, 10).rotateX(Math.PI / 2), dark));
  for (const side of [1, -1]) {
    const feeler = new Mesh(new CylinderGeometry(0.003, 0.003, 0.16, 5).translate(0, 0.08, 0), dark);
    feeler.position.z = -0.13;
    feeler.rotation.set(-1, 0, side * -0.35);
    figure.add(feeler);
  }
  figure.scale.setScalar(scale);
  figure.traverse((part) => part.layers.set(1));

  let from = new Vector3(...places[0]);
  let to = from.clone();
  /** How much of the flight is done; 1 while it rests. */
  let gone = 1;
  let flightSeconds = 1;
  let secondsToRest = 3;
  let seconds = 0;
  let restsAt = 0;
  figure.position.copy(from);

  const takeOff = () => {
    // Any other place than this one.
    if (places.length > 1) restsAt = (restsAt + 1 + Math.floor(Math.random() * (places.length - 1))) % places.length;
    from = figure.position.clone();
    to = new Vector3(...places[restsAt]);
    gone = 0;
    flightSeconds = 2.4 + from.distanceTo(to) * 0.55;
    secondsToRest = 2.5 + Math.random() * 4;
  };
  const fly = (passed: number) => {
    gone = Math.min(1, gone + passed / flightSeconds);
    const before = figure.position.clone();
    const flutter = new Vector3(Math.sin(seconds * 2.7) * 0.35, Math.sin(seconds * 5.3) * 0.16 + 1.1, Math.sin(seconds * 2.1) * 0.3);
    figure.position.lerpVectors(from, to, MathUtils.smoothstep(gone, 0, 1)).addScaledVector(flutter, Math.sin(gone * Math.PI));
    const way = figure.position.clone().sub(before);
    if (way.lengthSq() > 1e-8) figure.rotation.y = Math.atan2(-way.x, -way.z);
  };

  return {
    figure,
    move(passed) {
      seconds += passed;
      if (gone < 1) {
        fly(passed);
      } else {
        secondsToRest -= passed;
        if (secondsToRest <= 0) takeOff();
      }
      const isResting = gone >= 1;
      const open = isResting ? 0.75 + Math.sin(seconds * 1.7) * 0.55 : 0.35 + Math.sin(seconds * 26) * 0.95;
      for (const { joint, side } of wings) joint.rotation.z = side * open;
    },
  };
}
