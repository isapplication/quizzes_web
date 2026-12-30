import {
  AmbientLight, type BufferGeometry, CanvasTexture, Color, DirectionalLight, HemisphereLight, type Material, Mesh, type Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
  Raycaster, Scene, ShadowMaterial, SRGBColorSpace, type Texture, Vector2, WebGLRenderer,
} from "three";
import { type Drawing3D, type Picture3D, type Picture3DOptions, TIMED_PICTURES, tooSlow } from "@/lib/picture3d";

/*
 * A small stage for one thing on a table: the light, the camera that walks round it in quarters, taps, movement, the
 * theme's colours, and giving everything back at the end. It draws a picture only when something changed. What stands on
 * it is a Scene3D (cubeScene.ts); Tower teams and Turn and find can bring their own. This file and its neighbours are the
 * only ones that import three.js, and they are only ever fetched with import() (scripts/check-3d-bundle.mjs).
 */

/** A movement: {@code step} is called with 0 to 1 while it runs, and always once with 1. */
export interface Motion {
  ms: number;
  step: (part: number) => void;
}

/** What stands on the table: its foot is at height 0, its middle over 0, 0. */
export interface Scene3D<State> {
  root: Object3D;
  /** Everything it draws stays this near its own middle line, and this low: the camera keeps all of it in view, from every side. */
  wide: number;
  high: number;
  /** Puts everything in its place for this state, and says what may move there. Not moved: it is simply there. */
  show(state: State): Motion[];
  /** Before each picture: letters turn to face the reader. */
  face?(camera: PerspectiveCamera): void;
  /** What a tap can hit. */
  tappable?: Object3D;
  /** What was tapped, from the number of the hit part. */
  tapped?(part: number): number;
}

/** What a scene is dressed with: the theme's colours, read where the picture stands, and letters. */
export interface Dress {
  drawing: Drawing3D;
  /** Any CSS colour, variables and mixes too. {@code team}: read as that team's badge would (--team-bg). */
  colour(css: string, team?: number): Color;
  letter(text: string): Texture;
}

/** A quarter seen a little from the side, so that no peg hides the one behind it. */
export const ASIDE = 0.36;
/** How steeply the camera looks down. */
const DOWN = 0.56;
const VIEW_DEGREES = 26;
/** A little air round it. */
const MARGIN = 1.02;
const TURN_MS = 380;
/** A finger that moves less than this has tapped. */
const TAP_PX = 8;
/** A drag this many pixels long is a quarter. */
const QUARTER_PX = 170;
/** A class screen's picture goes round once in this time, at no more than 30 pictures a second. */
const ROUND_MS = 80_000;
const IDLE_GAP_MS = 32;
/** After a touch the picture stays where it was put for a while. */
const LEFT_ALONE_MS = 8_000;

const QUARTER = Math.PI / 2;
/** three.js sizes a letter as if the camera saw a right angle: this puts it back to units on the table. */
export const LETTER_UNIT = 1 / Math.tan((VIEW_DEGREES * Math.PI) / 360);

const settle = (part: number) => 1 - (1 - part) ** 3;

/**
 * How far away a round tin of this size just fills the picture. The same from every side, so the camera never moves in and
 * out while it walks round. {@code slope}: how much the picture opens up and down for each unit of distance.
 */
function farEnough(wide: number, half: number, slope: number, aspect: number): number {
  const [sin, cos] = [Math.sin(DOWN), Math.cos(DOWN)];
  const across = Math.hypot(wide / (slope * aspect), wide * cos) + half * sin;
  // Up and down it is one of four points that touches first: the near or the far edge, of the top or the foot.
  const upDown = [[wide, half], [wide, -half], [-wide, half], [-wide, -half]].map(([near, up]) => Math.abs(up * cos - near * sin) / slope + near * cos + up * sin);
  return Math.max(across, ...upDown) * MARGIN;
}

/** Where the camera stands after walking {@code turns} quarters to the right round something on the table. */
export function placeCamera(camera: PerspectiveCamera, { wide, high }: Pick<Scene3D<unknown>, "wide" | "high">, turns: number, aspect: number): void {
  camera.aspect = aspect;
  const middle = high / 2;
  const away = farEnough(wide, middle, Math.tan((camera.fov * Math.PI) / 360), aspect);
  const angle = turns * QUARTER + ASIDE;
  camera.position.set(Math.sin(angle) * Math.cos(DOWN) * away, middle + Math.sin(DOWN) * away, Math.cos(angle) * Math.cos(DOWN) * away);
  camera.near = Math.max(0.1, away - (wide + middle) * 1.5);
  camera.far = away + (wide + middle) * 3;
  camera.lookAt(0, middle, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

export const newCamera = () => new PerspectiveCamera(VIEW_DEGREES, 1, 0.1, 100);

export function openStage<State>(host: HTMLElement, first: State, dressed: (dress: Dress) => Scene3D<State>, o: Picture3DOptions): Picture3D<State> {
  const full = o.drawing === "FULL";
  const renderer = new WebGLRenderer({ alpha: true, antialias: full, powerPreference: full ? "default" : "low-power" });
  const canvas = renderer.domElement;
  renderer.setPixelRatio(full ? Math.min(window.devicePixelRatio || 1, 2) : 1);
  renderer.shadowMap.enabled = full;
  renderer.shadowMap.type = PCFShadowMap;
  // The light never moves, so shadows are worked out again only when something on the table did.
  renderer.shadowMap.autoUpdate = false;
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);

  const table = new Scene();
  const camera = newCamera();
  const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const look = host.closest("[data-site-theme]") ?? document.documentElement;
  const still = () => lessMotion.matches || host.closest("[data-quiet]") !== null;

  let scene: Scene3D<State>;
  let state = first;
  let textures: Texture[] = [];
  let turns = o.turns;
  /** Where the camera is now, in quarters: on its way to {@code turns}, or under a finger. */
  let at = o.turns;
  let motions: (Motion & { from: number })[] = [];
  let turning: { from: number; since: number } | null = null;
  let times: number[] | null = o.timed ? [] : null;
  let frame = 0;
  let drawnAt = 0;
  let idleFrom = 0;
  let changed = true;
  let inView = true;
  let closed = false;

  // ---- the theme

  const probe = document.createElement("i");
  probe.hidden = true;
  host.appendChild(probe);
  const dot = document.createElement("canvas");
  dot.width = dot.height = 1;
  const pen = dot.getContext("2d", { willReadFrequently: true });

  /** The browser works the colour out, whatever way the theme wrote it: one painted dot has it as plain red, green, blue. */
  function colour(css: string, team?: number): Color {
    probe.className = team ? "team-" + team : "";
    probe.style.color = "";
    probe.style.color = css;
    const read = getComputedStyle(probe).color;
    if (!pen) return new Color(0.5, 0.5, 0.5);
    pen.clearRect(0, 0, 1, 1);
    pen.fillStyle = read;
    pen.fillRect(0, 0, 1, 1);
    const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
    return new Color().setRGB(r / 255, g / 255, b / 255, SRGBColorSpace);
  }

  function letter(text: string): Texture {
    const size = full ? 128 : 64;
    const sheet = document.createElement("canvas");
    sheet.width = sheet.height = size;
    const c = sheet.getContext("2d");
    if (c) {
      c.font = "800 " + size * 0.7 + "px " + getComputedStyle(host).fontFamily;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.lineJoin = "round";
      c.lineWidth = size * 0.2;
      c.strokeStyle = "white";
      c.fillStyle = "black";
      c.strokeText(text, size / 2, size * 0.54);
      c.fillText(text, size / 2, size * 0.54);
    }
    const texture = new CanvasTexture(sheet);
    texture.colorSpace = SRGBColorSpace;
    textures.push(texture);
    return texture;
  }

  // ---- what stands on the table

  function clear() {
    table.traverse((thing) => {
      const { geometry, material } = thing as Mesh<BufferGeometry, Material | Material[]>;
      geometry?.dispose();
      for (const m of material ? [material].flat() : []) m.dispose();
      (thing as { dispose?: () => void }).dispose?.();
    });
    table.clear();
    for (const t of textures) t.dispose();
    textures = [];
  }

  /** Built when it opens, and again when the site theme changes under it. */
  function build() {
    clear();
    scene = dressed({ drawing: o.drawing, colour, letter });
    const warm = colour("color-mix(in oklab, var(--j-act, var(--pc)) 12%, white)");
    table.add(scene.root, new HemisphereLight(0xffffff, warm, full ? 1.7 : 1.9), new AmbientLight(0xffffff, 0.25));
    const sun = new DirectionalLight(0xffffff, 1.7);
    const middle = scene.high / 2;
    const reach = Math.hypot(scene.wide, middle);
    sun.position.set(reach * 0.9, middle + reach * 2.4, reach * 0.7);
    sun.target.position.set(0, middle, 0);
    table.add(sun, sun.target);
    if (full) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.radius = 4;
      sun.shadow.normalBias = 0.03;
      const wide = reach * 1.25;
      Object.assign(sun.shadow.camera, { left: -wide, right: wide, top: wide, bottom: -wide, near: 0.1, far: reach * 6 });
      // The table itself is not drawn, only the shadow on it: the theme's own card is the table.
      const ground = new Mesh(new PlaneGeometry(reach * 6, reach * 6), new ShadowMaterial({ opacity: 0.2 }));
      ground.rotation.x = -QUARTER;
      ground.receiveShadow = true;
      table.add(ground);
    }
    motions = [];
    for (const m of scene.show(state)) m.step(1);
    changed = true;
    fit();
  }

  // ---- drawing

  function fit() {
    const { clientWidth, clientHeight } = host;
    if (clientWidth === 0 || clientHeight === 0) return;
    renderer.setSize(clientWidth, clientHeight, false);
    ask();
  }

  /** Asks for one picture. Many asks before it comes are still one. */
  function ask() {
    if (frame === 0 && !closed && inView && !document.hidden) frame = requestAnimationFrame(picture);
  }

  const idling = (now: number) => o.idle && !drag && !turning && now >= idleFrom && !still();

  function picture(now: number) {
    frame = 0;
    const goesRound = idling(now);
    // Only going round: every other picture is enough, and half the work.
    if (goesRound && motions.length === 0 && !changed && !times && now - drawnAt < IDLE_GAP_MS) return ask();

    motions = motions.filter((m) => {
      const part = Math.min(1, Math.max(0, (now - m.from) / m.ms));
      m.step(part);
      changed = true;
      return part < 1;
    });
    if (turning) {
      const part = still() ? 1 : Math.min(1, (now - turning.since) / TURN_MS);
      at = turning.from + (turns - turning.from) * settle(part);
      if (part === 1) turning = null;
    } else if (goesRound) {
      at += (Math.min(now - drawnAt, 100) / ROUND_MS) * 4;
    }

    placeCamera(camera, scene, at, host.clientWidth / Math.max(1, host.clientHeight));
    scene.face?.(camera);
    renderer.shadowMap.needsUpdate = changed;
    renderer.render(table, camera);
    changed = false;
    drawnAt = now;

    if (times) {
      times.push(now);
      if (times.length >= TIMED_PICTURES) {
        const slow = tooSlow(times);
        times = null;
        o.onTimed(slow);
        if (closed) return;
      }
    }
    if (motions.length > 0 || turning || times || idling(now)) ask();
  }

  // ---- a finger or a mouse

  const ray = new Raycaster();
  let drag: { id: number; x: number; y: number; from: number; moved: boolean } | null = null;

  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: at, moved: false };
  }

  function move(e: PointerEvent) {
    if (drag?.id !== e.pointerId) return;
    const across = e.clientX - drag.x;
    if (!drag.moved && Math.hypot(across, e.clientY - drag.y) < TAP_PX) return;
    if (!drag.moved) canvas.setPointerCapture(e.pointerId);
    drag.moved = true;
    turning = null;
    at = drag.from - across / QUARTER_PX;
    ask();
  }

  function up(e: PointerEvent) {
    if (drag?.id !== e.pointerId) return;
    const { moved } = drag;
    drag = null;
    idleFrom = performance.now() + LEFT_ALONE_MS;
    if (e.type === "pointercancel" && !moved) return;
    if (moved) {
      turnTo(Math.round(at));
      o.onTurns?.(turns);
    } else if (scene.tappable && scene.tapped && o.onTap) {
      const box = canvas.getBoundingClientRect();
      ray.setFromCamera(new Vector2(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2), camera);
      const part = ray.intersectObject(scene.tappable, false)[0]?.instanceId;
      if (part !== undefined) o.onTap(scene.tapped(part));
    }
    // A class screen waits, then goes on turning.
    if (o.idle) window.setTimeout(ask, LEFT_ALONE_MS + 50);
  }

  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);

  // ---- the world around it

  function lost(e: Event) {
    e.preventDefault();
    o.onLost();
  }
  canvas.addEventListener("webglcontextlost", lost);
  document.addEventListener("visibilitychange", seen);
  lessMotion.addEventListener("change", ask);
  const size = new ResizeObserver(fit);
  size.observe(host);
  const view = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; seen(); });
  view.observe(host);
  // Quiet mode only needs a new picture; another theme needs new colours, and so does a skin that arrives late.
  const watched = new MutationObserver((marks) => (marks.some((m) => m.attributeName !== "data-quiet") ? build() : ask()));
  watched.observe(look, { attributes: true, attributeFilter: ["class", "data-site-theme", "data-skin", "data-quiet"] });

  function seen() {
    // Pictures do not come while the page is hidden, so the gap across it says nothing about the device.
    if (times) times = [];
    ask();
  }

  function turnTo(next: number) {
    // Also after a drag, when the page says back what it was just told: that turn is already under way.
    if (next === turns && (turning || at === next)) return;
    turns = next;
    turning = { from: at, since: performance.now() };
    idleFrom = turning.since + LEFT_ALONE_MS;
    ask();
  }

  function close() {
    closed = true;
    cancelAnimationFrame(frame);
    canvas.removeEventListener("webglcontextlost", lost);
    document.removeEventListener("visibilitychange", seen);
    lessMotion.removeEventListener("change", ask);
    size.disconnect();
    view.disconnect();
    watched.disconnect();
    clear();
    renderer.dispose();
    // Browsers keep only a few of these alive: this one is given back now, not whenever memory is cleaned.
    renderer.forceContextLoss();
    canvas.remove();
    probe.remove();
  }

  try {
    build();
  } catch (e) {
    close();
    throw e;
  }

  return {
    show(next) {
      state = next;
      const now = performance.now();
      const moves = scene.show(next);
      // Whatever still moved is at its place already: the scene has just put everything there.
      motions = still() ? [] : moves.map((m) => ({ ...m, from: now }));
      for (const m of moves) m.step(motions.length > 0 ? 0 : 1);
      changed = true;
      ask();
    },
    turnTo,
    close,
  };
}
