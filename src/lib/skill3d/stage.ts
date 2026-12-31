import {
  BoxGeometry, Color, CylinderGeometry, Group, InstancedMesh, MathUtils, Mesh, MeshStandardMaterial, Object3D, PerspectiveCamera, type Plane, PointLight, Raycaster, Scene, TorusGeometry, Vector2,
  Vector3, WebGLRenderer, type WebGLRenderTarget,
} from "three";
import { freeTree, made, turned, type Uniform } from "./common";
import { Spray } from "./effects";
import { bendPalms } from "./island";
import { type Child, type ChildName, type ChildPlace, makeChild, moveChild, prepareChildren } from "./kids";
import { GameSound } from "./sound";
import { FIRST_PICTURE, type Sky } from "./types";
import { gustAt } from "./wind";
import { type BirdRoom, makeWorld, SKIES, type SkyLook, type World } from "./world";
import { worn } from "./worn";

/* The stage every skill game stands on: picture, camera that fits any screen, world, skies, wind, sound, confetti, children and taps. */

// ---------------------------------------------------------------- confetti

const CONFETTI_COLOURS = [0xffc94a, 0xd8452a, 0x37a058, 0xffffff, 0x7a5bd1];
const PIECES = 110;
/** In the calm and in the light picture only one piece in six flies. */
const FEWER = 6;

export interface CheerOptions {
  /** Metres a second, upwards and to the sides. */
  up?: number;
  wide?: number;
  /** Metres. */
  size?: number;
}

class Confetti {
  readonly mesh = new InstancedMesh(new BoxGeometry(1, 0.08, 0.7), new MeshStandardMaterial({ roughness: 0.6 }), PIECES);
  private readonly pieces = Array.from({ length: PIECES }, () => ({ at: new Vector3(), speed: new Vector3(), turn: Math.random() * 6, secondsLeft: 0 }));
  private readonly put = new Object3D();
  private size = 0;

  constructor(private readonly hasFewPieces: boolean) {
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    for (let i = 0; i < PIECES; i++) this.mesh.setColorAt(i, new Color(CONFETTI_COLOURS[i % CONFETTI_COLOURS.length]));
  }

  throw(from: Vector3, { up, wide, size }: Required<CheerOptions>): void {
    this.size = size;
    this.pieces.forEach((piece, i) => {
      const flies = !this.hasFewPieces || i % FEWER === 0;
      piece.secondsLeft = flies ? 2.2 + Math.random() * 1.4 : 0;
      piece.at.set(from.x + (Math.random() - 0.5) * wide * 0.5, from.y + (Math.random() - 0.5) * wide * 0.2, from.z);
      piece.speed.set((Math.random() - 0.5) * 2 * wide, up * (0.5 + Math.random() * 0.7), (Math.random() - 0.5) * 2 * wide);
    });
  }

  sweep(): void {
    for (const piece of this.pieces) piece.secondsLeft = 0;
  }

  move(seconds: number): void {
    this.mesh.visible = this.pieces.some((piece) => piece.secondsLeft > 0);
    if (!this.mesh.visible) return;
    const { put } = this;
    this.pieces.forEach((piece, i) => {
      piece.secondsLeft -= seconds;
      piece.speed.y -= seconds * 9;
      piece.speed.multiplyScalar(Math.exp(-seconds * 0.9));
      piece.at.addScaledVector(piece.speed, seconds);
      piece.turn += seconds * 7;
      put.position.copy(piece.at);
      put.rotation.set(piece.turn, piece.turn * 0.6, i);
      put.scale.setScalar(this.size * Math.max(0.001, Math.min(1, piece.secondsLeft * 3)));
      put.updateMatrix();
      this.mesh.setMatrixAt(i, put.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- the camera

/** What must be in the picture. */
export interface View {
  /** Points that must all be seen. */
  corners: Vector3[];
  /** Where the camera looks. */
  middle: Vector3;
  /** From there to the camera. */
  direction: Vector3;
}

const NEAREST = 2;
/** Far enough for two islands 85 metres apart on a phone held upright. */
const FARTHEST = 400;
/** How much of the picture the corners may fill: a little air is left at the edges. */
const EDGE = 0.95;

/** 0 on a wide screen, 1 on a phone held upright. */
export const tallness = (aspect: number): number => MathUtils.clamp((1.5 - aspect) / 0.9, 0, 1);

/**
 * Finds where the camera stands so that every corner is seen, as near as that allows, with the room above and below used
 * evenly. {@code topShare} is the part of the picture's height, from the top, that must stay free. Changes only the copy it returns.
 */
export function fitCamera(camera: PerspectiveCamera, { corners, middle, direction }: View, topShare = 0): { from: Vector3; to: Vector3 } {
  const top = Math.min(EDGE, 1 - 2 * topShare);
  const bottom = -EDGE;
  const probe = camera.clone();
  const towards = direction.clone().normalize();
  const to = middle.clone();
  const seenFrom = (away: number) => {
    probe.position.copy(to).addScaledVector(towards, away);
    probe.lookAt(to);
    probe.updateMatrixWorld();
    return corners.map((corner) => corner.clone().project(probe));
  };
  const heightsFrom = (away: number) => {
    const heights = seenFrom(away).map((corner) => corner.y);
    return { highest: Math.max(...heights), lowest: Math.min(...heights) };
  };
  const everythingFits = (away: number) => {
    const { highest, lowest } = heightsFrom(away);
    return seenFrom(away).every(({ x, z }) => z < 1 && Math.abs(x) < EDGE) && highest - lowest < top - bottom;
  };

  let away = FARTHEST;
  for (let round = 0; round < 5; round++) {
    // As near as everything fits, then look up or down so that the room is used evenly; that changes what fits, so again.
    let near = NEAREST;
    away = FARTHEST;
    for (let i = 0; i < 16; i++) {
      const between = (near + away) / 2;
      if (everythingFits(between)) away = between;
      else near = between;
    }
    const { highest, lowest } = heightsFrom(away);
    to.y += ((highest + lowest) / 2 - (top + bottom) / 2) * Math.tan((camera.fov * Math.PI) / 360) * away;
  }
  return { from: to.clone().addScaledVector(towards, away), to };
}

// ---------------------------------------------------------------- lanterns

export interface Lantern {
  x: number;
  y: number;
  z: number;
  scale?: number;
  /** How bright it is beside other lanterns. */
  strength?: number;
}

function makeLantern({ x, y, z, scale = 1, strength = 1 }: Lantern): { lantern: Group; light(looks: SkyLook): void } {
  const iron = worn("iron", 0x222222);
  const glassPaint = new MeshStandardMaterial({ color: 0xfff0cf, emissive: 0xffa640, emissiveIntensity: 0, roughness: 0.25, transparent: true, opacity: 0.85 });
  const glass = new Mesh(new CylinderGeometry(0.13, 0.15, 0.34, 14), glassPaint);
  glass.position.y = 0.27;
  const flame = new PointLight(0xffa552, 0, 16, 1.7);
  flame.position.set(0, 0.35, 0.1);
  const roof = turned([[0, 0.16], [0.05, 0.15], [0.07, 0.08], [0.18, 0.02], [0.18, 0], [0, 0]], 18);
  const lantern = new Group();
  lantern.add(
    made(new CylinderGeometry(0.17, 0.19, 0.09, 18), iron, [0, 0.045, 0]),
    glass,
    made(roof, iron, [0, 0.44, 0]),
    made(new TorusGeometry(0.13, 0.012, 8, 24, Math.PI), iron, [0, 0.6, 0]),
    flame,
  );
  const bar = new CylinderGeometry(0.01, 0.01, 0.38, 6);
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + 0.8;
    lantern.add(made(bar, iron, [Math.cos(angle) * 0.165, 0.27, Math.sin(angle) * 0.165]));
  }
  lantern.position.set(x, y, z);
  lantern.scale.setScalar(scale);
  return {
    lantern,
    light({ lamps }) {
      flame.intensity = lamps * strength * 0.35;
      glassPaint.emissiveIntensity = lamps ? 4 : 0;
    },
  };
}

// ---------------------------------------------------------------- the stage

export interface StageOptions {
  /** The picture fills it and follows its size. */
  box: HTMLElement;
  /** Reduced motion: nothing moves by itself. */
  calm: boolean;
  /** A lighter picture: no water mirror, pixel ratio 1, small shadows, few particles, no children or animals. */
  light: boolean;
  sky: Sky;
  seaLevel: number;
  /** What must be seen; {@code tall} goes from 0 on a wide screen to 1 on a phone held upright. Asked again when the box changes. */
  view: (tall: number) => View;
  /** The learner drags in the picture, so a finger on it does not scroll the page. */
  drags?: boolean;
  /** Degrees, up and down. */
  fov?: number;
  /** How far from {@code centre} shadows fall, in metres; smaller is sharper. */
  shadowReach?: number;
  /** How far to the right it rains, in metres; for a scene longer than most. */
  rainUntil?: number;
  centre?: Vector3;
  birdRoom?: Partial<BirdRoom>;
  /** Pixels at the top that something of the page covers. */
  messageRoom?: number;
  /** The browser took the picture away. The scene must be disposed and may be opened again. */
  onLost?: () => void;
}

/** A finger or a mouse. */
export type Pointer = Pick<MouseEvent, "clientX" | "clientY">;

export interface Stage {
  scene: Scene;
  camera: PerspectiveCamera;
  renderer: WebGLRenderer;
  world: World;
  sound: GameSound;
  spray: Spray;
  box: HTMLElement;
  isCalm: boolean;
  isLight: boolean;
  /** A phone: half the grass is enough. */
  isSmallScreen: boolean;
  /** The world's clock and dots per metre, for shaders. */
  time: Uniform<number>;
  pixels: Uniform<number>;
  /** What the children follow with their eyes, or null. */
  watch: Vector3 | null;
  /** Asks {@code view} again and walks there. Call it when what must be seen has changed. */
  fitView(): void;
  setSky(sky: Sky): SkyLook;
  /** A lantern on the ground, a table or a post. It is lit at night and in rain. */
  addLantern(lantern: Lantern): Group;
  /** A palm from makePalm, which then bends with the wind. */
  addPalm(palm: Group): void;
  /** Resolves when they stand there: they are worked out after the first picture, being the slowest thing to build. None in the light picture. */
  addChildren(places: (ChildPlace & { look: ChildName })[]): Promise<void>;
  /** Confetti from {@code at}, cheering children and rising notes. */
  cheer(at: Vector3, options?: CheerOptions): void;
  /** Ends the cheering at once. */
  calmDown(): void;
  /** Something falls into the sea, or leaps out of it. */
  splash(x: number, z: number, strength?: number): void;
  /** Runs before every picture, also in the calm version: {@code move(seconds since the last picture, seconds since the start)}. */
  onMove(move: (passed: number, seconds: number) => void): void;
  /** Resolves after this time, or at once when the stage is disposed. */
  wait(milliseconds: number): Promise<void>;
  /** The first of {@code things} under the finger, or null, also before the first picture. A group counts when any part of it is touched. */
  touched(pointer: Pointer, things: Object3D[]): { thing: Object3D; point: Vector3 } | null;
  /** Where the finger points on a plane, or null when it points past it. */
  pointOn(pointer: Pointer, plane: Plane): Vector3 | null;
  /** Shows the picture. Call it when the scene is built. */
  start(): void;
  /** Frees everything. Safe to call twice. */
  dispose(): void;
}

const CHEER_SECONDS = 3.4;
/** A longer gap between two pictures counts as this, so that nothing jumps after a pause. */
const LONGEST_STEP = 0.05;
const SMALL_SCREEN_PX = 700;
const MIRROR_AFTER_MS = 100;

export function makeStage(options: StageOptions): Stage {
  const { box, calm: isCalm, light: isLight, sky, seaLevel, view, drags = false, fov = 32, shadowReach = 12, centre = new Vector3(), rainUntil, birdRoom, messageRoom = 0, onLost } = options;
  const isSmallScreen = Math.min(window.screen.width, window.screen.height) < SMALL_SCREEN_PX;
  const mirrorSize = isSmallScreen ? 512 : 1024;
  const viewAngle = (fov * Math.PI) / 180;

  const renderer = new WebGLRenderer({ antialias: true, powerPreference: isLight ? "low-power" : "default" });
  renderer.setPixelRatio(isLight ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  // Asking for shader errors makes the first picture wait for the graphics card.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.display = "block";
  canvas.style.touchAction = drags ? "none" : "pan-y";
  // Until the first picture an empty canvas would be black: what the page has behind it is seen instead.
  canvas.style.opacity = "0";
  if (!isCalm) canvas.style.transition = "opacity 0.3s";
  box.append(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(fov, 1, 0.3, 9000);
  camera.layers.enable(1); // layer 1: seen, but not mirrored in the water
  const world = makeWorld({
    scene, renderer, seaLevel, sky, shadowReach, rainUntil, birdRoom,
    birds: isLight ? 0 : 14,
    mirrorSize: isLight ? 0 : mirrorSize,
    shadowSize: isLight ? 1024 : 2048,
    raindrops: isLight ? 500 : 1500,
  });
  const pixels = { value: 1000 };
  const spray = new Spray(isLight ? 120 : 420, pixels);
  const confetti = new Confetti(isCalm || isLight);
  const sound = new GameSound();
  scene.add(spray.points, confetti.mesh);

  const lanterns: ReturnType<typeof makeLantern>[] = [];
  const palms: Group[] = [];
  const children: Child[] = [];
  const movers: ((passed: number, seconds: number) => void)[] = [];
  /** Those who wait, and the timers that will call them. */
  const waiting = new Map<ReturnType<typeof setTimeout>, () => void>();
  let looks = SKIES[sky];
  let seconds = 0;
  let cheerUntil = 0;
  let isDisposed = false;

  // ---- the camera

  const now = { from: new Vector3(), to: new Vector3() };
  const wanted = { from: new Vector3(), to: new Vector3() };
  /** False until the box has a size: before that there is nothing to look from. */
  let isPlaced = false;

  function jumpToView() {
    now.from.copy(wanted.from);
    now.to.copy(wanted.to);
  }
  function fitView() {
    const topShare = messageRoom / Math.max(400, box.clientHeight);
    Object.assign(wanted, fitCamera(camera, view(tallness(camera.aspect)), topShare));
    if (isCalm) jumpToView();
  }
  const size = { width: 0, height: 0 };
  function resize() {
    const { clientWidth: width, clientHeight: height } = box;
    const isSame = width === size.width && height === size.height;
    if (!width || !height || isSame) return;
    Object.assign(size, { width, height });
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    pixels.value = (height * renderer.getPixelRatio()) / 2 / Math.tan(viewAngle / 2);
    fitView();
    jumpToView();
    world.lookFrom(wanted.to.clone().sub(wanted.from), camera.aspect, viewAngle, centre);
    isPlaced = true;
  }
  function moveCamera(passed: number) {
    const follow = 1 - Math.exp(-passed * 3.2);
    now.from.lerp(wanted.from, follow);
    now.to.lerp(wanted.to, follow);
    camera.position.copy(now.from);
    if (!isCalm) {
      camera.position.x += Math.sin(seconds * 0.23) * 0.1;
      camera.position.y += Math.sin(seconds * 0.31) * 0.05;
    }
    camera.lookAt(now.to);
  }

  // ---- the running picture

  let drawnAt = 0;
  let isFirstPicture = true;
  function draw(clock: number) {
    if (!isPlaced) return;
    const passed = MathUtils.clamp((clock - drawnAt) / 1000, 0, LONGEST_STEP);
    drawnAt = clock;
    seconds += passed;
    if (!isCalm) {
      world.move(passed);
      bendPalms(palms, world.time.value);
      for (const child of children) moveChild(child, seconds, { isCheering: seconds < cheerUntil, watch: stage.watch });
    }
    for (const move of movers) move(passed, seconds);
    spray.move(passed);
    confetti.move(passed);
    sound.follow({ gust: gustAt(centre.x, centre.z, world.time.value), seconds: world.time.value, isRaining: looks.rain > 0 });
    moveCamera(passed);
    renderer.render(scene, camera);
    if (isFirstPicture) {
      canvas.style.opacity = "1";
      performance.mark("skill3d-first-picture");
      box.dispatchEvent(new Event(FIRST_PICTURE));
      isFirstPicture = false;
    }
  }

  /**
   * The first time on a device, the graphics card needs seconds to prepare how everything is painted. Asked for all at once
   * it does so in parallel and without stopping the page; drawing straight away would do it one by one.
   */
  function preparePaint(target: WebGLRenderTarget | null) {
    renderer.setRenderTarget(target);
    const ready = renderer.compileAsync(scene, camera);
    renderer.setRenderTarget(null);
    return ready;
  }
  async function open() {
    await preparePaint(null);
    if (isDisposed) return;
    isStarted = true;
    drawnAt = performance.now();
    runWhileSeen();
    if (!world.mirror) return;
    // Everything in the mirror is painted another way, so that waits until the first picture stands.
    await stage.wait(MIRROR_AFTER_MS);
    if (isDisposed) return;
    await preparePaint(world.mirror);
    if (!isDisposed) world.startMirror();
  }

  let isStarted = false;
  let isLost = false;
  function runWhileSeen() {
    const canRun = isStarted && !isLost && !document.hidden;
    sound.pause(document.hidden);
    renderer.setAnimationLoop(canRun ? draw : null);
  }
  function lost() {
    isLost = true;
    renderer.setAnimationLoop(null);
    onLost?.();
  }
  const sizeWatcher = new ResizeObserver(resize);
  document.addEventListener("visibilitychange", runWhileSeen);
  canvas.addEventListener("webglcontextlost", lost);

  // ---- fingers

  const ray = new Raycaster();
  function aim({ clientX, clientY }: Pointer): Raycaster {
    const { left, top, width, height } = box.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((clientX - left) / width) * 2 - 1, 1 - ((clientY - top) / height) * 2), camera);
    return ray;
  }

  const stage: Stage = {
    scene, camera, renderer, world, sound, spray, box, isCalm, isLight, isSmallScreen, time: world.time, pixels, watch: null, fitView,
    setSky(name) {
      looks = world.setSky(name);
      for (const lantern of lanterns) lantern.light(looks);
      return looks;
    },
    addLantern(place) {
      const made = makeLantern(place);
      made.light(looks);
      lanterns.push(made);
      scene.add(made.lantern);
      return made.lantern;
    },
    addPalm(palm) {
      palms.push(palm);
      scene.add(palm);
    },
    async addChildren(places) {
      if (isLight) return;
      await stage.wait(60);
      await prepareChildren(places.map((place) => place.look), () => !isDisposed);
      if (isDisposed) return;
      const arriving = places.map(({ look, ...place }) => makeChild(look, place));
      const figures = new Group().add(...arriving.map((child) => child.figure));
      // Prepared aside first, so that the picture does not stop for a moment when they appear.
      await renderer.compileAsync(figures, camera, scene);
      if (isDisposed) return freeTree(figures);
      children.push(...arriving);
      scene.add(figures);
    },
    cheer(at, { up = 9, wide = 4, size = 0.2 } = {}) {
      cheerUntil = seconds + CHEER_SECONDS;
      confetti.throw(at, { up, wide, size });
      sound.win();
    },
    calmDown() {
      cheerUntil = 0;
      confetti.sweep();
    },
    splash(x, z, strength = 1) {
      world.addRing(x, z);
      const drops = isCalm || isLight ? 8 : Math.round(46 * strength);
      spray.burst(new Vector3(x, seaLevel + 0.1, z), drops, { colour: 0xdcebee, up: 7.5 * strength, wide: 2.6 * strength, size: 0.34, seconds: 1.3, thick: 0.85 });
    },
    onMove(move) {
      movers.push(move);
    },
    wait(milliseconds) {
      if (isDisposed) return Promise.resolve();
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          waiting.delete(timer);
          resolve();
        }, milliseconds);
        waiting.set(timer, resolve);
      });
    },
    touched(pointer, things) {
      // Before the first picture the camera has no place yet: a finger would touch things that nobody sees.
      if (isFirstPicture) return null;
      const hit = aim(pointer).intersectObjects(things, true)[0];
      let part: Object3D | null = hit?.object ?? null;
      while (part && !things.includes(part)) part = part.parent;
      return part && { thing: part, point: hit.point };
    },
    pointOn: (pointer, plane) => aim(pointer).ray.intersectPlane(plane, new Vector3()),
    start() {
      resize();
      sizeWatcher.observe(box);
      void open();
    },
    dispose() {
      if (isDisposed) return;
      isDisposed = true;
      renderer.setAnimationLoop(null);
      sizeWatcher.disconnect();
      document.removeEventListener("visibilitychange", runWhileSeen);
      canvas.removeEventListener("webglcontextlost", lost);
      for (const [timer, resolve] of waiting) {
        clearTimeout(timer);
        resolve();
      }
      waiting.clear();
      sound.dispose();
      world.dispose();
      freeTree(scene);
      renderer.dispose();
      // Browsers keep only a few of these alive: this one is given back now, not whenever memory is cleaned.
      if (!isLost) renderer.forceContextLoss();
      canvas.remove();
    },
  };
  return stage;
}
