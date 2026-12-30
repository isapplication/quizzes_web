import { Color, type InstancedMesh, type Mesh, type Object3D, Raycaster, type Sprite, Texture, Vector2, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { isSeenFrom, partsOf, type PlainSolid, SHAPES, type Solid, type SolidShape } from "../../lib/solids";
import { solidScene } from "../../lib/stage3d/solidScene";
import { type Dress, newCamera, placeCamera } from "../../lib/stage3d/stage";

/* Turn and find in 3D, as far as it can be checked without a screen: it agrees with the flat pictures and the letters. */

const dress: Dress = { drawing: "FULL", colour: () => new Color(0.5, 0.5, 0.5), letter: () => new Texture() };
const shapes = Object.keys(SHAPES) as SolidShape[];
const open = (solid: Solid, upsideDown = false) => solidScene({ solid, upsideDown, chosen: null }, dress);
const parts = (root: Object3D) => { const all: Object3D[] = []; root.traverse((o) => all.push(o)); return all; };
const signs = (root: Object3D) => parts(root).filter((o): o is Sprite => (o as Sprite).isSprite === true);
const tall: Solid = { kind: "CUBES", heights: [[6, 6], [1, 0]], asks: "FRONT" };
const flat: Solid = { kind: "CUBES", heights: Array.from({ length: 10 }, () => Array.from({ length: 10 }, () => 1)) };

/** A cube with a letter on the front, the hidden bottom left back corner and the top. */
const lettered: PlainSolid = {
  kind: "SOLID", shape: "CUBE",
  marks: [{ letter: "A", at: [0, 0, 0.8] }, { letter: "B", at: [-0.8, -0.8, -0.8] }, { letter: "C", at: [0, 0.8, 0] }],
};

function tapAt(scene: ReturnType<typeof open>, camera: ReturnType<typeof newCamera>, sprite: Sprite) {
  const p = sprite.getWorldPosition(new Vector3()).project(camera);
  const ray = new Raycaster();
  ray.setFromCamera(new Vector2(p.x, p.y), camera);
  const hit = ray.intersectObject(scene.tappable!, false)[0]?.instanceId;
  return hit === undefined ? null : scene.tapped!(hit);
}

describe("the object on the stage", () => {
  it.each([["a tall stack", tall], ["a wide stack", flat], ["a cake", { kind: "SLICES", cut: "ROUND", coloured: [1, 0, 0] }], ["a bar", { kind: "SLICES", cut: "BAR", coloured: [1, 0, 1, 0, 0, 1, 0, 1, 1, 1, 0, 1] }],
    ...shapes.map((shape) => [shape, { kind: "SOLID", shape }])] as [string, Solid][])("%s stays in the picture from every side and is not left small", (_, solid) => {
    const camera = newCamera();
    const scene = open(solid);
    scene.root.updateMatrixWorld(true);
    const points: Vector3[] = [];
    for (const o of parts(scene.root)) {
      const mesh = o as InstancedMesh;
      if (!mesh.isMesh) continue;
      const at = mesh.geometry.getAttribute("position");
      for (let k = 0; k < (mesh.isInstancedMesh ? mesh.count : 1); k++) {
        for (let i = 0; i < at.count; i += 1) {
          const v = new Vector3().fromBufferAttribute(at, i);
          if (mesh.isInstancedMesh) { const m = mesh.matrix.clone(); mesh.getMatrixAt(k, m); v.applyMatrix4(m); }
          points.push(v.applyMatrix4(mesh.matrixWorld));
        }
      }
    }
    expect(Math.min(...points.map((p) => p.y)), "it stands on the table").toBeGreaterThanOrEqual(-0.03);
    for (const shape of [0.8, 1.6]) {
      let widest = 0;
      for (let turns = 0; turns < 4; turns += 0.5) {
        placeCamera(camera, scene, turns, shape);
        for (const point of points) { const p = point.clone().project(camera); widest = Math.max(widest, Math.abs(p.x), Math.abs(p.y)); }
      }
      expect(widest, "at " + shape).toBeLessThanOrEqual(1);
      expect(widest, "at " + shape).toBeGreaterThan(0.6);
    }
  });

  it("has every cube of the stack, also the hidden ones, and few things to draw", () => {
    const scene = open({ kind: "CUBES", heights: [[3, 2], [1, 1]] });
    const drawn = parts(scene.root).filter((o): o is InstancedMesh => (o as InstancedMesh).isInstancedMesh === true);
    expect(drawn.map((o) => o.count)[0]).toBe(7);
    expect(parts(open(flat).root).filter((o) => (o as Mesh).isMesh).length).toBeLessThan(4);
    // The back row stands far away and the first place is on the left, as in the flat picture.
    const m = drawn[0].matrix.clone();
    drawn[0].getMatrixAt(0, m);
    expect(new Vector3().setFromMatrixPosition(m).toArray()).toEqual([-0.5, 0.5, -0.5]);
  });

  it("puts a berry on each coloured slice", () => {
    const berries = parts(open({ kind: "SLICES", cut: "ROUND", coloured: [1, 0, 1, 0] }).root).filter((o): o is InstancedMesh => (o as InstancedMesh).isInstancedMesh === true);
    expect(berries.map((b) => b.count)).toEqual([2]);
  });
});

describe("the letters", () => {
  it.each(shapes)("%s shows a letter exactly while its part is turned to the reader", (shape) => {
    const all = partsOf(shape);
    const camera = newCamera();
    for (let from = 0; from < all.length; from += 6) {
      const marks = all.slice(from, from + 6).map((p, i) => ({ letter: "ABCDEF"[i], at: p.at }));
      const scene = open({ kind: "SOLID", shape, marks });
      for (let turns = 0; turns < 4; turns++) {
        placeCamera(camera, scene, turns, 1);
        scene.face!(camera);
        const eye = camera.position.clone();
        eye.y -= signs(scene.root)[0].parent!.position.y;
        expect(signs(scene.root).map((s) => s.visible)).toEqual(marks.map((m) => isSeenFrom(shape, m.at, [eye.x, eye.y, eye.z])));
      }
    }
  });

  it("every part can be brought to the front by turning and tipping over", () => {
    const camera = newCamera();
    for (const shape of shapes) {
      for (const part of partsOf(shape)) {
        const solid: Solid = { kind: "SOLID", shape, marks: [{ letter: "A", at: part.at }] };
        const isShown = [false, true].some((upsideDown) => [0, 1, 2, 3].some((turns) => {
          const scene = open(solid);
          scene.show({ solid, upsideDown, chosen: null });
          placeCamera(camera, scene, turns, 1);
          scene.face!(camera);
          return signs(scene.root)[0].visible;
        }));
        expect(isShown, shape + " " + part.at).toBe(true);
      }
    }
  });

  it("is found by a tap, and a hidden one is not", () => {
    const camera = newCamera();
    const scene = open(lettered);
    placeCamera(camera, scene, 0, 1);
    scene.face!(camera);
    const [front, hidden, top] = signs(scene.root);
    expect([front.visible, hidden.visible, top.visible]).toEqual([true, false, true]);
    expect([tapAt(scene, camera, front), tapAt(scene, camera, top)]).toEqual([0, 2]);
    expect(tapAt(scene, camera, hidden)).not.toBe(1);
  });

  it("turns over in a moment, about its middle, and shows what was underneath", () => {
    const camera = newCamera();
    const scene = open(lettered);
    const moves = scene.show({ solid: lettered, upsideDown: true, chosen: "B" });
    expect(moves).toHaveLength(1);
    moves[0].step(0);
    expect(signs(scene.root)[2].getWorldPosition(new Vector3()).y).toBeCloseTo(1.6, 4);
    moves[0].step(1);
    placeCamera(camera, scene, 0, 1);
    scene.face!(camera);
    const [, hidden, top] = signs(scene.root);
    expect([hidden.visible, top.visible]).toEqual([true, false]);
    // The chosen letter is larger; choosing alone moves nothing.
    expect(hidden.scale.x).toBeGreaterThan(top.scale.x);
    expect(scene.show({ solid: lettered, upsideDown: true, chosen: null })).toEqual([]);
  });
});
