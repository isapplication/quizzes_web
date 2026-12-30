import {
  BoxGeometry, BufferAttribute, BufferGeometry, type Color, ConeGeometry, CylinderGeometry, EdgesGeometry, ExtrudeGeometry, Group, InstancedMesh, type Intersection, type Material, Matrix4, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, Object3D, type PerspectiveCamera, Quaternion, type Raycaster, Shape, SphereGeometry, Sprite, SpriteMaterial, Vector3,
} from "three";
import type { OpenPicture3D } from "@/lib/picture3d";
import { type CubeStack, type CutSlices, isSeenFrom, type PlainSolid, type Point, SHAPES, type Solid, type SolidShape } from "@/lib/solids";
import { type Dress, type Motion, openStage, type Scene3D } from "./stage";

/*
 * Turn and find in 3D: a stack of cubes, a cut cake or a simple solid, drawn from the same object as the flat pictures
 * (lib/solids.ts). A letter is drawn only while its part is turned to the reader, so finding it means turning the solid.
 */

export interface SolidView3D { solid: Solid; upsideDown: boolean; chosen: string | null }

const TIP_OVER_MS = 520;
const LETTER = 0.46;
/** How near a letter a finger must come, in the solid's own units: about as wide as a thumb on a phone. */
const REACH = 0.4;
const CUBE = 0.93;
const CAKE = { radius: 1.5, high: 0.7, gap: 0.05 };

const INK = "var(--card-ink, var(--text))";
const CARD = "var(--card, var(--surface))";
const ACT = "var(--j-act, var(--pc))";
const mixed = (percent: number) => `color-mix(in oklab, ${INK} ${percent}%, ${CARD})`;

interface Thing { root: Group; wide: number; high: number }
type Paint = (css: string) => Material;

function painter(dress: Dress): Paint {
  return (css) => {
    const color: Color = dress.colour(css);
    return dress.drawing === "FULL" ? new MeshStandardMaterial({ color, roughness: 0.5, metalness: 0 }) : new MeshLambertMaterial({ color });
  };
}

function shaded<T extends Mesh>(thing: T): T {
  thing.castShadow = thing.receiveShadow = true;
  return thing;
}

function many(geometry: BufferGeometry, material: Material, places: Matrix4[]): InstancedMesh {
  const all = new InstancedMesh(geometry, material, places.length);
  places.forEach((at, i) => all.setMatrixAt(i, at));
  return shaded(all);
}

// ---------------------------------------------------------------- a stack

/** Each cube a little smaller than its place, with a dark core across the gaps, so that every cube can be told apart. */
function stackThing({ heights, asks }: CubeStack, paint: Paint): Thing {
  const deep = heights.length;
  const wide = heights[0].length;
  const highest = Math.max(1, ...heights.flat());
  const cubes: Matrix4[] = [];
  const cores: Matrix4[] = [];
  const core = (x: number, y: number, z: number, along: "x" | "y" | "z") =>
    cores.push(new Matrix4().makeTranslation(x, y, z).scale(new Vector3(along === "x" ? 0.2 : 0.87, along === "y" ? 0.2 : 0.87, along === "z" ? 0.2 : 0.87)));
  heights.forEach((row, r) => row.forEach((high, c) => {
    const [x, z] = [c - (wide - 1) / 2, r - (deep - 1) / 2];
    for (let y = 0; y < high; y++) {
      cubes.push(new Matrix4().makeTranslation(x, y + 0.5, z));
      if (y > 0) core(x, y, z, "y");
      if (y < (row[c + 1] ?? 0)) core(x + 0.5, y + 0.5, z, "x");
      if (y < (heights[r + 1]?.[c] ?? 0)) core(x, y + 0.5, z + 0.5, "z");
    }
  }));
  const root = new Group();
  root.add(many(new BoxGeometry(CUBE, CUBE, CUBE), paint(`color-mix(in oklab, ${ACT} 45%, white)`), cubes));
  if (cores.length > 0) root.add(many(new BoxGeometry(1, 1, 1), paint(mixed(70)), cores));
  if (asks) root.add(frontArrow(deep, paint));
  return { root, wide: Math.hypot(wide / 2, deep / 2 + (asks ? 0.95 : 0)), high: highest };
}

/** Lies on the table before the stack and points at its front. */
function frontArrow(deep: number, paint: Paint): Mesh {
  const shape = new Shape();
  shape.moveTo(-0.3, 0).lineTo(0.3, 0).lineTo(0, 0.55).lineTo(-0.3, 0);
  const arrow = shaded(new Mesh(new ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false }).rotateX(-Math.PI / 2), paint(mixed(80))));
  arrow.position.z = deep / 2 + 0.85;
  return arrow;
}

// ---------------------------------------------------------------- a cut cake or bar

/** A coloured slice also has a berry on top: never told by colour alone. */
function slicesThing({ cut, coloured }: CutSlices, paint: Paint): Thing {
  const root = new Group();
  const paints = [paint(mixed(12)), paint(`color-mix(in oklab, ${ACT} 70%, white)`)];
  const berries: Matrix4[] = [];
  const count = coloured.length;
  const place = CAKE.radius * 2.4 / count;
  coloured.forEach((isColoured, i) => {
    const middle = Math.PI / 2 - ((i + 0.5) * 2 * Math.PI) / count;
    const geometry = cut === "ROUND" ? wedge(middle, Math.PI / count) : new BoxGeometry(place - CAKE.gap, CAKE.high, 1.1).translate(0, CAKE.high / 2, 0);
    const slice = shaded(new Mesh(geometry, paints[isColoured ? 1 : 0]));
    const at = cut === "ROUND" ? new Vector3(Math.cos(middle), 0, -Math.sin(middle)).multiplyScalar(CAKE.radius * 0.62) : new Vector3((i - (count - 1) / 2) * place, 0, 0);
    if (cut === "BAR") slice.position.copy(at);
    root.add(slice);
    if (isColoured) berries.push(new Matrix4().makeTranslation(at.x, CAKE.high + 0.06, at.z));
  });
  root.add(many(new SphereGeometry(0.12, 14, 10), paint(mixed(85)), berries));
  return { root, wide: cut === "ROUND" ? CAKE.radius : Math.hypot((place * count) / 2, 0.55), high: CAKE.high + 0.18 };
}

function wedge(middle: number, half: number): BufferGeometry {
  // Moved out a little from the middle, so that there is an even gap between two slices.
  const out = CAKE.gap / 2 / Math.sin(half);
  const shape = new Shape();
  shape.moveTo(0, 0).absarc(0, 0, CAKE.radius - out, middle - half, middle + half, false).lineTo(0, 0);
  return new ExtrudeGeometry(shape, { depth: CAKE.high, bevelEnabled: false, curveSegments: 14 }).translate(Math.cos(middle) * out, Math.sin(middle) * out, 0).rotateX(-Math.PI / 2);
}

// ---------------------------------------------------------------- a solid

function solidGeometry(shape: SolidShape): BufferGeometry {
  if (shape === "CYLINDER") return new CylinderGeometry(0.8, 0.8, 1.6, 48);
  if (shape === "CONE") return new ConeGeometry(0.9, 1.6, 48);
  const { corners, sides } = SHAPES[shape];
  const at = sides.flatMap(({ corners: c }) => c.slice(2).flatMap((_, i) => [c[0], c[i + 1], c[i + 2]].flatMap((corner) => corners[corner])));
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  geometry.computeVertexNormals();
  return geometry;
}

const UP = new Vector3(0, 1, 0);

/** Its edges as thin rods: a line one dot wide would be lost on a sharp screen. */
function rods(geometry: BufferGeometry, material: Material): InstancedMesh {
  const lines = new EdgesGeometry(geometry, 30);
  const ends = lines.getAttribute("position");
  const places: Matrix4[] = [];
  for (let i = 0; i < ends.count; i += 2) {
    const from = new Vector3().fromBufferAttribute(ends, i);
    const along = new Vector3().fromBufferAttribute(ends, i + 1).sub(from);
    const turned = new Quaternion().setFromUnitVectors(UP, along.clone().normalize());
    places.push(new Matrix4().compose(from.addScaledVector(along, 0.5), turned, new Vector3(1, along.length(), 1)));
  }
  lines.dispose();
  return many(new CylinderGeometry(0.02, 0.02, 1, 8), material, places);
}

/** What a finger can hit: the letters the reader sees, the nearest one first. */
class Letters extends Object3D {
  constructor(private readonly marks: Sprite[]) { super(); }

  raycast(caster: Raycaster, hits: Intersection[]): void {
    this.marks.forEach((mark, i) => {
      if (!mark.visible) return;
      const at = mark.getWorldPosition(new Vector3());
      const distance = caster.ray.distanceToPoint(at);
      if (distance < REACH) hits.push({ distance, point: at, object: this, instanceId: i });
    });
  }
}

export function solidScene(first: SolidView3D, dress: Dress): Scene3D<SolidView3D> {
  const paint = painter(dress);
  const { solid } = first;
  if (solid.kind !== "SOLID") {
    const thing = solid.kind === "CUBES" ? stackThing(solid, paint) : slicesThing(solid, paint);
    return { ...thing, wide: thing.wide + 0.1, show: () => [] };
  }
  return letteredScene(solid, first, dress, paint);
}

function letteredScene(solid: PlainSolid, first: SolidView3D, dress: Dress, paint: Paint): Scene3D<SolidView3D> {
  const body = SHAPES[solid.shape];
  const half = Math.max(...body.corners.map((c) => Math.abs(c[1])));
  const geometry = solidGeometry(solid.shape);
  // It is turned over about its own middle, so it stands as high either way up.
  const pivot = new Group();
  pivot.position.y = half;
  pivot.add(shaded(new Mesh(geometry, paint(`color-mix(in oklab, ${ACT} 40%, white)`))), rods(geometry, new MeshBasicMaterial({ color: dress.colour(mixed(85)) })));

  function sign(text: string, [x, y, z]: Point): Sprite {
    // Whether it shows is decided in face(), so nothing cuts through a letter that does.
    const letter = new Sprite(new SpriteMaterial({ map: dress.letter(text), depthTest: false, transparent: true }));
    letter.position.set(x, y, z);
    letter.scale.setScalar(LETTER);
    letter.renderOrder = 1;
    pivot.add(letter);
    return letter;
  }
  const marks = (solid.marks ?? []).map((m) => sign(m.letter, m.at));
  const signs = [...marks.map((sprite, i) => ({ sprite, at: solid.marks![i].at })), ...(solid.star ? [{ sprite: sign("★", solid.star), at: solid.star }] : [])];

  const root = new Group();
  const letters = new Letters(marks);
  root.add(pivot, letters);

  const angleOf = (upsideDown: boolean) => (upsideDown ? Math.PI : 0);
  let shown = first.upsideDown;
  const eye = new Vector3();
  return {
    root,
    wide: Math.max(...body.corners.map((c) => Math.hypot(c[0], c[2]))) + LETTER / 2,
    high: half * 2 + LETTER / 3,
    show({ upsideDown, chosen }): Motion[] {
      marks.forEach((m, i) => m.scale.setScalar(solid.marks![i].letter === chosen ? LETTER * 1.5 : LETTER));
      const [from, to] = [angleOf(shown), angleOf(upsideDown)];
      shown = upsideDown;
      pivot.rotation.x = to;
      return from === to ? [] : [{ ms: TIP_OVER_MS, step: (part) => { pivot.rotation.x = from + (to - from) * (1 - (1 - part) ** 3); } }];
    },
    face(camera: PerspectiveCamera) {
      root.updateMatrixWorld(true);
      pivot.worldToLocal(eye.copy(camera.position));
      for (const { sprite, at } of signs) sprite.visible = isSeenFrom(solid.shape, at, [eye.x, eye.y, eye.z]);
    },
    tappable: letters,
    tapped: (part) => part,
  };
}

export const openSolid3D: OpenPicture3D<SolidView3D> = (host, first, options) => openStage(host, first, (dress) => solidScene(first, dress), options);
