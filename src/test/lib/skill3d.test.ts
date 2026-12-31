import { readdirSync, readFileSync } from "node:fs";
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Object3D, PerspectiveCamera, Scene, Texture, Vector3 } from "three";
import { describe, expect, it, vi } from "vitest";
import { makeBeach, SEA_LEVEL } from "@/lib/skill3d/beach";
import { freeTree, madeMany, noise, randomAt } from "@/lib/skill3d/common";
import { islandShape } from "@/lib/skill3d/island";
import { firstShown, pegSpot, placeX, rowY } from "@/lib/skill3d/scenes/shapeCode";
import { fitCamera, type Stage, tallness, type View } from "@/lib/skill3d/stage";
import { gustAt } from "@/lib/skill3d/wind";

/*
 * The world of the skill games, as far as it can be checked without a screen. Vitest runs here without a window, so that
 * these imports work at all shows that no file touches the page while it loads. How it looks needs a browser.
 */

const FOLDER = "src/lib/skill3d/";
const sourceFiles = (folder: string) => readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((file) => /\.tsx?$/.test(file)).map((file) => folder + file);

describe("three.js in the skill games", () => {
  it("comes with import() only: outside lib/skill3d just the types and the levels are imported directly", () => {
    const directImport = /^(?:import|export)\b(?! type)[^;]*?from\s+"@\/lib\/skill3d\/([^"]+)"/gm;
    const outside = sourceFiles("src/").filter((file) => !file.startsWith(FOLDER) && !file.startsWith("src/test/"));
    const imported = outside.flatMap((file) => [...readFileSync(file, "utf8").matchAll(directImport)].map((match) => match[1]));
    expect(imported.filter((name) => name !== "levels" && name !== "types")).toEqual([]);
  });

  it("is not pulled in by the types and the levels", () => {
    for (const name of ["levels.ts", "types.ts"]) expect(readFileSync(FOLDER + name, "utf8")).not.toMatch(/^import(?! type)/m);
  });
});

describe("chance", () => {
  it("is the same every time and stays between 0 and 1", () => {
    for (let i = -20; i < 20; i++) {
      for (const value of [randomAt(i, i * 3), noise(i * 0.37, i * 0.71), gustAt(i, -i, i * 5)]) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
    expect(randomAt(3, 4)).toBe(randomAt(3, 4));
    expect(noise(1.5, 2.5)).toBe(noise(1.5, 2.5));
  });
});

describe("the ground", () => {
  it("is above the sea in the middle and under it far out", () => {
    const beach = islandShape({ x: 0, radius: 8, top: 0, seaLevel: SEA_LEVEL, seed: 5, isSandy: true });
    expect(Math.abs(beach.heightAt(0, 0))).toBeLessThan(0.5);
    expect(beach.heightAt(40, 0)).toBeLessThan(SEA_LEVEL);
  });
});

describe("the camera", () => {
  const view: View = {
    corners: [[-3.4, 6.3, -0.6], [6.2, 6.3, -0.6], [-3.4, -0.1, 2.4], [6.2, -0.1, 2.4]].map(([x, y, z]) => new Vector3(x, y, z)),
    middle: new Vector3(1.4, 3, 0),
    direction: new Vector3(0.06, 0.13, 1),
  };
  const heightsInPicture = (aspect: number, topShare = 0) => {
    const camera = new PerspectiveCamera(32, aspect, 0.3, 9000);
    const { from, to } = fitCamera(camera, view, topShare);
    camera.position.copy(from);
    camera.lookAt(to);
    camera.updateMatrixWorld();
    const seen = view.corners.map((corner) => corner.clone().project(camera));
    for (const { x } of seen) expect(Math.abs(x)).toBeLessThan(1);
    return seen.map(({ y }) => y);
  };

  it.each([2.2, 1.5, 1, 0.5])("sees every corner in a box %f times as wide as high", (aspect) => {
    for (const y of heightsInPicture(aspect)) expect(Math.abs(y)).toBeLessThan(1);
  });

  it("leaves the top free for a message", () => {
    const quarter = 0.25;
    expect(Math.max(...heightsInPicture(1.6, quarter))).toBeLessThan(1 - 2 * quarter + 0.02);
  });

  it("knows a phone from a wide screen", () => {
    expect(tallness(16 / 9)).toBe(0);
    expect(tallness(375 / 600)).toBeGreaterThan(0.9);
  });
});

describe("the board of Shape code", () => {
  it("puts a shorter row in the middle of the places", () => {
    const middle = (places: number) => (placeX(0, places) + placeX(places - 1, places)) / 2;
    expect(middle(3)).toBeCloseTo(middle(4));
    expect(rowY(1)).toBeGreaterThan(rowY(0));
  });

  it("gives every ball of a try its own hole", () => {
    const spots = [0, 1, 2, 3].map((peg) => pegSpot(2, peg, 0).join());
    expect(new Set(spots).size).toBe(4);
  });

  it("keeps the last six tries and room for the next row", () => {
    expect([0, 6, 7, 12].map(firstShown)).toEqual([0, 0, 1, 6]);
  });
});

describe("the parts", () => {
  it("draws a thing at many places in one go", () => {
    const holes = madeMany(new BoxGeometry(), new MeshStandardMaterial(), [[0, 0, 0], [1, 2, 3]]);
    expect(holes.count).toBe(2);
    expect([...holes.instanceMatrix.array.slice(28, 31)]).toEqual([1, 2, 3]);
  });

  it("gives back shapes, paints and pictures", () => {
    const picture = new Texture();
    const paint = new MeshStandardMaterial({ map: picture });
    const shape = new BoxGeometry();
    const freed = vi.fn();
    for (const held of [picture, paint, shape]) held.addEventListener("dispose", freed);
    freeTree(new Group().add(new Mesh(shape, paint)));
    expect(freed).toHaveBeenCalledTimes(3);
  });

  it("builds a light beach without animals and children", () => {
    const { stage, addChildren, onMove } = fakeStage({ isLight: true });
    makeBeach(stage, BEACH);
    expect(addChildren).not.toHaveBeenCalled();
    expect(onMove).not.toHaveBeenCalled();
  });

  it("builds a full beach with them", () => {
    const { stage, addChildren, onMove } = fakeStage({ isLight: false });
    // The butterfly's wings are painted on a canvas, which is not there without a window.
    makeBeach(stage, { ...BEACH, butterfly: undefined });
    expect(addChildren).toHaveBeenCalledTimes(1);
    expect(onMove).toHaveBeenCalledTimes(1);
  });
});

const BEACH: Parameters<typeof makeBeach>[1] = {
  isClear: () => false,
  palms: [],
  lanterns: [],
  children: [{ look: "girl", x: 1, z: -1, scale: 2, facing: 0 }],
  crab: { left: -2, right: 2, z: 3 },
  butterfly: { places: [[0, 1, 0], [1, 1, 0]] },
};

/** Only what makeBeach asks of the stage. */
function fakeStage({ isLight }: { isLight: boolean }) {
  const addChildren = vi.fn(async () => {});
  const onMove = vi.fn();
  const parts = {
    scene: new Scene(), world: { setSeabed: vi.fn() }, time: { value: 0 }, pixels: { value: 1000 }, isCalm: false, isLight, isSmallScreen: true,
    addPalm: vi.fn(), addLantern: vi.fn(() => new Object3D()), addChildren, onMove,
  };
  return { stage: parts as unknown as Stage, addChildren, onMove };
}
