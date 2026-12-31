import { BufferGeometry, Color, Float32BufferAttribute, Group, type Material, MathUtils, Mesh, MeshStandardMaterial, SphereGeometry, type Vector3 } from "three";
import type { Spot } from "./common";

/* Children with natural bodies. Each body is described by rounded shapes that melt into each other; the skin is then laid over them once. */

// ---------------------------------------------------------------- shapes: how far a point is from each one (below 0 means inside)

const { lerp } = MathUtils;
const limit = (value: number) => Math.min(1, Math.max(0, value));

/** Joins two shapes with a soft fold of size {@code soft}. */
function melt(a: number, b: number, soft: number): number {
  const share = limit(0.5 + (0.5 * (b - a)) / soft);
  return lerp(b, a, share) - soft * share * (1 - share);
}

/** The point, then the middle of the egg, then its three radii. */
function egg(x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number): number {
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  const dz = (z - cz) / rz;
  const near = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const steep = Math.sqrt((dx / rx) ** 2 + (dy / ry) ** 2 + (dz / rz) ** 2);
  return steep ? (near * (near - 1)) / steep : -Math.min(rx, ry, rz);
}

/** The point, then a limb from a to b whose thickness changes on the way from {@code ra} to {@code rb}. */
function limb(x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, ra: number, rb: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const px = x - ax;
  const py = y - ay;
  const pz = z - az;
  const share = limit((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz));
  return Math.hypot(px - dx * share, py - dy * share, pz - dz * share) - lerp(ra, rb, share);
}

/** How far a point is from the body, and the colour of the body there. */
type Body = (x: number, y: number, z: number) => [distance: number, colour: number];

/** Lays a skin over a body between two corners. A smaller {@code step} is finer and slower. */
function skinOver(body: Body, [x0, y0, z0]: Spot, [x1, y1, z1]: Spot, step: number): BufferGeometry {
  const nx = Math.ceil((x1 - x0) / step) + 1;
  const ny = Math.ceil((y1 - y0) / step) + 1;
  const nz = Math.ceil((z1 - z0) / step) + 1;
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const field = new Float32Array(nx * ny * nz);
  /** Which point of the skin lies in each little box, or -1. */
  const corner = new Int32Array(nx * ny * nz).fill(-1);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) field[at(i, j, k)] = body(x0 + i * step, y0 + j * step, z0 + k * step)[0];

  const places: number[] = [];
  const normals: number[] = [];
  const colours: number[] = [];
  const faces: number[] = [];
  const colour = new Color();
  const tiny = step * 0.35;

  /** Puts a point where the skin passes through this little box, if it does. */
  const placePoint = (i: number, j: number, k: number) => {
    let crossings = 0;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    const edge = (ai: number, aj: number, ak: number, bi: number, bj: number, bk: number) => {
      const a = field[at(i + ai, j + aj, k + ak)];
      const b = field[at(i + bi, j + bj, k + bk)];
      if (a < 0 === b < 0) return;
      const share = a / (a - b);
      sx += lerp(ai, bi, share);
      sy += lerp(aj, bj, share);
      sz += lerp(ak, bk, share);
      crossings++;
    };
    for (const a of [0, 1]) {
      for (const b of [0, 1]) {
        edge(0, a, b, 1, a, b);
        edge(a, 0, b, a, 1, b);
        edge(a, b, 0, a, b, 1);
      }
    }
    if (!crossings) return;

    const x = x0 + (i + sx / crossings) * step;
    const y = y0 + (j + sy / crossings) * step;
    const z = z0 + (k + sz / crossings) * step;
    const slopeX = body(x + tiny, y, z)[0] - body(x - tiny, y, z)[0];
    const slopeY = body(x, y + tiny, z)[0] - body(x, y - tiny, z)[0];
    const slopeZ = body(x, y, z + tiny)[0] - body(x, y, z - tiny)[0];
    const size = Math.hypot(slopeX, slopeY, slopeZ) || 1;
    corner[at(i, j, k)] = places.length / 3;
    places.push(x, y, z);
    normals.push(slopeX / size, slopeY / size, slopeZ / size);
    colour.set(body(x, y, z)[1]);
    colours.push(colour.r, colour.g, colour.b);
  };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) placePoint(i, j, k);

  const face = (a: number, b: number, c: number, d: number, isInside: boolean) => {
    if (isInside) faces.push(a, b, c, a, c, d);
    else faces.push(a, c, b, a, d, c);
  };
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const here = field[at(i, j, k)] < 0;
        if (here !== field[at(i + 1, j, k)] < 0) face(corner[at(i, j - 1, k - 1)], corner[at(i, j, k - 1)], corner[at(i, j, k)], corner[at(i, j - 1, k)], here);
        if (here !== field[at(i, j + 1, k)] < 0) face(corner[at(i - 1, j, k - 1)], corner[at(i - 1, j, k)], corner[at(i, j, k)], corner[at(i, j, k - 1)], here);
        if (here !== field[at(i, j, k + 1)] < 0) face(corner[at(i - 1, j - 1, k)], corner[at(i, j - 1, k)], corner[at(i, j, k)], corner[at(i - 1, j, k)], here);
      }
    }
  }
  const skin = new BufferGeometry();
  skin.setAttribute("position", new Float32BufferAttribute(places, 3));
  skin.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  skin.setAttribute("color", new Float32BufferAttribute(colours, 3));
  skin.setIndex(faces);
  return skin;
}

// ---------------------------------------------------------------- one child, 1.3 metres tall, looking along +z

/** Skin, hair and clothes. */
interface ChildLook {
  skin: number;
  lips: number;
  hair: number;
  eye: number;
  top: number;
  topStripe: number;
  /** Shorts; not used with a dress. */
  bottom: number;
  shoe: number;
  hasDress: boolean;
  hasLongHair: boolean;
}

export const CHILDREN = {
  girl: { skin: 0x9a6444, lips: 0x8a4238, hair: 0x1d1410, eye: 0x3a2414, top: 0x6f4fb8, topStripe: 0xf3e9ff, bottom: 0x6f4fb8, shoe: 0xd8486a, hasDress: true, hasLongHair: true },
  boy: { skin: 0xdba27e, lips: 0xb4625a, hair: 0x4a2f1c, eye: 0x3f5a3a, top: 0xf0922a, topStripe: 0xfff3df, bottom: 0x2d4a6e, shoe: 0x2f7f86, hasDress: false, hasLongHair: false },
} satisfies Record<string, ChildLook>;
export type ChildName = keyof typeof CHILDREN;

const SHOULDER = { x: 0.121, y: 0.952 };
/** Below the shoulder. */
const ELBOW = -0.185;
const HEAD = 1.15;
const SOCK = 0xf4f2ec;
const SOLE = 0xf6f4ef;

/** Keeps the nearest of several shapes and its colour. */
function wardrobe(skin: number) {
  const nearest: [distance: number, colour: number] = [9, skin];
  const wear = (distance: number, colour: number) => {
    if (distance >= nearest[0]) return;
    nearest[0] = distance;
    nearest[1] = colour;
  };
  return { nearest, wear };
}

function trunkOf({ skin, top, topStripe, bottom, shoe, hasDress }: ChildLook): Body {
  return (x, y, z) => {
    const side = Math.abs(x);
    const { nearest, wear } = wardrobe(skin);

    let legs = limb(side, y, z, 0.068, 0.56, 0, 0.072, 0.335, 0.008, 0.058, 0.04);
    legs = melt(legs, limb(side, y, z, 0.072, 0.335, 0.008, 0.074, 0.22, -0.012, 0.038, 0.04), 0.03);
    legs = melt(legs, limb(side, y, z, 0.074, 0.22, -0.012, 0.076, 0.075, -0.006, 0.038, 0.025), 0.03);
    wear(legs, y < 0.135 ? SOCK : skin);
    const neck = limb(x, y, z, 0, 0.97, -0.008, 0, 1.09, 0.002, 0.037, 0.032);
    wear(neck, skin);
    const foot = melt(limb(side, y, z, 0.077, 0.04, -0.03, 0.084, 0.034, 0.078, 0.036, 0.033), limb(side, y, z, 0.077, 0.06, -0.018, 0.08, 0.05, 0.03, 0.034, 0.026), 0.03);
    wear(Math.max(foot, 0.004 - y), y < 0.02 ? SOLE : shoe);

    const folds = Math.sin(y * 60 + x * 22) * 0.0016 + Math.sin(x * 70 - y * 25 + z * 30) * 0.0014;
    let shirt = melt(egg(x, y, z, 0, 0.875, -0.002, 0.128, 0.135, 0.08), egg(x, y, z, 0, 0.725, 0.006, 0.122, 0.135, 0.092), 0.06);
    shirt = melt(shirt, limb(side, y, z, 0, 0.985, -0.004, 0.122, 0.958, -0.004, 0.044, 0.042), 0.05);
    shirt = Math.max(shirt, y - 1.006 + side * 0.14, 0.66 - y);
    if (hasDress) {
      const flare = lerp(0.098, 0.185, limit((0.76 - y) / 0.36));
      const ripple = Math.sin(Math.atan2(z, x) * 9) * 0.009 * limit((0.74 - y) / 0.3);
      const skirt = Math.max((Math.hypot(x, z * 1.18) - flare - ripple) * 0.85, y - 0.78, 0.405 - y);
      const isStripe = y < 0.425 || (y > 0.735 && y < 0.762);
      wear(melt(shirt, skirt, 0.035) + folds, isStripe ? topStripe : top);
      return nearest;
    }
    const isStripe = y > 0.8 && y < 0.9 && Math.floor((y - 0.8) / 0.025) % 2 === 0;
    wear(shirt + folds, isStripe ? topStripe : top);
    const shorts = melt(egg(x, y, z, 0, 0.645, 0, 0.116, 0.08, 0.086), limb(side, y, z, 0.06, 0.62, 0, 0.077, 0.4, 0.004, 0.074, 0.07), 0.04);
    wear(Math.max(shorts, 0.385 - y) + folds * 1.3, Math.abs(side - 0.135) < 0.012 ? topStripe : bottom);
    return nearest;
  };
}

/** Each lock of the fringe: where it starts, where it ends, and how low it hangs. */
const FRINGE = [[-0.03, 0.03, 0.062], [0.012, 0.052, 0.056], [-0.05, -0.058, 0.046]];

function headOf({ skin, lips, hair, hasLongHair }: ChildLook): Body {
  return (x, y, z) => {
    const side = Math.abs(x);
    const { nearest, wear } = wardrobe(skin);

    let face = melt(egg(x, y, z, 0, 0.026, -0.01, 0.076, 0.09, 0.09), egg(x, y, z, 0, -0.04, 0.02, 0.057, 0.062, 0.061), 0.05);
    const cheek = egg(side, y, z, 0.034, -0.03, 0.056, 0.027, 0.024, 0.023);
    face = melt(face, cheek, 0.03);
    const eyeHollow = Math.hypot(side - 0.03, y - 0.004, z - 0.092) - 0.015;
    face = -melt(-face, eyeHollow, 0.014);
    const nose = limb(x, y, z, 0, 0.004, 0.078, 0, -0.02, 0.086, 0.006, 0.0095);
    face = melt(face, nose, 0.016);
    const ear = egg(side, y, z, 0.078, -0.012, -0.006, 0.01, 0.022, 0.015);
    face = melt(face, ear, 0.008);
    const neck = limb(x, y, z, 0, -0.07, -0.02, 0, -0.13, -0.012, 0.032, 0.033);
    wear(melt(face, neck, 0.03), skin);

    // The corners of the mouth turn up: a smile.
    const mouth = Math.min(limb(side, y, z, 0, -0.06, 0.0775, 0.013, -0.058, 0.0765, 0.0046, 0.0042), limb(side, y, z, 0.013, -0.058, 0.0765, 0.025, -0.05, 0.0715, 0.0042, 0.0026));
    wear(mouth, lips);
    const eyebrow = limb(side, y, z, 0.017, 0.029, 0.0795, 0.043, 0.03, 0.067, 0.003, 0.002);
    wear(eyebrow, hair);

    const strands = Math.sin(Math.atan2(x, z + 0.02) * 38 + y * 20) * 0.0016 + Math.sin(x * 210 + y * 130) * 0.001;
    const hairline = (-0.62 * (y - 0.072) + 0.78 * (z - 0.06)) * 0.95 + Math.sin(x * 95) * 0.004;
    let cap = Math.max(egg(x, y, z, 0, 0.036, -0.017, 0.086, 0.098, 0.097) + strands, hairline);
    for (const [fromX, toX, low] of FRINGE) cap = melt(cap, limb(x, y, z, fromX, 0.108, 0.04, toX, low, 0.07, 0.022, 0.01) + strands, 0.014);
    if (hasLongHair) {
      cap = melt(cap, limb(x * 0.82, y, z * 1.25, 0, 0.02, -0.085, 0, -0.15, -0.075, 0.07, 0.046) + strands * 1.6, 0.03);
      cap = melt(cap, limb(side, y, z, 0.072, 0.03, -0.012, 0.07, -0.095, -0.01, 0.02, 0.013) + strands, 0.02);
    }
    wear(cap, hair);
    return nearest;
  };
}

const upperArmOf = ({ skin, top, topStripe }: ChildLook): Body => (x, y, z) => {
  const arm = limb(x, y, z, 0, 0, 0, 0, ELBOW, 0, 0.033, 0.0275);
  const sleeve = Math.max(limb(x, y, z, 0, 0.004, 0, 0, -0.12, 0, 0.042, 0.05), -0.118 - y);
  if (sleeve >= arm) return [arm, skin];
  return [sleeve, y < -0.103 ? topStripe : top];
};

const lowerArmOf = ({ skin }: ChildLook): Body => (x, y, z) => {
  let arm = melt(limb(x, y, z, 0, 0, 0, 0, -0.06, 0.002, 0.0275, 0.028), limb(x, y, z, 0, -0.06, 0.002, 0, -0.165, 0, 0.027, 0.0185), 0.02);
  const palm = egg(x, y, z, 0, -0.2, 0, 0.013, 0.032, 0.025);
  arm = melt(arm, palm, 0.016);
  const thumb = limb(x, y, z, 0.002, -0.186, 0.018, 0.004, -0.216, 0.038, 0.009, 0.007);
  arm = melt(arm, thumb, 0.01);
  for (let finger = 0; finger < 4; finger++) {
    const tipY = -0.262 + Math.abs(finger - 1.6) * 0.006;
    arm = melt(arm, limb(x, y, z, 0, -0.222, -0.018 + finger * 0.012, 0.006, tipY, -0.021 + finger * 0.014, 0.0072, 0.0056), 0.005);
  }
  return [arm, skin];
};

const PARTS = ["trunk", "head", "upperArm", "lowerArm"] as const;
type Part = (typeof PARTS)[number];

const MAKE: Record<Part, (look: ChildLook) => BufferGeometry> = {
  trunk(look) {
    const wide = look.hasDress ? 0.23 : 0.19;
    const deep = look.hasDress ? 0.2 : 0.13;
    return skinOver(trunkOf(look), [-wide, -0.02, -deep], [wide, 1.13, deep], 0.0095);
  },
  head: (look) => skinOver(headOf(look), [-0.115, -0.2, -0.165], [0.115, 0.155, 0.115], 0.0058),
  upperArm: (look) => skinOver(upperArmOf(look), [-0.065, -0.23, -0.065], [0.065, 0.06, 0.065], 0.0085),
  lowerArm: (look) => skinOver(lowerArmOf(look), [-0.045, -0.285, -0.045], [0.045, 0.04, 0.055], 0.0055),
};

/**
 * A part is the slowest thing to work out, so it is kept for the next round's scene. A scene that closes takes it off its
 * graphics card only; the next one sends it there again.
 */
const skins = new Map<string, BufferGeometry>();

function partOf(name: ChildName, part: Part): BufferGeometry {
  const key = `${part}-${name}`;
  const known = skins.get(key);
  if (known) return known;
  const skin = MAKE[part](CHILDREN[name]);
  skins.set(key, skin);
  return skin;
}

/** Works out the bodies ahead of time, one small piece per free moment, so that the game itself opens at once. Stops when they are no longer {@code areWanted}. */
export async function prepareChildren(names: ChildName[], areWanted: () => boolean = () => true): Promise<void> {
  for (const name of new Set(names)) {
    for (const part of PARTS) {
      if (!areWanted()) return;
      partOf(name, part);
      await new Promise((resolve) => setTimeout(resolve));
    }
  }
}

// ---------------------------------------------------------------- the figure and how it moves

export interface ChildPlace {
  x: number;
  y: number;
  z: number;
  /** 1 is 1.3 metres tall. */
  scale: number;
  /** Radians; 0 looks along +z, towards the camera. */
  facing: number;
}

interface Arm {
  /** -1 or 1. */
  side: number;
  upper: Group;
  lower: Group;
  /** Radians away from the body, and at the elbow. Set by the first movement. */
  out: number | null;
  bend: number | null;
}

export interface Child {
  figure: Group;
  body: Group;
  head: Group;
  arms: Arm[];
  ground: number;
  facing: number;
  /** Seconds that this child is ahead of the clock, so that no two move alike. */
  start: number;
  /** How far it is into cheering, 0 to 1. */
  cheer: number;
}

const EYE = { x: 0.0295, y: 0.003, z: 0.0665 };

export function makeChild(name: ChildName, { x, y, z, scale, facing }: ChildPlace): Child {
  const look = CHILDREN[name];
  const skinPaint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.68, envMapIntensity: 0.55 });
  const eyeWhite = new MeshStandardMaterial({ color: 0xf5f2ec, roughness: 0.2 });
  const pupil = new MeshStandardMaterial({ color: 0x0c0908, roughness: 0.1 });
  const iris = new MeshStandardMaterial({ color: look.eye, roughness: 0.15 });
  const lid = new MeshStandardMaterial({ color: look.skin, roughness: 0.68, envMapIntensity: 0.55 });
  const lash = new MeshStandardMaterial({ color: look.hair, roughness: 0.8 });
  const skinned = (part: Part) => {
    const mesh = new Mesh(partOf(name, part), skinPaint);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  const figure = new Group();
  const body = new Group();
  const head = new Group();
  body.add(skinned("trunk"));
  head.add(skinned("head"));
  head.position.y = HEAD;

  const balls: [radius: number, forward: number, paint: Material][] = [[0.0148, 0, eyeWhite], [0.0106, 0.0055, iris], [0.006, 0.0108, pupil]];
  const covers: [radius: number, reach: number, paint: Material][] = [[0.0162, 0.265, lash], [0.0165, 0.235, lid]];
  const arms = [-1, 1].map((side): Arm => {
    for (const [radius, forward, paint] of balls) {
      const ball = new Mesh(new SphereGeometry(radius, 14, 10), paint);
      ball.position.set(side * EYE.x, EYE.y, EYE.z + forward);
      head.add(ball);
    }
    for (const [radius, reach, paint] of covers) {
      const cover = new Mesh(new SphereGeometry(radius, 18, 8, 0, Math.PI * 2, 0, Math.PI * reach), paint);
      cover.position.set(side * EYE.x, EYE.y, EYE.z);
      cover.rotation.x = 0.26;
      head.add(cover);
    }
    const upper = new Group();
    const lower = new Group();
    upper.add(skinned("upperArm"), lower);
    lower.add(skinned("lowerArm"));
    lower.position.y = ELBOW;
    lower.scale.x = side;
    upper.position.set(side * SHOULDER.x, SHOULDER.y, -0.004);
    body.add(upper);
    return { side, upper, lower, out: null, bend: null };
  });

  body.add(head);
  figure.add(body);
  figure.position.set(x, y, z);
  figure.scale.setScalar(scale);
  figure.rotation.y = facing;
  return { figure, body, head, arms, ground: y, facing, start: x * 1.7, cheer: 0 };
}

/** Moves a child: waiting (looks about, waves) or cheering (both arms up, jumping). {@code watch} is what it follows with its eyes, if anything. */
export function moveChild(child: Child, seconds: number, { isCheering, watch }: { isCheering: boolean; watch: Vector3 | null }): void {
  const { figure, body, head, arms, ground, facing, start } = child;
  const t = seconds + start;
  child.cheer = lerp(child.cheer, isCheering ? 1 : 0, 0.12);
  const { cheer } = child;
  figure.position.y = ground + Math.max(0, Math.sin(t * 7)) * 0.75 * cheer;
  body.rotation.z = Math.sin(t * 1.1) * 0.025;
  body.rotation.x = Math.sin(t * 0.8) * 0.012;

  let turn = Math.sin(t * 0.5) * 0.35;
  let nod = Math.sin(t * 0.37) * 0.06;
  if (watch) {
    const dx = watch.x - figure.position.x;
    const dy = watch.y - figure.position.y - 2.3;
    const dz = watch.z - figure.position.z;
    const across = Math.atan2(dx, dz) - facing;
    turn = MathUtils.clamp(Math.atan2(Math.sin(across), Math.cos(across)), -1.1, 1.1);
    nod = -MathUtils.clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.3, 0.7);
  }
  head.rotation.y = lerp(head.rotation.y, turn, 0.08);
  head.rotation.x = lerp(head.rotation.x, nod, 0.08);

  const isWaving = Math.sin(t * 0.45) > -0.2 && !watch;
  const wavingSide = start % 2 > 1 ? 1 : -1;
  for (const arm of arms) {
    const waves = isWaving && arm.side === wavingSide;
    const waitingOut = waves ? 2.35 : 0.16 + Math.sin(t * 1.1 + arm.side) * 0.03;
    const waitingBend = waves ? 0.45 + Math.sin(t * 6) * 0.38 : 0.06;
    const out = lerp(waitingOut, 2.75 + Math.sin(t * 14 + arm.side) * 0.16, cheer);
    const bend = lerp(waitingBend, 0.2, cheer);
    arm.out = lerp(arm.out ?? out, out, 0.12);
    arm.bend = lerp(arm.bend ?? bend, bend, 0.2);
    arm.upper.rotation.z = arm.side * arm.out;
    arm.lower.rotation.z = arm.side * arm.bend;
    arm.lower.rotation.x = -0.18 * (1 - cheer);
  }
}
