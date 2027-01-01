import type { Camera, Group, Object3D, Scene, Sprite } from "three";
import { Vector3 } from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parsePlace } from "../../lib/classEscape";
import { direction } from "../../lib/globePath";
import { type GlobeView, globeView, TREKS, whereNow } from "../../lib/globeTrek";
import { TIMED_PICTURES } from "../../lib/picture3d";
import { english as say } from "../../lib/say";

/*
 * Globe Trek's picture, run without a graphics chip: the renderer is a stand-in that keeps what it was asked to draw. So
 * where the camera looks, where the vehicle is and when it draws are checked here; how it looks needs a browser.
 */

const drawn: { scene: Scene; camera: Camera }[] = [];
let lost = 0;
vi.mock("three", async (original) => ({
  ...(await original<typeof import("three")>()),
  WebGLRenderer: class {
    domElement = document.createElement("canvas");
    private onScreen = true;
    setPixelRatio() {}
    setSize() {}
    setRenderTarget(map: unknown) { this.onScreen = map === null; }
    render(scene: Scene, camera: Camera) { if (this.onScreen) drawn.push({ scene, camera }); }
    dispose() {}
    forceContextLoss() { lost += 1; }
  },
}));

const listeners = { addEventListener() {}, removeEventListener() {} };
/** Every drawing command does nothing. */
const pen = new Proxy({}, { get: (_, what) => (what === "measureText" ? () => ({ width: 120 }) : () => undefined), set: () => true });
let waiting: ((now: number) => void)[] = [];
let clockNow = 0;
let quiet = false;
const host = { clientWidth: 1000, clientHeight: 700, appendChild() {}, closest: (what: string) => (what === "[data-quiet]" && quiet ? {} : null) } as unknown as HTMLElement;
/** Lets this many pictures come, 60 a second. Gives how many were drawn. */
function pass(pictures: number): number {
  const before = drawn.length;
  for (let i = 0; i < pictures; i++) {
    clockNow += 16;
    const now = waiting;
    waiting = [];
    now.forEach((picture) => picture(clockNow));
  }
  return drawn.length - before;
}

beforeEach(() => {
  drawn.length = 0;
  waiting = [];
  quiet = false;
  lost = 0;
  const observer = class { observe() {} disconnect() {} };
  vi.stubGlobal("document", { ...listeners, hidden: false, documentElement: {}, createElement: () => ({ ...listeners, style: {}, setAttribute() {}, remove() {}, getContext: () => pen }) });
  vi.stubGlobal("window", { devicePixelRatio: 1, matchMedia: () => ({ ...listeners, matches: false }) });
  vi.stubGlobal("getComputedStyle", () => ({ fontFamily: "sans-serif" }));
  vi.stubGlobal("ResizeObserver", observer);
  vi.stubGlobal("IntersectionObserver", observer);
  vi.stubGlobal("MutationObserver", observer);
  vi.stubGlobal("requestAnimationFrame", (picture: (now: number) => void) => waiting.push(picture));
  vi.stubGlobal("cancelAnimationFrame", () => { waiting = []; });
});
afterEach(() => vi.unstubAllGlobals());

const view = (trek: (typeof TREKS)[number], halves: number, close = false): GlobeView => {
  const shelters = trek.stops.map((_, i) => (i + 1) * 2);
  return globeView(parsePlace({ route: shelters.length * 2, legs: shelters.length, shelters, step: halves, opened: Math.floor(halves / 2), trek: trek.code })!, close, say);
};
const open = async (first: GlobeView, onTimed = () => undefined as void, timed = false) => {
  const { openGlobe3D } = await import("../../lib/stage3d/globeScene");
  return openGlobe3D(host, first, { drawing: "FULL", idle: true, turns: 0, timed, onTap() {}, onTurns() {}, onTimed, onLost() {} });
};
const last = () => drawn[drawn.length - 1];
const journey = () => last().scene.children.find((c) => (c as Group).isGroup) as Group;
const front = (root: Object3D) => root.children.find((c) => (c as Group).isGroup && c.visible && c.children.length > 2)!;
const named = () => journey().children.filter((c): c is Sprite => (c as Sprite).isSprite && c.visible);

describe("Globe Trek's picture", () => {
  it.each(TREKS.map((t) => [t.code, t] as const))("follows %s from its first place to its last: the vehicle where the class is, in front of the camera", async (_, trek) => {
    const picture = await open(view(trek, 0));
    for (let halves = 0; halves <= trek.stops.length * 2; halves++) {
      const next = view(trek, halves, halves % 2 === 0);
      picture.show(next);
      pass(900);
      const at = front(journey()).position;
      const should = new Vector3(...whereNow(next));
      expect(at.clone().normalize().distanceTo(should), halves + " halves").toBeLessThan(0.02);
      expect(at.length()).toBeGreaterThan(0.999);
      expect(at.length()).toBeLessThan(1.12);
      const seen = at.clone().project(last().camera);
      expect(Math.max(Math.abs(seen.x), Math.abs(seen.y)), halves + " halves").toBeLessThan(0.8);
      // Not on the far side: nearer to the camera than the middle of the Earth.
      expect(at.distanceTo(last().camera.position)).toBeLessThan(last().camera.position.length());
      expect(named().length).toBeGreaterThanOrEqual(1);
      expect(named().length).toBeLessThanOrEqual(2);
    }
    picture.close();
  });

  it("keeps north up, and turns it back after a flight past the pole without a flip", async () => {
    const rivers = TREKS.find((t) => t.code === "RIVERS")!;
    const picture = await open(view(rivers, 6));
    pass(60);
    picture.show(view(rivers, 8));
    let before = last().camera.up.clone();
    let sharpest = 0;
    for (let i = 0; i < 900; i++) {
      pass(1);
      sharpest = Math.max(sharpest, before.angleTo(last().camera.up));
      before = last().camera.up.clone();
    }
    expect(sharpest).toBeLessThan(0.12);
    const north = new Vector3(0, 1, 0).project(last().camera);
    expect(north.y).toBeGreaterThan(0.3);
    picture.close();
  });

  it("looks down on the place itself when the class stands there", async () => {
    const picture = await open(view(TREKS[0], 2, true));
    pass(30);
    const { lon, lat } = TREKS[0].stops[0];
    expect(last().camera.position.clone().normalize().distanceTo(new Vector3(...direction(lon, lat)))).toBeLessThan(0.15);
    picture.close();
  });

  it("draws only on a change for people who asked for stillness, and half as often when nothing is under way", async () => {
    quiet = true;
    const still = await open(view(TREKS[0], 0));
    pass(60);
    expect(pass(60)).toBe(0);
    still.show(view(TREKS[0], 1));
    // In its place at once, with no journey to watch.
    expect(pass(60)).toBe(1);
    expect(front(journey()).position.clone().normalize().distanceTo(new Vector3(...whereNow(view(TREKS[0], 1))))).toBeLessThan(0.001);
    still.close();
    quiet = false;
    const moving = await open(view(TREKS[0], 0));
    pass(120);
    expect(pass(60)).toBeLessThanOrEqual(31);
    moving.close();
  });

  it("says once how fast the device is, after the Earth is painted, and gives the chip back", async () => {
    const told = vi.fn();
    const picture = await open(view(TREKS[0], 0), told, true);
    pass(17 + TIMED_PICTURES + 5);
    expect(told.mock.calls).toEqual([[false]]);
    picture.close();
    expect(lost).toBe(1);
    expect(pass(20)).toBe(0);
  });
});
