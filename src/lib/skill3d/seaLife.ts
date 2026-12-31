import {
  BufferGeometry, Color, type ColorRepresentation, ExtrudeGeometry, Float32BufferAttribute, Group, InstancedMesh, MathUtils, Mesh, MeshStandardMaterial, Object3D, Shape, SphereGeometry, SplineCurve,
  Vector2,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { DAYLIGHT, noise, randomAt, type Uniform } from "./common";
import type { IslandShape } from "./island";

/* Animals in the sea: a pod of dolphins that leaps, schools of fish in the shallows and a turtle. */

// ---------------------------------------------------------------- shapes

/** One cut through a body: share of the length, half height, half width, and how far its middle is raised. */
type Cut = [share: number, high: number, wide: number, raised?: number];
/** Paints one point: {@code up} is -1 at the belly and 1 at the back. */
type PaintAt = (colour: Color, share: number, up: number) => void;

function finished(places: number[], colours: number[], faces: number[]): BufferGeometry {
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(places, 3));
  shape.setAttribute("color", new Float32BufferAttribute(colours, 3));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  return shape.toNonIndexed();
}

/** A round body along x. */
function bodyOf(cuts: Cut[], long: number, paintAt: PaintAt, rings = 48, around = 20): BufferGeometry {
  const cutAt = (share: number) => {
    let i = 0;
    while (i < cuts.length - 2 && cuts[i + 1][0] < share) i++;
    const [from, to] = [cuts[i], cuts[i + 1]];
    const between = MathUtils.smoothstep((share - from[0]) / (to[0] - from[0]), 0, 1);
    return [1, 2, 3].map((part) => MathUtils.lerp(from[part] ?? 0, to[part] ?? 0, between));
  };
  const places: number[] = [];
  const colours: number[] = [];
  const faces: number[] = [];
  const colour = new Color();
  for (let ring = 0; ring <= rings; ring++) {
    const share = ring / rings;
    const [high, wide, raised] = cutAt(share);
    for (let i = 0; i < around; i++) {
      const turn = (i / around) * Math.PI * 2;
      places.push((share - 0.5) * long, raised + Math.sin(turn) * high, Math.cos(turn) * wide);
      paintAt(colour, share, Math.sin(turn));
      colours.push(colour.r, colour.g, colour.b);
    }
  }
  for (let ring = 0; ring < rings; ring++) {
    for (let i = 0; i < around; i++) {
      const a = ring * around + i;
      const b = ring * around + ((i + 1) % around);
      faces.push(a, b + around, b, a, a + around, b + around);
    }
  }
  return finished(places, colours, faces);
}

function paintWhole(shape: BufferGeometry, colour: ColorRepresentation): BufferGeometry {
  const { r, g, b } = new Color(colour);
  const { count } = shape.attributes.position;
  shape.setAttribute("color", new Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3));
  return shape;
}

/** A thin fin from its outline, thickest in the middle. */
function finOf(outline: [number, number][], thick: number, colour: ColorRepresentation): BufferGeometry {
  const edge = new SplineCurve(outline.map(([x, y]) => new Vector2(x, y))).getPoints(26);
  const fin = new ExtrudeGeometry(new Shape(edge), { depth: thick * 0.3, bevelEnabled: true, bevelThickness: thick * 0.35, bevelSize: thick * 0.5, bevelSegments: 2, steps: 1 });
  fin.translate(0, 0, -thick * 0.15);
  fin.deleteAttribute("uv");
  return paintWhole(fin, colour);
}

// ---------------------------------------------------------------- dolphins

const BACK = 0x2f3b47;
const DOLPHIN_LONG = 2.7;
const DOLPHIN_CUTS: Cut[] = [
  [0, 0.035, 0.02], [0.1, 0.07, 0.045], [0.28, 0.17, 0.13], [0.48, 0.27, 0.25], [0.64, 0.3, 0.28], [0.77, 0.25, 0.23, 0.01], [0.86, 0.165, 0.15, 0.02], [0.89, 0.085, 0.085, -0.035],
  [0.95, 0.05, 0.06, -0.05], [1, 0.008, 0.012, -0.05],
];

function dolphinShape(): BufferGeometry {
  const belly = new Color(0xaeb9c0);
  const back = new Color(BACK);
  const body = bodyOf(DOLPHIN_CUTS, DOLPHIN_LONG, (colour, share, up) => {
    const pale = MathUtils.smoothstep(-up + noise(share * 6, up * 2) * 0.35 - 0.1, -0.15, 0.75);
    colour.copy(back).lerp(belly, pale * 0.9);
    if (share < 0.2) colour.lerp(back, 1 - share * 5);
  });
  const dorsal = finOf([[0.22, 0], [0.02, 0.3], [-0.16, 0.42], [-0.1, 0.2], [-0.13, 0], [0.22, 0]], 0.05, BACK).translate(-0.02, 0.25, 0);
  const pairs = [1, -1].flatMap((side) => {
    const flipper = finOf([[0.12, 0], [0.02, 0.26], [-0.16, 0.44], [-0.13, 0.18], [-0.1, 0], [0.12, 0]], 0.05, BACK).rotateX(side * 2.15).translate(0.42, -0.14, side * 0.2);
    const fluke = finOf([[0.16, 0], [0.02, 0.26], [-0.2, 0.46], [-0.12, 0.16], [-0.07, 0], [0.16, 0]], 0.045, BACK).rotateX((side * Math.PI) / 2).translate(-DOLPHIN_LONG / 2 + 0.03, 0, 0);
    const eye = new SphereGeometry(0.018, 8, 6).translate(0.88, 0.02, side * 0.185).toNonIndexed();
    eye.deleteAttribute("uv");
    return [flipper, fluke, paintWhole(eye, 0x000000)];
  });
  return mergeGeometries([body, dorsal, ...pairs]);
}

/** Bends a body along x by {@code bend}, like a back that arches. */
function bendable(material: MeshStandardMaterial, bend: Uniform<number>): MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBend = bend;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uBend;")
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        float bent = uBend * position.x;
        objectNormal.xy = mat2(cos(bent), sin(bent), -sin(bent), cos(bent)) * objectNormal.xy;`)
      .replace("#include <begin_vertex>", `
        float way = abs(uBend) < .001 ? .001 : uBend, arc = way * position.x;
        vec3 transformed = vec3(sin(arc) / way - sin(arc) * position.y, (1.0 - cos(arc)) / way + cos(arc) * position.y, position.z);`);
  };
  return material;
}

const LEAP_SECONDS = 1.75;
const LEAP_LONG = 10.5;
const LEAP_HIGH = 6;
/** Metres under the surface where a leap begins and ends. */
const UNDER = 2.3;
const LEAPS = 2;

interface Dolphin {
  body: Mesh;
  bend: Uniform<number>;
  /** Seconds behind the first one. */
  late: number;
  aside: number;
  wasOut: boolean;
}

/** Called where a dolphin leaves or enters the water. */
export type OnSplash = (x: number, z: number, strength: number) => void;

class Dolphins {
  readonly group = new Group();
  /** Where they may leap. */
  readonly area = { left: 6, right: 30, back: -17, front: -9 };
  private readonly pod: Dolphin[];
  private secondsUntilNextRun = 1.6;
  private secondsOfRun = 0;
  private way = 1;
  private from = 0;
  private z = 0;

  constructor(count: number, private readonly seaLevel: number, private readonly onSplash: OnSplash) {
    const shape = dolphinShape();
    this.pod = Array.from({ length: count }, (_, i) => {
      const bend = { value: 0 };
      const body = new Mesh(shape, bendable(new MeshStandardMaterial({ vertexColors: true, roughness: 0.24, envMapIntensity: 0.8 }), bend));
      body.scale.setScalar(2.05 - i * 0.22);
      body.castShadow = true;
      body.visible = false;
      body.frustumCulled = false;
      this.group.add(body);
      return { body, bend, late: i * 0.42, aside: i * 2.4 - 2, wasOut: false };
    });
  }

  move(seconds: number): void {
    if (this.secondsUntilNextRun > 0) {
      this.secondsUntilNextRun -= seconds;
      if (this.secondsUntilNextRun <= 0) this.startRun();
      return;
    }
    this.secondsOfRun += seconds;
    const stillLeaping = this.pod.map((dolphin) => this.moveOne(dolphin));
    if (!stillLeaping.includes(true)) this.secondsUntilNextRun = 5 + Math.random() * 5;
  }

  private startRun(): void {
    const { left, right, back, front } = this.area;
    this.way = Math.random() < 0.5 ? 1 : -1;
    this.z = back + Math.random() * (front - back);
    this.secondsOfRun = 0;
    this.from = this.way > 0 ? left + Math.random() * 2 : right - Math.random() * 2;
  }

  /** Returns whether this one still has a leap to make. */
  private moveOne(dolphin: Dolphin): boolean {
    const gone = this.secondsOfRun - dolphin.late;
    const leap = Math.floor(gone / LEAP_SECONDS);
    const share = gone / LEAP_SECONDS - leap;
    const { body } = dolphin;
    body.visible = gone >= 0 && leap < LEAPS;
    if (!body.visible) {
      dolphin.wasOut = false;
      return leap < LEAPS;
    }
    const x = this.from + this.way * (leap + share) * LEAP_LONG;
    const z = this.z + dolphin.aside;
    const high = 4 * LEAP_HIGH * share * (1 - share) - UNDER;
    const climbs = (4 * LEAP_HIGH * (1 - 2 * share)) / LEAP_LONG;
    body.position.set(x, this.seaLevel + high, z);
    body.rotation.set(0, this.way > 0 ? 0 : Math.PI, Math.atan(climbs));
    dolphin.bend.value = -0.42 * Math.sin(share * Math.PI) + Math.sin(share * 12) * 0.05;

    const isOut = high > 0;
    if (isOut !== dolphin.wasOut) this.onSplash(x, z, isOut ? 0.55 : 1);
    dolphin.wasOut = isOut;
    return true;
  }
}

// ---------------------------------------------------------------- under the surface

/**
 * Paints an animal that swims below the surface: tinted by the water, and drawn over the sea sheet that would otherwise
 * hide it. {@code wag} is how far its tail swings.
 */
function underWater({ time, surface, wag }: { time: Uniform<number>; surface: number; wag: number }): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, envMapIntensity: 0.6, transparent: true, depthWrite: false });
  material.customProgramCacheKey = () => `under-${wag}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.uniforms.uDaylight = DAYLIGHT;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nvarying float vDeep;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        float beat = uTime * 8.0;
        #ifdef USE_INSTANCING
          beat += instanceMatrix[3].x * 3.0 + instanceMatrix[3].z;
        #endif
        transformed.z += sin(beat + position.x * 4.0) * ${wag.toFixed(3)} * (.55 - position.x);`)
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec4 swims = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          swims = instanceMatrix * swims;
        #endif
        swims = modelMatrix * swims;
        vDeep = ${surface.toFixed(2)} - swims.y;
        // Only its depth is lifted to just above the surface, not its place in the picture.
        vec3 look = swims.xyz - cameraPosition;
        vec4 lifted = projectionMatrix * viewMatrix * vec4(cameraPosition + look * min(1.0, (${(surface + 0.3).toFixed(2)} - cameraPosition.y) / look.y), 1.0);
        gl_Position.z = lifted.z / lifted.w * gl_Position.w;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uDaylight;\nvarying float vDeep;")
      .replace("#include <opaque_fragment>", `
        float murk = 1.0 - exp(-max(vDeep, 0.0) * .8);
        outgoingLight = mix(outgoingLight, vec3(.012, .19, .23) * uDaylight, murk);
        diffuseColor.a *= 1.0 - murk * .75;
        #include <opaque_fragment>`);
  };
  return material;
}

function fishShape(): BufferGeometry {
  const back = new Color(0x3f7f9c);
  const stripe = new Color(0xe0bb55);
  const cuts: Cut[] = [[0, 0.035, 0.012], [0.12, 0.05, 0.02], [0.4, 0.17, 0.075], [0.66, 0.19, 0.09], [0.88, 0.11, 0.06], [1, 0.012, 0.01]];
  const body = bodyOf(cuts, 1, (colour, share, up) => {
    colour.set(0x9db4b3).lerp(back, MathUtils.smoothstep(up, -0.2, 0.5));
    if (Math.abs(share - 0.52) < 0.045) colour.lerp(stripe, 0.4);
  }, 22, 12);
  const tail = finOf([[0.1, 0], [-0.18, 0.24], [-0.1, 0], [-0.18, -0.24], [0.1, 0]], 0.02, 0x7fa3a8).translate(-0.5, 0, 0);
  const top = finOf([[0.22, 0], [0.02, 0.13], [-0.22, 0.02], [0.22, 0]], 0.02, 0x4f8299).translate(0.02, 0.15, 0);
  return mergeGeometries([body, tail, top]);
}

function turtleShape(): BufferGeometry {
  const shell = new SphereGeometry(0.62, 30, 18).scale(1.12, 0.42, 0.92);
  const corners = shell.attributes.position;
  const colours: number[] = [];
  const colour = new Color();
  const plateEdge = (turn: number) => Math.min(1, Math.abs(Math.sin(turn)) * 2.2);
  for (let i = 0; i < corners.count; i++) {
    const x = corners.getX(i);
    const isBack = corners.getY(i) > -0.03;
    const plate = plateEdge(x * 7.5) * plateEdge(corners.getZ(i) * 7 + Math.floor(x * 2.4) * 1.3);
    colour.set(isBack ? 0x5a4423 : 0xcdbb83).multiplyScalar(isBack ? 0.55 + plate * 0.8 : 1);
    colours.push(colour.r, colour.g, colour.b);
  }
  shell.setAttribute("color", new Float32BufferAttribute(colours, 3));
  shell.deleteAttribute("uv");
  const head = bodyOf([[0, 0.1, 0.1], [0.5, 0.14, 0.14], [0.85, 0.1, 0.1], [1, 0.01, 0.01]], 0.55, (paint, _share, up) => paint.set(up > 0 ? 0x6b6234 : 0xbfb27c), 12, 10);
  return mergeGeometries([shell.toNonIndexed(), head.translate(0.86, 0.02, 0)]);
}

interface Flipper {
  joint: Group;
  /** 1 or -1. */
  side: number;
  isFront: boolean;
}

function makeTurtle(paint: MeshStandardMaterial): { turtle: Group; flippers: Flipper[] } {
  const turtle = new Group();
  turtle.add(new Mesh(turtleShape(), paint));
  const limbs = [
    { shape: finOf([[0.2, 0], [0.12, 0.42], [-0.18, 0.92], [-0.14, 0.42], [-0.12, 0], [0.2, 0]], 0.05, 0x5f5730), x: 0.48, reach: 0.42, isFront: true },
    { shape: finOf([[0.12, 0], [0.02, 0.3], [-0.16, 0.44], [-0.12, 0], [0.12, 0]], 0.05, 0x5f5730), x: -0.55, reach: 0.36, isFront: false },
  ];
  const flippers = [1, -1].flatMap((side) => limbs.map(({ shape, x, reach, isFront }) => {
    const joint = new Group();
    joint.position.set(x, -0.03, side * reach);
    joint.add(new Mesh(shape.clone().rotateX((side * Math.PI) / 2), paint));
    turtle.add(joint);
    return { joint, side, isFront };
  }));
  turtle.scale.setScalar(1.5);
  return { turtle, flippers };
}

export interface SeaLife {
  group: Group;
  /** Places the animals around the islands of a level that is {@code levelLong} metres from left to right. */
  settle(islands: IslandShape[], levelLong: number): void;
  move(seconds: number): void;
}

/** A weak phone gets none of it: ask {@code stage.isLight} before calling. */
export function makeSeaLife({ seaLevel, time, onSplash, fishCount }: { seaLevel: number; time: Uniform<number>; onSplash: OnSplash; fishCount: number }): SeaLife {
  const dolphins = new Dolphins(3, seaLevel, onSplash);
  const fish = new InstancedMesh(fishShape(), underWater({ time, surface: seaLevel, wag: 0.1 }), fishCount);
  const { turtle, flippers } = makeTurtle(underWater({ time, surface: seaLevel, wag: 0 }));
  const group = new Group();
  group.add(dolphins.group, fish, turtle);
  for (const animal of [fish, turtle]) {
    animal.traverse((part) => {
      part.layers.set(1);
      part.frustumCulled = false;
      part.renderOrder = 1;
    });
  }

  const put = new Object3D();
  let islands: IslandShape[] = [];
  let middle = 18;
  let seconds = 0;

  /** Four schools go round the islands where the water is shallow. */
  function swimFish() {
    if (islands.length === 0) return;
    for (let i = 0; i < fishCount; i++) {
      const school = i % 4;
      const home = islands[school % islands.length];
      const way = school < 2 ? 1 : -1;
      const turn = way * seconds * (0.085 + school * 0.012) + school * 1.75 + randomAt(i, 70) * 0.85;
      const share = 1.42 + randomAt(i, 71) * 0.42 + Math.sin(seconds * 0.8 + i) * 0.03;
      const placeAt = (angle: number) => {
        const far = home.reachAt(angle, share);
        return [home.x + Math.cos(angle) * far, Math.sin(angle) * far];
      };
      const [x, z] = placeAt(turn);
      const [nextX, nextZ] = placeAt(turn + way * 0.03);
      put.position.set(x, seaLevel - 0.38 - randomAt(i, 72) * 0.35, z);
      put.rotation.set(0, Math.atan2(-(nextZ - z), nextX - x), 0);
      put.scale.setScalar(0.8 + randomAt(i, 73) * 0.5);
      put.updateMatrix();
      fish.setMatrixAt(i, put.matrix);
    }
    fish.instanceMatrix.needsUpdate = true;
  }

  function swimTurtle() {
    const turn = seconds * 0.13 + 2.2;
    const wideX = middle * 0.3;
    const wideZ = 1.8;
    turtle.position.set(middle - 2 + Math.cos(turn) * wideX, seaLevel - 0.42 + Math.sin(seconds * 0.5) * 0.12, 14 + Math.sin(turn) * wideZ);
    turtle.rotation.set(0, Math.atan2(-Math.cos(turn) * wideZ, -Math.sin(turn) * wideX), Math.sin(seconds * 1.5) * 0.05);
    for (const { joint, side, isFront } of flippers) {
      joint.rotation.x = side * (0.14 + Math.sin(seconds * 1.9 + (isFront ? 0 : 1.2)) * (isFront ? 0.26 : 0.14));
      joint.rotation.y = side * (isFront ? 0.15 + Math.cos(seconds * 1.9) * 0.25 : -0.35);
    }
  }

  return {
    group,
    settle(newIslands, levelLong) {
      islands = newIslands;
      middle = levelLong / 2;
      dolphins.area.left = levelLong * 0.24;
      dolphins.area.right = levelLong * 0.8;
      swimFish();
      swimTurtle();
    },
    move(passed) {
      seconds += passed;
      swimFish();
      swimTurtle();
      dolphins.move(passed);
    },
  };
}
