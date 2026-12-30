import { readdirSync, readFileSync, statSync } from "node:fs";
import { Color, type InstancedMesh, Matrix4, Mesh, type Object3D, Points, Raycaster, Texture, Vector2, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { type CubeView, parseBoard, pegRows } from "../../lib/cubeLines";
import { cubeScene, fallen, pegAt, placeAt } from "../../lib/stage3d/cubeScene";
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
    expect(app.filter((f) => loads(f, /^three(\/|$)/)).sort()).toEqual(["src/lib/stage3d/cubeScene.ts", "src/lib/stage3d/solidScene.ts", "src/lib/stage3d/stage.ts"]);
    expect(app.filter((f) => !f.startsWith("src/lib/stage3d/") && loads(f, /stage3d\/(stage|cubeScene|solidScene)/))).toEqual([]);
    expect(app.filter((f) => /import\("@\/lib\/stage3d\//.test(readFileSync(f, "utf8")))).toEqual(["src/components/live/CubeLines.tsx", "src/components/live/Solid.tsx"]);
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
