import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, InstancedMesh, type Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  MeshStandardMaterial, OctahedronGeometry, type PerspectiveCamera, type Points, Quaternion, Vector3,
} from "three";
import type { OpenPicture3D } from "@/lib/picture3d";
import { floorHeight, foldsAcross, openFloorOf, placeName, shownFloors, towerMarks, type TeamTower, type TowerView } from "@/lib/towerTeams";
import { beadShape, fallen, letters, pegAt, roundedPlate, setPoint } from "./cubeScene";
import { type Dress, type Motion, openStage, type Scene3D } from "./stage";

/*
 * Tower teams in 3D: each team's building on one lawn, drawn from the same TowerView as the flat picture. Stone is courses
 * of wall, a window is a deep frame round a lit pane, a garden is a planter between posts. A matching floor is twice as
 * tall, with dark corners, a heavy cornice and a diamond on every side, so it is never only a colour. Everything of one
 * kind is one drawing call however tall the towers are.
 *
 * The camera never moves in or out: towers that outgrow the picture are all made smaller together, so they can still be
 * compared.
 */

/** A place is one unit wide. How high a floor stands, and a matching one twice that; its top slab is part of it. */
const FLOOR = 0.66;
const SLAB = 0.1;
const PLINTH = 0.26;
/** Above the open floor: a block standing on it, the flag and what is held over it. */
const HEADROOM = 1.75;
/** A winner's roof lifts its flag this much higher. */
const ROOF = 1;
/** How high the picture reaches before the towers are made smaller. */
const ROOM = { close: 4.6, all: 5.8 };
const GAP = 1.7;
const BUILD_MS = 620;
/** The most blocks a picture draws: far more than a class places in ten minutes. */
const MOST = { close: 80, all: 2_600 };
const LETTER_AHEAD = 0.3;

const INK = "var(--card-ink, var(--text))";
const CARD = "var(--card, var(--surface))";

/** Where each tower stands, its middle over the ground: two side by side, three and four round a square. */
export function standsAt(count: number, size: number): { x: number; z: number }[] {
  const apart = (size + GAP) / 2;
  if (count <= 1) return [{ x: 0, z: 0 }];
  if (count === 2) return [{ x: -apart, z: 0 }, { x: apart, z: 0 }];
  const corners = [{ x: -apart, z: -apart }, { x: apart, z: -apart }, { x: -apart, z: apart }, { x: apart, z: apart }];
  return count === 3 ? [{ x: -apart, z: -apart }, { x: apart, z: -apart }, { x: 0, z: apart }] : corners;
}

/** From the ground to the deck of the open floor, in the units of the scene. */
export const deckHeight = (tower: TeamTower, close: boolean): number => PLINTH + shownFloors(tower, close).reduce((sum, { is }) => sum + floorHeight(is) * FLOOR, 0);

/** How much smaller every tower is drawn, so that the tallest one fits, its roof too. */
export const fitFor = ({ towers, close = false, roofed = [] }: TowerView): number =>
  Math.min(1, (close ? ROOM.close : ROOM.all) / Math.max(1, ...towers.map((t) => deckHeight(t, close) + HEADROOM + (roofed.includes(t.team) ? ROOF : 0))));

/** Several shapes as one, so that a window frame or a plant is a single drawing. */
function joined(shapes: BufferGeometry[]): BufferGeometry {
  const plain = shapes.map((s) => (s.index ? s.toNonIndexed() : s));
  const whole = new BufferGeometry();
  for (const name of ["position", "normal"]) whole.setAttribute(name, new BufferAttribute(Float32Array.from(plain.flatMap((s) => Array.from(s.getAttribute(name).array))), 3));
  for (const s of new Set([...shapes, ...plain])) s.dispose();
  return whole;
}

const box = (x: number, y: number, z: number, wide: number, high: number, deep: number): BufferGeometry => new BoxGeometry(wide, high, deep).translate(x, y + high / 2, z);
const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
const posts = (from: number, thick: number): BufferGeometry[] => CORNERS.map(([x, z]) => box(x * from, 0, z * from, thick, 1, thick));

/** Everything a block is made of stands on height 0 and is one high, to be stretched to its floor. */
const frameShape = () => joined([...posts(0.415, 0.14), box(0, 0, 0, 0.97, 0.17, 0.97), box(0, 0.88, 0, 0.97, 0.12, 0.97),
  ...[-0.46, 0.46].flatMap((d) => [box(0, 0, d, 0.06, 1, 0.04), box(d, 0, 0, 0.04, 1, 0.06)])]);
const planterShape = () => joined([...posts(0.445, 0.08), box(0, 0, 0, 0.94, 0.3, 0.94)]);
const plantShape = (fine: boolean) => joined([[0, 0.62, 0, 0.3], [-0.24, 0.45, 0.2, 0.22], [0.25, 0.46, 0.22, 0.2], [0.22, 0.48, -0.24, 0.22], [-0.24, 0.5, -0.22, 0.2]]
  .map(([x, y, z, r]) => new IcosahedronGeometry(r, fine ? 1 : 0).scale(1, 1.15, 1).translate(x, y, z)));

const STRAIGHT = new Quaternion();

export function towerScene(first: TowerView, dress: Dress): Scene3D<TowerView> {
  const { size } = first;
  const close = first.close === true;
  const fine = dress.drawing === "FULL";
  const most = close ? MOST.close : MOST.all;
  const root = new Group();
  /** All that grows and is made smaller to fit; the letters stand beside it, because their size is their own. */
  const town = new Group();
  root.add(town);

  const surface = (color?: Color): Material => (fine ? new MeshStandardMaterial({ roughness: 0.62, metalness: 0, ...(color && { color }) }) : new MeshLambertMaterial(color && { color }));
  const ink = dress.colour(`color-mix(in oklab, ${INK} 82%, ${CARD})`);
  const act = dress.colour("var(--j-act, var(--pc))");
  const gold = dress.colour("color-mix(in oklab, var(--a3, var(--pc)) 70%, white)");
  const paints = [1, 2, 3, 4].map((team) => ({
    stone: dress.colour("color-mix(in oklab, var(--team-bg) 72%, white)", team),
    course: dress.colour("color-mix(in oklab, var(--team-bg) 58%, white)", team),
    frame: dress.colour("color-mix(in oklab, var(--team-bg) 88%, black)", team),
    planter: dress.colour("color-mix(in oklab, var(--team-bg) 62%, black)", team),
    slab: dress.colour("color-mix(in oklab, var(--team-bg) 20%, white)", team),
    flag: dress.colour("var(--team-bg)", team),
  }));

  /** One kind of part: how many are in place, and where the next one goes. */
  function many(shape: BufferGeometry, most: number, material: Material = surface(), casts = true) {
    const mesh = new InstancedMesh(shape, material, most);
    mesh.castShadow = casts && fine;
    mesh.receiveShadow = fine;
    mesh.frustumCulled = false;
    mesh.count = 0;
    town.add(mesh);
    return {
      mesh,
      put(x: number, y: number, z: number, wide: number, high: number, deep: number, colour?: Color, turned = STRAIGHT) {
        if (mesh.count >= most) return;
        mesh.setMatrixAt(mesh.count, new Matrix4().compose(new Vector3(x, y, z), turned, new Vector3(wide, high, deep)));
        if (colour) mesh.setColorAt(mesh.count, colour);
        mesh.count++;
      },
    };
  }

  const courses = many(roundedPlate(0.97, 0.06, 1, 0.04), most * 4);
  const frames = many(frameShape(), most);
  const panes = many(box(0, 0.05, 0, 0.84, 0.9, 0.84), most, surface(dress.colour("color-mix(in oklab, var(--warning) 26%, white)")), false);
  const planters = many(planterShape(), most);
  const plants = many(plantShape(fine), most, surface(dress.colour("color-mix(in oklab, var(--success) 82%, black)")));
  const slabs = many(roundedPlate(size + 0.16, 0.1, 1, 0.04), most);
  const bands = many(joined(posts(size / 2 + 0.03, 0.15)), most, surface(ink));
  const diamonds = many(new OctahedronGeometry(0.24), most * 4, surface(gold));
  const plinths = many(roundedPlate(size + 0.5, 0.2, 1, 0.06), 4, surface(dress.colour(`color-mix(in oklab, ${INK} 18%, ${CARD})`)));
  const free = many(roundedPlate(0.8, 0.1, 1, 0.03), 40);
  const rails = many(box(0, 0, 0, 1, 1, 1), 40);
  const folds = many(box(0, 0, 0, 1, 1, 1), 4, new MeshBasicMaterial({ color: ink }), false);
  const poles = many(new CylinderGeometry(0.045, 0.045, 1, 8).translate(0, 0.5, 0), 4, surface(ink));
  const shapes = [1, 2, 3, 4].map((team) => many(beadShape(team, fine), 1, surface(paints[team - 1].flag)));
  const roofs = many(joined([new ConeGeometry((size + 0.5) / Math.SQRT2, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0)]), 4, surface(gold));
  const pillars = many(joined(posts(size / 2 - 0.08, 0.13)), 4, surface(gold));
  const pointer = many(new ConeGeometry(0.2, 0.42, 16).rotateX(Math.PI), 1, surface(act));
  /** What a finger hits on the open floor. Never drawn. */
  const reachable = many(box(0, 0, 0, 1, 0.62, 1), size * size, new MeshBasicMaterial(), false);
  reachable.mesh.visible = false;
  const everything = [courses, frames, panes, planters, plants, slabs, bands, diamonds, plinths, free, rails, folds, poles, ...shapes, roofs, pillars, pointer, reachable];

  const stands = standsAt(first.towers.length, size);
  const wide = Math.max(...stands.map(({ x, z }) => Math.hypot(Math.abs(x) + size / 2, Math.abs(z) + size / 2))) + 0.45;
  if (!close) {
    const lawn = new Mesh(new CylinderGeometry(wide, wide, 0.1, fine ? 72 : 36).translate(0, 0.05, 0), surface(dress.colour("color-mix(in oklab, var(--success) 40%, white)")));
    lawn.receiveShadow = fine;
    root.add(lawn);
  }

  // ---- letters: each team's on its flag, and on a phone the names of the rows and columns

  const flagLetters = new Map<number, { mark: string; points: Points }>();
  const lettersAt: { points: Points; at: Vector3 }[] = [];
  function written(text: string, high: number): Points {
    const points = letters(dress, text, high, 1);
    points.frustumCulled = false;
    root.add(points);
    return points;
  }
  const edge = size / 2 + 0.34;
  /** Along the front and the back the letters, along both sides the numbers: "B1" can be read from wherever one stands. */
  const names = !close ? [] : Array.from({ length: size }, (_, i) => i).flatMap((i) => {
    const { x } = pegAt(i + 1, size);
    const [column, row] = [placeName(i + 1, size)[0], placeName(i * size + 1, size).slice(1)];
    return [[column, x, edge], [column, x, -edge], [row, edge, x], [row, -edge, x]].map(([text, atX, atZ]) => ({ points: written(String(text), 0.36), x: Number(atX), z: Number(atZ) }));
  });

  // ---- one block, one floor, one tower

  function block(team: number, kind: number, x: number, y: number, z: number, high: number, tall: number) {
    const paint = paints[team - 1] ?? paints[0];
    if (kind === 1) {
      const count = tall * 2;
      for (let i = 0; i < count; i++) {
        const inset = i % 2 ? 0.95 : 1;
        courses.put(x, y + (high * i) / count, z, inset, high / count, inset, i % 2 ? paint.course : paint.stone);
      }
    } else if (kind === 2) {
      frames.put(x, y, z, 1, high, 1, paint.frame);
      panes.put(x, y, z, 1, high, 1);
    } else if (kind === 3) {
      planters.put(x, y, z, 1, high, 1, paint.planter);
      plants.put(x, y, z, 1, high, 1);
    }
  }

  /** Puts every part in its place. {@code part}: how far the newest blocks have come, 0 to 1; {@code fit}: how large it all is. */
  function lay(view: TowerView, isNew: (tower: TeamTower, floor: number, place: number) => boolean, part: number, fit: number) {
    for (const p of everything) p.mesh.count = 0;
    town.scale.setScalar(fit);
    lettersAt.length = 0;
    const comesFrom = (1 - fallen(part)) * 1.7;

    view.towers.forEach((tower, t) => {
      const stand = stands[t];
      const paint = paints[tower.team - 1];
      if (!stand || !paint) return;
      // Smaller towers stay on their own plots, so there is more air between them, not less.
      const [midX, midZ] = [stand.x / fit, stand.z / fit];
      plinths.put(midX, 0, midZ, 1, PLINTH, 1);
      let y = PLINTH;
      const onFloor = (place: number) => { const { x, z } = pegAt(place, size); return [midX + x, midZ + z] as const; };

      for (const { floor, is } of shownFloors(tower, close)) {
        const last = floor === tower.floors.length;
        const rises = last && isNew(tower, floor, 0);
        const tall = floorHeight(is);
        // A floor that has just been finished stretches to its height while its slab comes down on it.
        const stretch = rises && tall === 2 ? 0.5 + 0.5 * Math.min(1, part * 1.25) : 1;
        const high = tall * FLOOR * stretch;
        is.kinds.forEach((kind, i) => {
          const [x, z] = onFloor(i + 1);
          block(tower.team, kind, x, y + (isNew(tower, floor, i + 1) ? comesFrom : 0), z, high - (is.matching ? SLAB * 1.6 : SLAB), tall);
        });
        const slab = is.matching ? SLAB * 1.6 : SLAB;
        slabs.put(midX, y + high - slab + (rises ? comesFrom * 0.5 : 0), midZ, is.matching ? 1.07 : 1, slab, is.matching ? 1.07 : 1, is.matching ? ink : paint.slab);
        if (is.matching) {
          bands.put(midX, y, midZ, 1, high - slab, 1);
          const out = size / 2 + 0.06;
          for (const [dx, dz] of [[0, out], [0, -out], [out, 0], [-out, 0]]) diamonds.put(midX + dx, y + high / 2, midZ + dz, dx === 0 ? 1 : 0.5, 1.15, dx === 0 ? 0.5 : 1);
        }
        y += high;
      }

      const deck = y;
      // Always a light deck, on a dark cornice too, so that the free places can be seen.
      slabs.put(midX, deck - 0.03, midZ, 0.97, 0.05, 0.97, paint.slab);
      const nextFloor = openFloorOf(tower);
      tower.open.forEach((kind, i) => {
        const place = i + 1;
        const [x, z] = onFloor(place);
        const isChosen = view.chosen === place;
        reachable.put(x, deck, z, 1, 1, 1);
        if (kind > 0) block(tower.team, kind, x, deck + (isNew(tower, nextFloor, place) ? comesFrom : 0), z, FLOOR - SLAB, 1);
        else free.put(x, deck, z, 1, isChosen ? 0.12 : 0.07, 1, isChosen ? act : paint.course);
        if (kind > 0 || !isChosen) return;
        // Held over its place until "Place the block" is pressed.
        if (view.kind) block(tower.team, view.kind, x, deck + 0.42, z, FLOOR - SLAB, 1);
        else pointer.put(x, deck + 0.5, z, 1, 1, 1);
      });
      const reach = size / 2 + 0.05;
      if (!view.roofed?.includes(tower.team)) {
        for (const side of [-1, 1]) {
          rails.put(midX + side * reach, deck, midZ, 0.05, 0.16, size + 0.15, paint.frame);
          rails.put(midX, deck, midZ + side * reach, size + 0.15, 0.16, 0.05, paint.frame);
        }
      }
      const down = foldsAcross(nextFloor);
      folds.put(midX, deck, midZ, down ? 0.05 : size + 0.5, 0.09, down ? size + 0.5 : 0.05);

      const roofed = view.roofed?.includes(tower.team) === true;
      const top = roofed ? deck + FLOOR + 1 : deck;
      if (roofed) {
        pillars.put(midX, deck, midZ, 1, FLOOR, 1);
        roofs.put(midX, deck + FLOOR + comesFrom, midZ, 1, 1, 1);
      }
      const flag = roofed ? { x: midX, z: midZ } : { x: midX + size / 2 + 0.05, z: midZ - size / 2 - 0.05 };
      poles.put(flag.x, roofed ? top - 0.05 : deck, flag.z, 1, roofed ? 0.35 : 1, 1);
      const sign = new Vector3(flag.x, (roofed ? top + 0.3 : deck + 1) + 0.28, flag.z);
      shapes[tower.team - 1].put(sign.x, sign.y, sign.z, 0.82, 0.82, 0.82);
      const letter = flagLetters.get(tower.team);
      if (letter) lettersAt.push({ points: letter.points, at: sign.multiplyScalar(fit) });
      if (close) for (const n of names) setPoint(n.points, 0, (midX + n.x) * fit, (deck + 0.14) * fit, (midZ + n.z) * fit);
    });

    for (const { mesh } of everything) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      // Worked out again at the next tap: the floors have moved.
      mesh.boundingSphere = null;
    }
  }

  function writeFlags({ towers, marks = towerMarks(towers) }: TowerView) {
    for (const { team } of towers) {
      const old = flagLetters.get(team);
      const mark = marks[team] ?? "";
      if (old?.mark === mark) continue;
      if (old) { root.remove(old.points); old.points.geometry.dispose(); (old.points.material as Material).dispose(); }
      flagLetters.set(team, { mark, points: written(mark, 0.5) });
    }
    for (const [team, { points }] of flagLetters) points.visible = towers.some((t) => t.team === team);
  }

  /** What stood at the last picture: floors and blocks since then come down, all others are simply there. */
  let before: TowerView | null = null;
  let fitted = 1;

  function show(view: TowerView): Motion[] {
    const old = before;
    before = view;
    writeFlags(view);
    const was = new Map(old?.towers.map((t) => [t.team, t]));
    const isNew = (tower: TeamTower, floor: number, place: number): boolean => {
      const earlier = was.get(tower.team);
      if (!earlier) return false;
      if (floor <= earlier.floors.length) return false;
      return place === 0 || floor > earlier.floors.length + 1 || earlier.open[place - 1] === 0;
    };
    const [from, to] = [old ? fitted : fitFor(view), fitFor(view)];
    fitted = to;
    lay(view, isNew, 1, to);
    const grew = view.towers.some((t) => { const earlier = was.get(t.team); return earlier !== undefined && (t.floors.length > earlier.floors.length || t.blocks > earlier.blocks); });
    const crowned = old !== null && (view.roofed?.length ?? 0) > (old.roofed?.length ?? 0);
    if (!grew && !crowned && from === to) return [];
    return [{ ms: BUILD_MS, step: (part) => lay(view, isNew, part, from + (to - from) * part) }];
  }

  const ahead = new Vector3();
  return {
    root,
    wide,
    high: close ? ROOM.close : ROOM.all,
    show,
    face(camera: PerspectiveCamera) {
      for (const { points, at } of lettersAt) {
        ahead.copy(camera.position).sub(at).setLength(LETTER_AHEAD + 0.2).add(at);
        setPoint(points, 0, ahead.x, ahead.y, ahead.z);
      }
    },
    tappable: close ? reachable.mesh : undefined,
    tapped: (part) => part + 1,
  };
}

export const openTowers3D: OpenPicture3D<TowerView> = (host, first, options) => openStage(host, first, (dress) => towerScene(first, dress), options);
