import {
  ACESFilmicToneMapping, AdditiveBlending, BufferGeometry, CanvasTexture, Color, ConeGeometry, DirectionalLight, DoubleSide, Float32BufferAttribute, FogExp2, Group, LineSegments, MathUtils, Mesh,
  MeshStandardMaterial, PlaneGeometry, PMREMGenerator, RepeatWrapping, Scene, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, Vector3, type WebGLRenderer, type WebGLRenderTarget,
} from "three";
import { Sky as SkyDome } from "three/addons/objects/Sky.js";
import { bumpFrom, DAYLIGHT, noise, type Uniform } from "./common";
import { makeSea, type Sea } from "./sea";
import type { Sky } from "./types";

/* The outdoor world behind the 3D games: sky with clouds and a glowing sun, sea, mountains and birds. Nothing here knows any game's rules. */

/** The colour and strength of a light. */
type Light = [colour: number, strength: number];

/** How one sky looks. */
export interface SkyLook {
  /** How high the sun or moon stands, in radians. */
  height: number;
  /** How much the bright sky is taken down. */
  dim: number;
  /** How overcast it is, 0 to 1. */
  grey: number;
  night: number;
  /** The colour of the soft light round the sun or moon, or 0 for none. */
  glow: number;
  sun: Light;
  front: Light;
  /** Strength of the light that comes from the sky itself. */
  air: number;
  /** Its colour and how thick it is. */
  fog: Light;
  /** Lights the water, spray and blown sand: red, green and blue. */
  day: [number, number, number];
  gleam: number;
  /** How much of the sky the clouds cover and how thick they are. */
  clouds: [cover: number, density: number];
  /** Strength of the lanterns. */
  lamps: number;
  birds: boolean;
  rain: number;
  /** The sky near the horizon and high up, as a sea without a mirror shows it. */
  seen: [low: number, high: number];
}

export const SKIES: Record<Sky, SkyLook> = {
  sunset: {
    height: 0.125, dim: 0.19, grey: 0, night: 0, glow: 0xffffff, sun: [0xffdfb0, 4.4], front: [0xe6f0ff, 2.6], air: 2.4, fog: [0xcdb5aa, 0.00105], day: [1, 1, 1], gleam: 0xffd9a0,
    clouds: [0.4, 0.42], lamps: 0, birds: true, rain: 0, seen: [0xb79f92, 0x5f7488],
  },
  day: {
    height: 0.62, dim: 0.13, grey: 0, night: 0, glow: 0x000000, sun: [0xfff0d6, 4.1], front: [0xdcebff, 1.5], air: 1.35, fog: [0xb9d2e0, 0.0009], day: [1.12, 1.16, 1.14], gleam: 0x9c927c,
    clouds: [0.46, 0.5], lamps: 0, birds: true, rain: 0, seen: [0xa9c2d0, 0x5588b4],
  },
  night: {
    height: 0.135, dim: 0.02, grey: 0, night: 1, glow: 0xb9cdf5, sun: [0x9fb9f2, 1.7], front: [0x6f88c4, 0.75], air: 1.0, fog: [0x16243c, 0.0011], day: [0.2, 0.26, 0.38], gleam: 0xb9cdf5,
    clouds: [0.3, 0.3], lamps: 46, birds: false, rain: 0, seen: [0x4d5f7f, 0x1a2540],
  },
  rain: {
    height: 0.5, dim: 0.1, grey: 0.88, night: 0, glow: 0x000000, sun: [0xcfd9e2, 1.5], front: [0xc4d2de, 1.5], air: 1.9, fog: [0x8c9aa4, 0.0032], day: [0.62, 0.68, 0.72], gleam: 0x000000,
    clouds: [0.95, 0.9], lamps: 12, birds: false, rain: 1, seen: [0x98a4ac, 0x74828c],
  },
};

// ---------------------------------------------------------------- mountains

function layeredNoise(x: number, z: number, layers: number): number {
  let sum = 0;
  let size = 0.5;
  for (let i = 0; i < layers; i++) {
    sum += noise(x, z) * size;
    x = x * 2.03 + 17;
    z = z * 2.03 + 9;
    size /= 2;
  }
  return sum;
}

const HILL_NOISE = /* glsl */`
  varying vec3 vHill, vSlope;
  uniform float uHigh;
  float hillRelief;
  float hillHash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float hillNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hillHash(i), hillHash(i + vec2(1, 0)), f.x), mix(hillHash(i + vec2(0, 1)), hillHash(i + vec2(1, 1)), f.x), f.y);
  }
  float hillLayers(vec2 p) {
    return hillNoise(p) * .5 + hillNoise(p * 2.1 + 7.0) * .27 + hillNoise(p * 4.3 + 3.0) * .15 + hillNoise(p * 8.9) * .08;
  }`;

/** Forest, bare rock, screes and snow, all finer than the corners of the shape. */
const HILL_COLOUR = /* glsl */`
  float share = vHill.y / uHigh, flatness = normalize(vSlope).y;
  vec2 side = vec2(vHill.x + vHill.z * .6, vHill.y);
  float broad = hillLayers(vHill.xz * .035), trees = hillLayers(vec2(side.x * .75, side.y * 1.1 + vHill.z * .35));
  float strata = hillLayers(vec2(side.x * .06, side.y * .55 + broad * 5.0)), cracks = hillLayers(side * .32);
  vec3 forest = mix(vec3(.016, .040, .014), vec3(.085, .125, .032), trees * trees * 1.5) * (.7 + broad * .7);
  vec3 stone = mix(vec3(.10, .092, .085), vec3(.34, .31, .28), strata) * (.45 + cracks * 1.05);
  vec3 snow = vec3(.80, .83, .87) * (.86 + trees * .16);
  float isStone = smoothstep(.40, .56, share + (broad - .5) * .55 + (cracks - .5) * .22 + (.72 - flatness) * .75);
  float isSnow = smoothstep(.66, .76, share + (cracks - .5) * .22) * smoothstep(.48, .66, flatness + (strata - .5) * .3);
  float isShore = 1.0 - smoothstep(.008, .022, share + (cracks - .5) * .018);
  diffuseColor.rgb = mix(mix(forest, stone, isStone), snow, isSnow);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .34, .23), isShore * .8);
  hillRelief = mix(trees * 1.5, (strata * .7 + cracks) * 1.5, isStone) * (1.0 - isSnow * .7);`;

/** One mountain island: ridges from noise, coloured by height and steepness. */
function makeMountains(seed: number, width: number, height: number): Mesh {
  const steps = 130;
  const shape = new PlaneGeometry(width, width * 0.55, steps, Math.round(steps * 0.6)).rotateX(-Math.PI / 2);
  const corners = shape.attributes.position;
  for (let i = 0; i < corners.count; i++) {
    const x = corners.getX(i);
    const z = corners.getZ(i);
    const edge = 1 - Math.min(1, Math.hypot(x / (width * 0.5), z / (width * 0.275)));
    const ridge = 1 - Math.abs(layeredNoise((x / width) * 5 + seed, (z / width) * 5 + seed, 5) * 2 - 1);
    const rough = layeredNoise((x / width) * 22 + seed, (z / width) * 22, 3);
    corners.setY(i, Math.pow(edge, 0.85) * (Math.pow(ridge, 2.2) * 0.85 + rough * 0.22) * height - height * 0.06);
  }
  shape.computeVertexNormals();

  const material = new MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.45 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHigh = { value: height };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vHill, vSlope;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvHill = position;\nvSlope = normal;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${HILL_NOISE}`)
      .replace("#include <color_fragment>", HILL_COLOUR)
      .replace("#include <normal_fragment_maps>", bumpFrom("hillRelief"));
  };
  return new Mesh(shape, material);
}

// ---------------------------------------------------------------- gulls

/** One half of a wing, from the shoulder outwards along x. The outer half bends at the wrist. */
function wingHalf(reach: number, inner: number, outer: number, sweep: number): BufferGeometry {
  const shape = new BufferGeometry();
  const corners = [0, 0, -inner / 2, 0, 0, inner / 2, reach, 0, sweep + outer / 2, 0, 0, -inner / 2, reach, 0, sweep + outer / 2, reach, 0, sweep - outer / 2];
  shape.setAttribute("position", new Float32BufferAttribute(corners, 3));
  shape.computeVertexNormals();
  return shape;
}

/** The shapes and paints that all gulls of one flock share. */
function gullParts() {
  return {
    feather: new MeshStandardMaterial({ color: 0xf6f6f3, roughness: 0.9, side: DoubleSide }),
    wingTip: new MeshStandardMaterial({ color: 0x5e676e, roughness: 0.9, side: DoubleSide }),
    beak: new MeshStandardMaterial({ color: 0xe8a33a, roughness: 0.7 }),
    arm: wingHalf(0.62, 0.42, 0.34, -0.12),
    hand: wingHalf(0.85, 0.34, 0.05, 0.34),
    body: new SphereGeometry(0.17, 12, 8).scale(1, 0.9, 3),
    head: new SphereGeometry(0.13, 10, 8),
    bill: new ConeGeometry(0.045, 0.2, 6).rotateX(Math.PI / 2),
    tail: new ConeGeometry(0.17, 0.42, 4).rotateX(Math.PI / 2).scale(1, 0.2, 1),
  };
}

interface Wing {
  arm: Group;
  hand: Group;
}

interface Gull {
  figure: Group;
  wings: Wing[];
  speed: Vector3;
  goal: Vector3;
  secondsUntilNewGoal: number;
  /** Metres a second. */
  pace: number;
  /** Where the wings are in their beat, in radians. */
  beat: number;
  /** 1 flaps, 0 glides. */
  flapping: number;
  bank: number;
}

function makeGull(parts: ReturnType<typeof gullParts>): Gull {
  const figure = new Group();
  const add = (shape: BufferGeometry, paint: MeshStandardMaterial, z: number, y = 0) => {
    const mesh = new Mesh(shape, paint);
    mesh.position.set(0, y, z);
    figure.add(mesh);
  };
  add(parts.body, parts.feather, 0);
  add(parts.head, parts.feather, 0.5, 0.06);
  add(parts.bill, parts.beak, 0.69, 0.05);
  add(parts.tail, parts.feather, -0.58);
  const wings = [1, -1].map((side) => {
    const arm = new Group();
    const hand = new Group();
    hand.position.set(0.62, 0, -0.12);
    hand.add(new Mesh(parts.hand, parts.wingTip));
    arm.add(new Mesh(parts.arm, parts.feather), hand);
    const mirror = new Group();
    mirror.scale.x = side;
    mirror.position.set(side * 0.08, 0.06, 0.08);
    mirror.add(arm);
    figure.add(mirror);
    return { arm, hand };
  });
  figure.scale.setScalar(1.15 + Math.random() * 0.75);
  return { figure, wings, speed: new Vector3(1, 0, 0), goal: new Vector3(), secondsUntilNewGoal: 0, pace: 7 + Math.random() * 5, beat: Math.random() * 6, flapping: 1, bank: 0 };
}

/** Where the birds may fly, seen from the camera: {@code width} across, from {@code low} to {@code high}, and up to {@code depth} behind the middle. */
export interface BirdRoom {
  width: number;
  low: number;
  high: number;
  depth: number;
}

/** Gulls. Each one picks its own places to fly to, turns gently, flaps when it climbs and glides when it sinks. */
class Gulls {
  readonly group = new Group();
  private readonly gulls: Gull[];
  private readonly middle = new Vector3();
  private readonly along = new Vector3(1, 0, 0);
  private readonly away = new Vector3(0, 0, -1);
  private room: BirdRoom = { width: 78, low: 11, high: 27, depth: 55 };

  constructor(count: number) {
    const parts = gullParts();
    this.gulls = Array.from({ length: count }, () => makeGull(parts));
    for (const { figure } of this.gulls) this.group.add(figure);
  }

  setRoom(middle: Vector3, awayFromCamera: Vector3, room: BirdRoom): void {
    this.middle.copy(middle);
    this.away.copy(awayFromCamera).setY(0).normalize();
    this.along.crossVectors(this.away, new Vector3(0, 1, 0)).normalize();
    this.room = room;
    for (const gull of this.gulls) {
      this.chooseGoal(gull);
      gull.figure.position.copy(gull.goal);
      this.chooseGoal(gull);
      gull.speed.copy(gull.goal).sub(gull.figure.position).setLength(gull.pace);
      this.pose(gull);
    }
  }

  move(seconds: number): void {
    for (const gull of this.gulls) {
      const { figure, speed } = gull;
      gull.secondsUntilNewGoal -= seconds;
      const wanted = gull.goal.clone().sub(figure.position);
      if (gull.secondsUntilNewGoal <= 0 || wanted.length() < 5) this.chooseGoal(gull);

      const headingBefore = Math.atan2(speed.x, speed.z);
      wanted.setLength(gull.pace);
      wanted.y *= 0.55;
      speed.lerp(wanted, 1 - Math.exp(-seconds * 0.75));
      if (speed.length() < 4) speed.setLength(4);
      figure.position.addScaledVector(speed, seconds);

      const turned = Math.atan2(speed.x, speed.z) - headingBefore;
      const turnedPerSecond = Math.atan2(Math.sin(turned), Math.cos(turned)) / Math.max(seconds, 0.001);
      gull.bank = MathUtils.lerp(gull.bank, -turnedPerSecond * 0.9, 0.06);
      const climbs = speed.y > -0.35 || Math.sin(gull.beat * 0.05) > 0.55;
      gull.flapping = MathUtils.lerp(gull.flapping, climbs ? 1 : 0.07, 0.04);
      gull.beat += seconds * (9 + gull.pace * 0.35);
      this.pose(gull);
    }
  }

  private chooseGoal(gull: Gull): void {
    const { width, low, high, depth } = this.room;
    gull.goal.copy(this.middle).addScaledVector(this.along, (Math.random() - 0.5) * width).addScaledVector(this.away, Math.random() * depth);
    gull.goal.y = low + Math.random() * (high - low);
    gull.secondsUntilNewGoal = 3 + Math.random() * 6;
  }

  private pose({ figure, wings, speed, beat, flapping, bank }: Gull): void {
    figure.lookAt(figure.position.clone().add(speed));
    figure.rotateZ(MathUtils.clamp(bank, -0.7, 0.7));
    const lift = Math.sin(beat) * 0.75 * flapping + 0.12;
    const fold = Math.sin(beat - 0.9) * 0.6 * flapping - 0.14;
    for (const { arm, hand } of wings) {
      arm.rotation.z = lift;
      hand.rotation.z = fold;
    }
  }
}

// ---------------------------------------------------------------- weather and light

const RAIN_FROM = -25;
const RAIN_UNTIL = 65;

/** Falling rain: short streaks in a box that wraps round, so it never ends. {@code count} is for the usual width; a wider box gets more. */
function makeRain(count: number, until: number, time: Uniform<number>): LineSegments {
  const wide = until - RAIN_FROM;
  const streakCount = Math.round((count * wide) / (RAIN_UNTIL - RAIN_FROM));
  const ends: number[] = [];
  const seeds: number[] = [];
  for (let i = 0; i < streakCount; i++) {
    const place = [Math.random() * wide + RAIN_FROM, Math.random(), Math.random() * 60 - 30];
    const seed = Math.random();
    ends.push(...place, ...place);
    seeds.push(seed, 0, seed, 1);
  }
  const streaks = new BufferGeometry();
  streaks.setAttribute("position", new Float32BufferAttribute(ends, 3));
  streaks.setAttribute("aSeed", new Float32BufferAttribute(seeds, 2));
  const rain = new LineSegments(streaks, new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: time },
    vertexShader: /* glsl */`
      uniform float uTime;
      attribute vec2 aSeed;
      varying float vEnd;
      void main() {
        float high = 34.0 * fract(position.y - uTime * (.75 + aSeed.x * .3)) - 3.0 + aSeed.y * 1.1;
        vEnd = aSeed.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(position.x + (31.0 - high) * .16, high, position.z, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying float vEnd;
      void main() { gl_FragColor = vec4(.80, .87, .93, mix(.34, .04, vEnd)); }`,
  }));
  rain.frustumCulled = false;
  rain.layers.set(1);
  return rain;
}

/** A picture made in the page, so nothing has to be downloaded. {@code pixel(x, y)} returns red, green, blue and see-through, 0 to 255. */
function madePicture(size: number, pixel: (x: number, y: number) => [number, number, number, number]): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext("2d")!;
  const image = pen.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) image.data.set(pixel(x, y), (y * size + x) * 4);
  pen.putImageData(image, 0, 0);
  const picture = new CanvasTexture(canvas);
  picture.wrapS = RepeatWrapping;
  picture.wrapT = RepeatWrapping;
  picture.anisotropy = 8;
  picture.colorSpace = SRGBColorSpace;
  return picture;
}

/** Soft light around the sun, over the sky's own bright disc. */
function makeGlow(): Sprite {
  const middle = 255.5;
  const picture = madePicture(512, (x, y) => {
    const away = Math.hypot(x - middle, y - middle) / middle;
    const light = Math.max(0, 1 - away);
    const seen = MathUtils.smoothstep(light, 0.94, 0.952) + Math.pow(light, 10) * 0.5 + Math.pow(light, 3) * 0.1;
    return [255, 226 - away * 40, 176 - away * 70, 255 * Math.min(1, seen)];
  });
  return new Sprite(new SpriteMaterial({ map: picture, blending: AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
}

/**
 * Added to the sky's own shader, which is made for a camera that shuts down in bright light: dim it so that blue, cloud and
 * sun all show beside the islands, and add stars and an overcast sky.
 */
const SKY_ENDING = /* glsl */`
  gl_FragColor.rgb *= uDim;
  float bright = max(max(gl_FragColor.r, gl_FragColor.g), gl_FragColor.b);
  gl_FragColor.rgb /= 1.0 + max(0.0, bright - .75) * .42;
  float upward = max(direction.y, 0.0);
  vec3 dark = mix(vec3(.075, .115, .21), vec3(.010, .020, .055), smoothstep(0.0, .55, upward));
  // A star in one cell of a hundred.
  vec3 cell = floor(direction * 130.0), inCell = fract(direction * 130.0) - .5;
  float lucky = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5);
  float twinkle = .7 + .3 * sin(time * 1.8 + lucky * 900.0);
  dark += vec3(.95, .97, 1.1) * step(.984, lucky) * smoothstep(.34, .0, length(inCell)) * (.35 + fract(lucky * 917.0)) * twinkle * smoothstep(.02, .22, upward);
  vec3 cloudy = mix(vec3(.50, .56, .61), vec3(.27, .32, .37), smoothstep(0.0, .5, upward)) * (.9 + .25 * dot(gl_FragColor.rgb, vec3(.33)));
  gl_FragColor.rgb = mix(mix(gl_FragColor.rgb, cloudy, uGrey), dark, uNight);
  #include <tonemapping_fragment>`;

function makeSkyDome(time: Uniform<number>): SkyDome {
  const dome = new SkyDome();
  const { material } = dome;
  dome.scale.setScalar(4000);
  const settings = {
    rayleigh: 1.3, mieCoefficient: 0.0011, mieDirectionalG: 0.86, cloudCoverage: 0.4, cloudDensity: 0.42, cloudElevation: 0.55, cloudSpeed: 0.00006,
    showSunDisc: 0, // the glow draws the sun
  };
  for (const [name, value] of Object.entries(settings)) material.uniforms[name].value = value;
  Object.assign(material.uniforms, { time, uDim: { value: 0.19 }, uGrey: { value: 0 }, uNight: { value: 0 } });
  material.fragmentShader = material.fragmentShader
    .replace("#include <tonemapping_fragment>", SKY_ENDING)
    .replace("void main() {", "uniform float uDim, uGrey, uNight;\nvoid main() {");
  return dome;
}

// ---------------------------------------------------------------- the world

export interface WorldOptions {
  scene: Scene;
  renderer: WebGLRenderer;
  seaLevel: number;
  sky: Sky;
  birds: number;
  /** Pixels across the mirror picture in the water, 0 for none. */
  mirrorSize: number;
  shadowSize: number;
  /** How far from the middle shadows fall; smaller is sharper. */
  shadowReach: number;
  raindrops: number;
  /** How far to the right it rains, in metres; for a scene longer than most. */
  rainUntil?: number;
  birdRoom?: Partial<BirdRoom>;
}

export interface World {
  /** Seconds since the scene opened, for shaders. It stands still in the calm version. */
  time: Uniform<number>;
  /** Changes the time of day or the weather, and returns how it looks. */
  setSky(sky: Sky): SkyLook;
  /**
   * Puts the sun, the mountains and the birds in front of a camera that looks along {@code direction}. {@code viewAngle} is
   * the camera's, up and down, in radians; {@code middle} is what the sun shines on. Call it when the screen's shape changes.
   */
  lookFrom(direction: Vector3, aspect: number, viewAngle: number, middle: Vector3): void;
  /** Runs the waves, clouds and birds. */
  move(seconds: number): void;
  /** The picture that the water mirrors, or null in the light version. */
  mirror: Sea["mirror"];
  startMirror: Sea["startMirror"];
  setSeabed: Sea["setSeabed"];
  addRing: Sea["addRing"];
  /** Frees what is not part of the scene itself. */
  dispose(): void;
}

const MOUNTAINS = [{ seed: 3, width: 420, height: 92 }, { seed: 11, width: 330, height: 62 }, { seed: 23, width: 500, height: 120 }];

export function makeWorld({ scene, renderer, seaLevel, sky, birds, mirrorSize, shadowSize, shadowReach, raindrops, rainUntil = RAIN_UNTIL, birdRoom = {} }: WorldOptions): World {
  const time = { value: 0 };
  const sunDirection = new Vector3();
  const dome = makeSkyDome(time);
  const glow = makeGlow();
  const sea = makeSea({ seaLevel, sunDirection, time, mirrorSize });
  const gulls = new Gulls(birds);
  const rain = makeRain(raindrops, rainUntil, time);
  const ranges = MOUNTAINS.map(({ seed, width, height }) => makeMountains(seed, width, height));
  const reflections = new PMREMGenerator(renderer);
  let skyLight: WebGLRenderTarget | null = null;

  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.72;
  const fog = new FogExp2(0xcdb5aa, 0.00105);
  scene.fog = fog;

  const sunlight = new DirectionalLight();
  const front = new DirectionalLight();
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(shadowSize, shadowSize);
  sunlight.shadow.bias = -0.0005;
  sunlight.shadow.normalBias = Math.min(0.06, shadowReach * 0.0022);
  Object.assign(sunlight.shadow.camera, { left: -shadowReach, right: shadowReach, top: shadowReach * 0.82, bottom: -shadowReach * 0.82, near: 1, far: 190 });
  scene.add(dome, sea.water, glow, sunlight, sunlight.target, front, front.target, gulls.group, rain, ...ranges);

  let looks = SKIES[sky];
  let lastView: Parameters<World["lookFrom"]> | null = null;

  function setSky(name: Sky): SkyLook {
    looks = SKIES[name];
    const { uniforms } = dome.material;
    uniforms.uDim.value = looks.dim;
    uniforms.uGrey.value = looks.grey;
    uniforms.uNight.value = looks.night;
    [uniforms.cloudCoverage.value, uniforms.cloudDensity.value] = looks.clouds;

    sunlight.color.set(looks.sun[0]);
    sunlight.intensity = looks.sun[1];
    front.color.set(looks.front[0]);
    front.intensity = looks.front[1];
    fog.color.set(looks.fog[0]);
    fog.density = looks.fog[1];
    DAYLIGHT.value.setRGB(...looks.day);

    glow.material.color.set(looks.glow);
    glow.visible = looks.glow !== 0;
    glow.scale.setScalar(looks.night ? 640 : 820);
    sea.setSky({ gleam: new Color(looks.gleam), rain: looks.rain, lowSky: new Color(looks.seen[0]), highSky: new Color(looks.seen[1]) });
    rain.visible = looks.rain > 0;
    gulls.group.visible = looks.birds;
    if (lastView) lookFrom(...lastView);
    return looks;
  }

  /** The light that comes from the sky itself, worked out from a picture of it. */
  function lightFromSky() {
    const skyOnly = new Scene();
    skyOnly.add(dome);
    skyLight?.dispose();
    skyLight = reflections.fromScene(skyOnly, 0, 0.1, 9000);
    scene.environment = skyLight.texture;
    scene.environmentIntensity = looks.air;
    scene.add(dome);
  }

  function lookFrom(direction: Vector3, aspect: number, viewAngle: number, middle: Vector3) {
    lastView = [direction.clone(), aspect, viewAngle, middle];
    const heading = Math.atan2(direction.x, -direction.z);
    const halfAcross = Math.atan(Math.tan(viewAngle / 2) * aspect);
    const placeAt = (angle: number, far: number, y = 0) => new Vector3(Math.sin(angle) * far, y, -Math.cos(angle) * far);

    const sunHeading = heading + halfAcross * 0.42;
    sunDirection.copy(placeAt(sunHeading, Math.cos(looks.height), Math.sin(looks.height)));
    dome.material.uniforms.sunPosition.value.copy(sunDirection);
    glow.position.copy(sunDirection).multiplyScalar(2600);
    sunlight.target.position.copy(middle);
    sunlight.position.copy(middle).add(placeAt(sunHeading + 0.5, 62, 58));
    front.target.position.copy(middle);
    front.position.copy(middle).add(placeAt(heading + 2.7, 50, 34));

    ranges[0].position.copy(placeAt(heading - halfAcross * 0.72, 560, seaLevel));
    ranges[1].position.copy(placeAt(heading + halfAcross * 0.05, 760, seaLevel));
    ranges[2].position.copy(placeAt(heading + halfAcross * 1.15, 820, seaLevel));
    for (const range of ranges) range.rotation.y = -heading;

    lightFromSky();
    gulls.setRoom(middle, direction, { width: 78 * Math.min(1.5, Math.max(0.6, aspect)), low: 11, high: 27, depth: 55, ...birdRoom });
  }

  setSky(sky);
  return {
    time,
    setSky,
    lookFrom,
    move(seconds) {
      time.value += seconds;
      gulls.move(seconds);
    },
    mirror: sea.mirror,
    startMirror: sea.startMirror,
    setSeabed: sea.setSeabed,
    addRing: sea.addRing,
    dispose() {
      skyLight?.dispose();
      reflections.dispose();
    },
  };
}
