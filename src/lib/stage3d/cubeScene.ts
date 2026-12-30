import {
  BackSide, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, type Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  MeshStandardMaterial, type PerspectiveCamera, Points, PointsMaterial, Quaternion, Shape, SphereGeometry, TorusGeometry, Vector3,
} from "three";
import { type CubeView, landingPlace, layerOf, linedPlaces, pegName, pegOf, teamMarks } from "@/lib/cubeLines";
import type { OpenPicture3D } from "@/lib/picture3d";
import { type Dress, LETTER_UNIT, type Motion, openStage, type Scene3D } from "./stage";

/*
 * Cube Lines in 3D: a plate of pegs and the beads on them, drawn from the same CubeView as the flat picture. A team has
 * the same four shapes and letters as there. A line is never only a colour: its beads have a heavy edge and a bar runs
 * through them. Everything of one kind is one drawing call, so a full cube is about thirty of them.
 */

/** Pegs are one unit apart. */
const LAYER = 0.94;
const PLATE = 0.3;
const BEAD = 0.4;
const FALL_MS = 480;
/** The letter floats this far in front of its bead, still nearer than the next bead. */
const LETTER_AHEAD = 0.58;

const INK = "var(--card-ink, var(--text))";
const CARD = "var(--card, var(--surface))";
const mixed = (percent: number) => `color-mix(in oklab, ${INK} ${percent}%, ${CARD})`;

/** Where a peg stands: column A at the left and row 1 at the far side, seen from the front. */
export const pegAt = (peg: number, size: number): { x: number; z: number } =>
  ({ x: ((peg - 1) % size) - (size - 1) / 2, z: Math.floor((peg - 1) / size) - (size - 1) / 2 });

const heightOf = (layer: number) => PLATE + 0.46 + (layer - 1) * LAYER;

export function placeAt(place: number, size: number): Vector3 {
  const { x, z } = pegAt(pegOf(place, size), size);
  return new Vector3(x, heightOf(layerOf(place, size)), z);
}


export function roundedPlate(width: number, corner: number, high: number, bevel: number): ExtrudeGeometry {
  const w = width / 2 - bevel;
  const r = corner - bevel;
  const shape = new Shape();
  shape.moveTo(-w + r, -w).lineTo(w - r, -w).quadraticCurveTo(w, -w, w, -w + r).lineTo(w, w - r).quadraticCurveTo(w, w, w - r, w)
    .lineTo(-w + r, w).quadraticCurveTo(-w, w, -w, w - r).lineTo(-w, -w + r).quadraticCurveTo(-w, -w, -w + r, -w);
  const plate = new ExtrudeGeometry(shape, { depth: high - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 6 });
  return plate.rotateX(-Math.PI / 2).translate(0, bevel, 0) as ExtrudeGeometry;
}

/** Ball, block, cone and ring, around 0, 0, 0: the flat picture's four shapes (BeadShape in CubeLines.tsx). */
export function beadShape(team: number, fine: boolean, ringThick = 0.145): BufferGeometry {
  if (team === 2) return roundedPlate(0.7, 0.14, 0.7, 0.07).translate(0, -0.35, 0);
  if (team === 3) return new ConeGeometry(0.46, 0.8, fine ? 28 : 16);
  if (team === 4) return new TorusGeometry(0.29, ringThick, fine ? 14 : 8, fine ? 32 : 18).rotateX(Math.PI / 2);
  return new SphereGeometry(BEAD, fine ? 28 : 16, fine ? 18 : 10);
}

const TURNED = new Quaternion();
const UP = new Vector3(0, 1, 0);

export function cubeScene(size: number, dress: Dress): Scene3D<CubeView> {
  const fine = dress.drawing === "FULL";
  const root = new Group();
  const surface = (color: Color, more: { transparent?: boolean; opacity?: number } = {}): Material =>
    (fine ? new MeshStandardMaterial({ color, roughness: 0.42, metalness: 0, ...more }) : new MeshLambertMaterial({ color, ...more }));
  const ink = dress.colour(INK);
  const act = dress.colour("var(--j-act, var(--pc))");
  const counting = dress.colour("color-mix(in oklab, var(--a3, var(--pc)) 70%, white)");

  function add<T extends Mesh | InstancedMesh | Points>(thing: T, casts = false, takes = false): T {
    thing.castShadow = casts && fine;
    thing.receiveShadow = takes && fine;
    // The beads move without the library being told where to, and the whole cube is always in view.
    thing.frustumCulled = false;
    root.add(thing);
    return thing;
  }

  // ---- the plate and its pegs, which never change

  add(new Mesh(roundedPlate(size + 0.5, 0.42, PLATE, 0.07), surface(dress.colour(mixed(14)))), true, true);
  const pegCount = size * size;
  const pegHigh = size * LAYER + 0.12;
  const pegs = add(new InstancedMesh(new CylinderGeometry(0.055, 0.055, pegHigh, fine ? 12 : 8), surface(dress.colour(mixed(42))), pegCount), true, true);
  /** What a finger hits: a peg with room round it. Never drawn. */
  const reachable = add(new InstancedMesh(new CylinderGeometry(0.46, 0.46, pegHigh, 8), new MeshBasicMaterial(), pegCount));
  reachable.visible = false;
  for (let peg = 1; peg <= pegCount; peg++) {
    const { x, z } = pegAt(peg, size);
    const at = new Matrix4().makeTranslation(x, PLATE + pegHigh / 2, z);
    pegs.setMatrixAt(peg - 1, at);
    reachable.setMatrixAt(peg - 1, at);
  }
  /** Where a bead can stand, as the flat picture's dots: they show how high a peg is. Left out on a slower device. */
  const dots = fine ? add(new InstancedMesh(new SphereGeometry(0.1, 10, 8), surface(dress.colour(mixed(34))), pegCount * size)) : null;

  const edge = size / 2 + 0.02;
  const names: Points[] = [];
  function name(text: string, spots: [number, number][]) {
    names.push(add(letters(dress, text, 0.4, spots.length)));
    spots.forEach(([x, z], i) => setPoint(names[names.length - 1], i, x, PLATE + 0.12, z));
    names[names.length - 1].geometry.setDrawRange(0, spots.length);
  }
  // Letters along the front and the back, numbers along both sides, so that B3 can be said from wherever one stands.
  for (let i = 0; i < size; i++) {
    const { x } = pegAt(i + 1, size);
    name(pegName(i + 1, size)[0], [[x, edge + 0.12], [x, -edge - 0.12]]);
    name(pegName(i * size + 1, size).slice(1), [[edge + 0.12, x], [-edge - 0.12, x]]);
  }

  // ---- the beads: for each team one drawing of its shape, one of its heavy edges, one of its letters

  const total = pegCount * size;
  const teams = [1, 2, 3, 4].map((team) => {
    const shape = beadShape(team, fine);
    const colour = dress.colour("var(--team-bg)", team);
    return {
      beads: add(new InstancedMesh(shape, surface(colour), total), true, true),
      // The same shape a little larger, seen from inside: what sticks out is an edge all round it, from every side. A ring
      // made larger would lose its edge at the hole, so it is made thicker instead.
      edges: add(new InstancedMesh(team === 4 ? beadShape(4, fine, 0.2) : shape, new MeshBasicMaterial({ side: BackSide }), total)),
      dark: dress.colour("color-mix(in oklab, var(--team-bg) 45%, black)", team),
      letters: null as Points | null,
      mark: "",
      ghost: add(new Mesh(shape, surface(colour, { transparent: true, opacity: 0.6 }))),
      ghostEdge: add(new Mesh(shape, new MeshBasicMaterial({ color: act, side: BackSide }))),
    };
  });
  const bars = add(new InstancedMesh(new CylinderGeometry(0.1, 0.1, 1, 10), new MeshBasicMaterial(), 400));
  const column = add(new Mesh(new CylinderGeometry(0.1, 0.1, pegHigh + 0.1, 12), surface(act)));
  /** The beads whose fall was already shown: a peg chosen afterwards must not drop them again. */
  let shown: number[] | undefined;
  const spots: { points: Points; index: number; at: Vector3 }[] = [];

  function show(view: CubeView): Motion[] {
    const { cube, teams: playing, chosen = 0, lit = [] } = view;
    const fresh = view.fresh ?? [];
    const falls = view.fresh !== shown;
    shown = view.fresh;
    const marks = teamMarks(playing);
    const lined = linedPlaces(cube);
    const landing = chosen ? landingPlace(cube, chosen) : 0;
    const used = [0, 0, 0, 0];
    const edged = [0, 0, 0, 0];
    const motions: Motion[] = [];
    let empty = 0;
    spots.length = 0;

    teams.forEach((t, i) => {
      const mark = marks[i + 1] ?? "";
      if (t.letters && t.mark === mark) return;
      if (t.letters) { root.remove(t.letters); t.letters.geometry.dispose(); (t.letters.material as Material).dispose(); }
      t.mark = mark;
      t.letters = mark ? add(letters(dress, mark, 0.62, total)) : null;
    });

    for (let place = 1; place <= total; place++) {
      const team = cube.places[place - 1];
      const at = placeAt(place, size);
      if (team === 0) {
        if (place !== landing) dots?.setMatrixAt(empty++, new Matrix4().makeTranslation(at.x, at.y, at.z));
        continue;
      }
      const t = teams[team - 1];
      const index = used[team - 1]++;
      const isLit = lit.includes(place);
      const isNew = fresh.includes(place);
      const edgeIndex = isLit || isNew || lined.has(place) ? edged[team - 1]++ : -1;
      const spot = t.letters ? { points: t.letters, index, at: at.clone() } : null;
      if (spot) spots.push(spot);
      const put = (y: number) => {
        const here = new Matrix4().makeTranslation(at.x, y, at.z);
        t.beads.setMatrixAt(index, here);
        t.beads.instanceMatrix.needsUpdate = true;
        if (spot) spot.at.y = y;
        if (edgeIndex < 0) return;
        t.edges.setMatrixAt(edgeIndex, here.scale(new Vector3().setScalar((isLit ? 1.3 : 1.17) / (team === 4 ? 1.12 : 1))));
        t.edges.instanceMatrix.needsUpdate = true;
      };
      put(at.y);
      if (edgeIndex >= 0) t.edges.setColorAt(edgeIndex, isLit ? counting : lined.has(place) ? ink : t.dark);
      if (isNew && falls) motions.push({ ms: FALL_MS, step: (part) => put(at.y + (heightOf(size) + 1.1 - at.y) * (1 - fallen(part))) });
    }

    teams.forEach((t, i) => {
      t.beads.count = used[i];
      t.edges.count = edged[i];
      if (t.edges.instanceColor) t.edges.instanceColor.needsUpdate = true;
      t.letters?.geometry.setDrawRange(0, used[i]);
      t.ghost.visible = t.ghostEdge.visible = landing > 0 && view.mine === i + 1;
      if (!t.ghost.visible) return;
      t.ghost.position.copy(placeAt(landing, size));
      t.ghostEdge.position.copy(t.ghost.position);
      t.ghostEdge.scale.setScalar(1.17);
    });
    if (dots) { dots.count = empty; dots.instanceMatrix.needsUpdate = true; }

    column.visible = chosen > 0;
    if (chosen > 0) {
      const { x, z } = pegAt(chosen, size);
      column.position.set(x, PLATE + pegHigh / 2, z);
    }
    showBars(view);
    return motions;
  }

  /** A bar through each line, from its first bead to its last. */
  function showBars({ cube, lit }: CubeView) {
    let n = 0;
    for (const line of cube.lines.slice(0, bars.instanceMatrix.count)) {
      const from = placeAt(line.places[0], size);
      const along = placeAt(line.places[line.places.length - 1], size).sub(from);
      const length = along.length();
      const isLit = lit !== undefined && lit.length > 0 && line.places.every((p) => lit.includes(p));
      TURNED.setFromUnitVectors(UP, along.clone().normalize());
      bars.setMatrixAt(n, new Matrix4().compose(from.addScaledVector(along, 0.5), TURNED, new Vector3(isLit ? 1.7 : 1, length, isLit ? 1.7 : 1)));
      bars.setColorAt(n, isLit ? counting : ink);
      n++;
    }
    bars.count = n;
    bars.instanceMatrix.needsUpdate = true;
    if (bars.instanceColor) bars.instanceColor.needsUpdate = true;
  }

  const ahead = new Vector3();
  return {
    root,
    // To the corners of the plate, which are rounded, and to the top of a full peg. A bead begins its fall just above that.
    wide: Math.SQRT2 * edge + 0.16,
    high: PLATE + pegHigh,
    show,
    face(camera: PerspectiveCamera) {
      for (const { points, index, at } of spots) {
        ahead.copy(camera.position).sub(at).setLength(LETTER_AHEAD).add(at);
        setPoint(points, index, ahead.x, ahead.y, ahead.z);
      }
    },
    tappable: reachable,
    tapped: (part) => part + 1,
  };
}

/** Falling, then one small bounce: the last bit of the way is come back from. */
export function fallen(part: number): number {
  if (part >= 1) return 1;
  const down = part / 0.72;
  if (down < 1) return down * down;
  const bounce = (part - 0.72) / 0.28;
  return 1 - 0.07 * 4 * bounce * (1 - bounce);
}

/** Letters that always face the reader, all of one kind in one drawing. */
export function letters(dress: Dress, text: string, high: number, count: number): Points {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(count * 3), 3));
  return new Points(geometry, new PointsMaterial({ map: dress.letter(text), size: high * LETTER_UNIT, sizeAttenuation: true, transparent: true, alphaTest: 0.35 }));
}

export function setPoint(points: Points, index: number, x: number, y: number, z: number) {
  const at = points.geometry.getAttribute("position") as BufferAttribute;
  at.setXYZ(index, x, y, z);
  at.needsUpdate = true;
}

export const openCube3D: OpenPicture3D<CubeView> = (host, first, options) => openStage(host, first, (dress) => cubeScene(first.cube.size, dress), options);
