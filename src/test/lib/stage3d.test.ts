import { readdirSync, readFileSync, statSync } from "node:fs";
import { Color, type InstancedMesh, Matrix4, Mesh, type Object3D, Points, Raycaster, Texture, Vector2, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { type CubeView, parseBoard, pegRows } from "../../lib/cubeLines";
import { parseTowers, type TowerView } from "../../lib/towerTeams";
import { cubeScene, fallen, pegAt, placeAt } from "../../lib/stage3d/cubeScene";
import { deckHeight, fitFor, standsAt, towerScene } from "../../lib/stage3d/towerScene";
import { type Dress, newCamera, placeCamera } from "../../lib/stage3d/stage";

/*
 * The 3D picture, as far as it can be checked without a screen: that three.js stays out of every page's own code, and that the scene agrees with the flat picture and the pegs beside it. How it looks and how
 * fast it draws needs a browser.
 */

describe("three.js", () => {
  const files: string[] = [];
  const walk = (dir: string) => readdirSync(dir).forEach((f) => (statSync(dir + "/" + f).isDirectory() ? walk(dir + "/" + f) : /\.tsx?$/.test(f) && files.push(dir + "/" + f)));
  walk("src");
  const app = files.filter((f) => !f.startsWith("src/test/"));

  it("is imported only by the files in lib/stage3d, and those only with import()", () => {
    const loads = (file: string, what: RegExp) => [...readFileSync(file, "utf8").matchAll(/^(import|export)\b(?! type)[^;]*?from\s+"([^"]+)"|^import\s+"([^"]+)"/gm)].some((m) => what.test(m[2] ?? m[3]));
    // The skill games' world has the same rule in skill3d.test.ts.
    expect(app.filter((f) => !f.startsWith("src/lib/skill3d/") && loads(f, /^three(\/|$)/)).sort()).toEqual(["src/lib/stage3d/cubeScene.ts", "src/lib/stage3d/globeScene.ts", "src/lib/stage3d/globeVehicles.ts", "src/lib/stage3d/solidScene.ts", "src/lib/stage3d/stage.ts", "src/lib/stage3d/towerScene.ts"]);
    expect(app.filter((f) => !f.startsWith("src/lib/stage3d/") && loads(f, /stage3d\/(stage|cubeScene|globeScene|globeShaders|globeVehicles|solidScene|towerScene)/))).toEqual([]);
    expect(app.filter((f) => /import\("@\/lib\/stage3d\//.test(readFileSync(f, "utf8")))).toEqual(["src/components/live/CubeLines.tsx", "src/components/live/GlobeTrek.tsx", "src/components/live/Solid.tsx", "src/components/live/TowerTeams.tsx"]);
  });

  it("is looked for in every page's download after each build, and is one exact version", () => {
    const pack = JSON.parse(readFileSync("package.json", "utf8"));
    expect(pack.scripts.build).toBe("next build && node scripts/check-3d-bundle.mjs");
    expect(pack.dependencies.three).toMatch(/^\d+\.\d+\.\d+$/);
    expect(pack.devDependencies["@types/three"]).toMatch(/^\d+\.\d+\.\d+$/);
  });
});

// ---------------------------------------------------------------- the cube on the stage

const dress: Dress = { drawing: "FULL", colour: () => new Color(0.5, 0.5, 0.5), letter: () => new Texture() };
const places = (at: Record<number, number>, size: number) => Array.from({ length: size ** 3 }, (_, i) => at[i + 1] ?? 0).join("");
const board = (at: Record<number, number>, size = 4, lines: { team: number; places: number[] }[] = []) =>
  parseBoard({ cube: 1, size, places: places(at, size), lines, teams: ["Green", "Blue", "Red", "Yellow"].map((name, i) => ({ team: i + 1, name, rank: 1, lines: 0, beads: 0, members: 2 })) })!;
const view = (b: ReturnType<typeof board>, more: Partial<CubeView> = {}): CubeView => ({ cube: b, teams: b.teams, ...more });
const parts = (root: Object3D) => {
  const all: Object3D[] = [];
  root.traverse((o) => all.push(o));
  return all;
};
/** Everything drawn many times at once, by how many are drawn now. */
const counts = (root: Object3D) => parts(root).filter((o): o is InstancedMesh => (o as InstancedMesh).isInstancedMesh === true && o.visible).map((o) => o.count);
const spotOf = (mesh: InstancedMesh, index: number) => {
  const m = new Matrix4();
  mesh.getMatrixAt(index, m);
  return new Vector3().setFromMatrixPosition(m);
};

describe("the camera and the pegs beside it", () => {
  it("shows the pegs from the side the buttons show them from, for every quarter", () => {
    const camera = newCamera();
    for (const size of [4, 5]) {
      const scene = cubeScene(size, dress);
      for (const turns of [-1, 0, 1, 2, 3, 4]) {
        placeCamera(camera, scene, turns, 1.3);
        const seen = (peg: number) => { const { x, z } = pegAt(peg, size); return new Vector3(x, 0.3, z).project(camera); };
        const rows = pegRows(size, turns);
        for (const row of rows) for (let c = 1; c < size; c++) expect(seen(row[c]).x, "left to right, " + turns).toBeGreaterThan(seen(row[c - 1]).x);
        for (let r = 1; r < size; r++) for (let c = 0; c < size; c++) expect(seen(rows[r][c]).y, "far to near, " + turns).toBeLessThan(seen(rows[r - 1][c]).y);
      }
    }
  });

  it("keeps the whole cube in the picture from every side, tall, square or wide, and does not leave it small", () => {
    const camera = newCamera();
    for (const size of [4, 5]) {
      const scene = cubeScene(size, dress);
      const e = size / 2 + 0.2;
      const top = placeAt(size ** 3, size).y + 0.45;
      const corners = [-e, e].flatMap((x) => [-e, e].flatMap((z) => [new Vector3(x, 0, z), new Vector3(x * 0.95, top, z * 0.95)]));
      for (const shape of [0.7, 1, 1.4, 2.2]) {
        let widest = 0;
        for (let turns = 0; turns < 4; turns += 0.125) {
          placeCamera(camera, scene, turns, shape);
          for (const corner of corners) {
            const p = corner.clone().project(camera);
            widest = Math.max(widest, Math.abs(p.x), Math.abs(p.y));
          }
        }
        expect(widest, size + " at " + shape).toBeLessThanOrEqual(1);
        expect(widest, size + " at " + shape).toBeGreaterThan(0.85);
      }
    }
  });

  it("gives back the peg that was tapped, not the one behind it", () => {
    const camera = newCamera();
    const scene = cubeScene(5, dress);
    placeCamera(camera, scene, 0, 1.3);
    scene.root.updateMatrixWorld(true);
    const ray = new Raycaster();
    for (const peg of [21, 23, 25]) {
      const { x, z } = pegAt(peg, 5);
      const p = new Vector3(x, 1, z).project(camera);
      ray.setFromCamera(new Vector2(p.x, p.y), camera);
      expect(scene.tapped!(ray.intersectObject(scene.tappable!, false)[0].instanceId!)).toBe(peg);
    }
    ray.setFromCamera(new Vector2(-0.98, 0.98), camera);
    expect(ray.intersectObject(scene.tappable!, false)).toEqual([]);
  });
});

describe("the cube in 3D", () => {
  it("draws each bead once, each empty place as a dot, and a heavy edge and a bar for a line", () => {
    const scene = cubeScene(4, dress);
    const line = { team: 1, places: [1, 2, 3, 4] };
    expect(scene.show(view(board({ 1: 1, 2: 1, 3: 1, 4: 1, 5: 2, 9: 3, 13: 4 }, 4, [line])))).toEqual([]);
    // Pegs, dots, then beads and edges for each team, then the bars.
    expect(counts(scene.root)).toEqual([16, 57, 4, 4, 1, 0, 1, 0, 1, 0, 1]);
    scene.show(view(board({ 5: 2 })));
    expect(counts(scene.root)).toEqual([16, 63, 0, 0, 1, 0, 0, 0, 0, 0, 0]);
  });

  it("drops a new bead from above onto its place, once, and leaves it there", () => {
    const scene = cubeScene(4, dress);
    const b = board({ 7: 1, 23: 1 });
    const fresh = [23];
    const moves = scene.show(view(b, { fresh }));
    expect(moves).toHaveLength(1);
    const beads = parts(scene.root).filter((o) => (o as InstancedMesh).isInstancedMesh && (o as InstancedMesh).count === 2)[0] as InstancedMesh;
    moves[0].step(0);
    expect(spotOf(beads, 1).y).toBeGreaterThan(placeAt(64, 4).y);
    moves[0].step(1);
    expect(spotOf(beads, 1).toArray().map((n) => +n.toFixed(4))).toEqual(placeAt(23, 4).toArray().map((n) => +n.toFixed(4)));
    // A peg chosen afterwards draws the same beads again: nothing falls a second time.
    expect(scene.show(view(b, { fresh, chosen: 3, mine: 1 }))).toEqual([]);
    expect([fallen(0), fallen(1)]).toEqual([0, 1]);
    for (let p = 0; p <= 1; p += 0.05) expect(fallen(p)).toBeLessThanOrEqual(1);
  });

  it("shows a ghost of the student's own bead where it would land, and none on a full peg", () => {
    const scene = cubeScene(4, dress);
    const ghosts = () => parts(scene.root).filter((o) => o instanceof Mesh && !(o as InstancedMesh).isInstancedMesh && o.visible && (o.material as { transparent?: boolean }).transparent);
    const b = board({ 7: 1, 8: 1, 24: 1, 40: 2, 56: 1 });
    scene.show(view(b));
    expect(ghosts()).toHaveLength(0);
    scene.show(view(b, { chosen: 7, mine: 2 }));
    expect(ghosts().map((g) => g.position.toArray())).toEqual([placeAt(23, 4).toArray()]);
    scene.show(view(b, { chosen: 8, mine: 2 }));
    expect(ghosts()).toHaveLength(0);
  });

  it("holds each bead's letter between the bead and the reader", () => {
    const scene = cubeScene(4, dress);
    const camera = newCamera();
    scene.show(view(board({ 7: 2 })));
    placeCamera(camera, scene, 1, 1.3);
    scene.face!(camera);
    const letter = parts(scene.root).filter((o): o is Points => o instanceof Points && o.geometry.getAttribute("position").count === 64 && o.geometry.drawRange.count === 1)[0];
    const at = new Vector3().fromBufferAttribute(letter.geometry.getAttribute("position") as never, 0);
    const bead = placeAt(7, 4);
    expect(at.distanceTo(bead)).toBeCloseTo(0.58, 4);
    expect(at.distanceTo(camera.position)).toBeLessThan(bead.distanceTo(camera.position));
  });

  it("stays a small drawing: a full cube is few calls, and the lighter one leaves the dots out", () => {
    const full = Object.fromEntries(Array.from({ length: 125 }, (_, i) => [i + 1, (i % 4) + 1]));
    const calls = (drawing: "FULL" | "LIGHT") => {
      const scene = cubeScene(5, { ...dress, drawing });
      scene.show(view(board(full, 5)));
      return parts(scene.root).filter((o) => o.visible && ((o as Mesh).isMesh || (o as Points).isPoints)).length;
    };
    expect(calls("FULL")).toBeLessThan(35);
    expect(calls("LIGHT")).toBeLessThan(calls("FULL"));
  });
});

// ---------------------------------------------------------------- the towers on the stage

const FLOOR_OF_9 = { kinds: "121333121", matching: true };
const towers = (count: number, floors: number, open = "000000000", size = 3): TowerView => {
  const kinds = FLOOR_OF_9.kinds.slice(0, size * size);
  const board = parseTowers({ size, teams: ["Green", "Blue", "Red", "Yellow"].slice(0, count).map((name, i) => ({ team: i + 1, name, rank: 1, height: floors * 2, blocks: 1, members: 3, open,
    floors: Array.from({ length: floors }, () => ({ kinds, matching: true })) })) })!;
  return { size: board.size, towers: board.towers };
};
const drawn = (root: Object3D) => counts(root).reduce((sum, n) => sum + n, 0);

describe("the towers in 3D", () => {
  it("keeps every tower in the picture from every side, however tall they get, and does not leave them small", () => {
    const camera = newCamera();
    for (const count of [2, 3, 4]) {
      for (const floors of [0, 3, 12]) {
        const scene = towerScene(towers(count, 0), dress);
        const view = towers(count, floors);
        for (const m of scene.show(view)) m.step(1);
        const fit = fitFor(view);
        const top = (deckHeight(view.towers[0], false) + 1.7) * fit;
        expect(top).toBeLessThanOrEqual(scene.high + 0.001);
        const corners = standsAt(count, 3).flatMap(({ x, z }) => [-1.75, 1.75].flatMap((dx) => [-1.75, 1.75].flatMap((dz) => [0, top].map((y) => new Vector3(x + dx * fit, y, z + dz * fit)))));
        for (const shape of [0.8, 1.4, 2]) {
          for (let turns = 0; turns < 4; turns += 0.25) {
            placeCamera(camera, scene, turns, shape);
            for (const corner of corners) {
              const p = corner.clone().project(camera);
              expect(Math.max(Math.abs(p.x), Math.abs(p.y)), count + " towers of " + floors + " at " + shape).toBeLessThanOrEqual(1);
            }
          }
        }
      }
    }
    expect(fitFor(towers(2, 2))).toBe(1);
    expect(fitFor(towers(2, 12))).toBeGreaterThan(0.3);
  });

  it("shows the open floor from the side the buttons show it from, and gives back the place that was tapped", () => {
    const camera = newCamera();
    for (const size of [2, 3]) {
      const view: TowerView = { ...towers(1, 2, "0".repeat(size * size), size), close: true };
      const scene = towerScene(view, dress);
      scene.show(view);
      const ray = new Raycaster();
      const y = (deckHeight(view.towers[0], true) + 0.62) * fitFor(view);
      for (const turns of [0, 1, 2, 3]) {
        placeCamera(camera, scene, turns, 1);
        scene.root.updateMatrixWorld(true);
        for (let place = 1; place <= size * size; place++) {
          const { x, z } = pegAt(place, size);
          const p = new Vector3(x * fitFor(view), y, z * fitFor(view)).project(camera);
          ray.setFromCamera(new Vector2(p.x, p.y), camera);
          expect(scene.tapped!(ray.intersectObject(scene.tappable!, false)[0].instanceId!), size + " wide, turned " + turns).toBe(place);
        }
      }
      // The floor went up: the same tap still finds its place.
      const higher: TowerView = { ...towers(1, 3, "0".repeat(size * size), size), close: true };
      for (const m of scene.show(higher)) m.step(1);
      placeCamera(camera, scene, 0, 1);
      scene.root.updateMatrixWorld(true);
      const p = new Vector3(pegAt(1, size).x * fitFor(higher), (deckHeight(higher.towers[0], true) + 0.62) * fitFor(higher), pegAt(1, size).z * fitFor(higher)).project(camera);
      ray.setFromCamera(new Vector2(p.x, p.y), camera);
      expect(scene.tapped!(ray.intersectObject(scene.tappable!, false)[0].instanceId!)).toBe(1);
    }
    expect(towerScene(towers(2, 0), dress).tappable).toBeUndefined();
  });

  it("moves only for what is new, and never when a place is only chosen", () => {
    const scene = towerScene(towers(2, 1), dress);
    expect(scene.show(towers(2, 1))).toEqual([]);
    expect(scene.show(towers(2, 1))).toEqual([]);
    const view: TowerView = { ...towers(1, 1), close: true };
    const phone = towerScene(view, dress);
    phone.show(view);
    const before = drawn(phone.root);
    expect(phone.show({ ...view, chosen: 5 })).toEqual([]);
    expect(phone.show({ ...view, chosen: 5, kind: 2 })).toEqual([]);
    expect(drawn(phone.root)).toBeGreaterThan(before);
    const built = towers(1, 1, "000030000");
    built.towers[0].blocks = 2;
    expect(phone.show({ ...built, close: true })).toHaveLength(1);
  });

  it("stays a small drawing: four tall towers are few calls", () => {
    for (const drawing of ["FULL", "LIGHT"] as const) {
      const scene = towerScene(towers(4, 12), { ...dress, drawing });
      scene.show(towers(4, 12));
      expect(parts(scene.root).filter((o) => o.visible && ((o as Mesh).isMesh || (o as Points).isPoints)).length).toBeLessThan(35);
    }
  });
});
