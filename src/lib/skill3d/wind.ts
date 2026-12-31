import {
  BufferGeometry, type ColorRepresentation, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Points, ShaderMaterial,
} from "three";
import { DAYLIGHT, randomAt, type Uniform } from "./common";
import type { IslandShape } from "./island";

/* The wind: gusts that travel over the island. Grass, palms, sand, flag and sea all ask the same gust, so they move together. */

/** How hard it blows at a place, 0 to 1. The same sum as GUST below, for things that are moved from here. */
export function gustAt(x: number, z: number, seconds: number): number {
  const travel = seconds * 1.15 - x * 0.11 - z * 0.045;
  const slow = 0.5 + 0.5 * Math.sin(travel + 1.4 * Math.sin(seconds * 0.21));
  const quick = 0.5 + 0.5 * Math.sin(travel * 2.7 + z * 0.2);
  return slow * slow * 0.75 + quick * slow * 0.25;
}

/** The same wind for shaders. */
export const GUST = /* glsl */`
  const vec2 DOWNWIND = vec2(.95, .31);
  float gustAt(vec2 place, float seconds) {
    float travel = seconds * 1.15 - place.x * .11 - place.y * .045;
    float slow = .5 + .5 * sin(travel + 1.4 * sin(seconds * .21));
    float quick = .5 + .5 * sin(travel * 2.7 + place.y * .2);
    return slow * slow * .75 + quick * slow * .25;
  }`;

/** How far a grain of sand is carried, in metres, and in how many stretches it follows the ground. */
const SAND_PATH = 3.6;
const HOPS = 3;
/** Ground that rises more than this on the way would swallow the grain. */
const TOO_STEEP = 2.6;

/** Grains and thin veils of sand that the gusts carry over a beach. {@code pixels} turns metres into dots on the screen. */
export function makeBlowingSand(shape: IslandShape, { count, time, pixels }: { count: number; time: Uniform<number>; pixels: Uniform<number> }): Points {
  const places: number[] = [];
  const heights: number[] = [];
  const seeds: number[] = [];
  for (let i = 0; places.length < count * 3 && i < count * 30; i++) {
    const angle = randomAt(i, shape.seed + 60) * Math.PI * 2;
    const far = shape.reachAt(angle, 0.05 + randomAt(i, shape.seed + 61) * 0.8);
    const x = shape.x + Math.cos(angle) * far;
    const z = Math.sin(angle) * far;
    const ground = Array.from({ length: HOPS + 1 }, (_, hop) => {
      const gone = (hop / HOPS) * SAND_PATH;
      return Math.max(shape.seaLevel + 0.05, shape.heightAt(x + gone * 0.95, z + gone * 0.31));
    });
    if (Math.max(...ground) - Math.min(...ground) > TOO_STEEP) continue;
    places.push(x, 0, z);
    heights.push(...ground);
    seeds.push(randomAt(i, 62), randomAt(i, 63));
  }
  const grains = new BufferGeometry();
  grains.setAttribute("position", new Float32BufferAttribute(places, 3));
  grains.setAttribute("aHeights", new Float32BufferAttribute(heights, 4));
  grains.setAttribute("aSeed", new Float32BufferAttribute(seeds, 2));

  const sand = new Points(grains, new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: time, uPixels: pixels, uDaylight: DAYLIGHT },
    vertexShader: /* glsl */`
      ${GUST}
      uniform float uTime, uPixels;
      attribute vec4 aHeights;
      attribute vec2 aSeed;
      varying float vSeen, vVeil;
      void main() {
        float gust = gustAt(position.xz, uTime);
        float life = fract(uTime * (.42 + aSeed.x * .4) + aSeed.y);
        float knot = life * 3.0;
        vVeil = step(.86, aSeed.x);
        float ground = knot < 1.0 ? mix(aHeights.x, aHeights.y, knot) : knot < 2.0 ? mix(aHeights.y, aHeights.z, knot - 1.0) : mix(aHeights.z, aHeights.w, knot - 2.0);
        float hop = .05 + sin(life * 3.1416) * (.10 + aSeed.y * aSeed.y * .55);
        vec3 place = vec3(position.x + DOWNWIND.x * life * ${SAND_PATH.toFixed(1)}, ground + hop, position.z + DOWNWIND.y * life * ${SAND_PATH.toFixed(1)});
        vec4 seen = viewMatrix * vec4(place, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = min(90.0, mix(.13, 1.5, vVeil) * uPixels / -seen.z);
        vSeen = sin(life * 3.1416) * smoothstep(.22, .85, gust);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uDaylight;
      varying float vSeen, vVeil;
      void main() {
        vec2 at = (gl_PointCoord - .5) * vec2(2.0, mix(3.6, 5.5, vVeil)); // longer than high, along the wind
        float inside = max(0.0, 1.0 - dot(at, at));
        gl_FragColor = vec4(vec3(.80, .66, .45) * uDaylight, inside * vSeen * mix(.85, .20, vVeil));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  sand.frustumCulled = false;
  sand.layers.set(1);
  return sand;
}

export interface FlagOptions {
  x: number;
  y: number;
  z: number;
  high: number;
  time: Uniform<number>;
  colour: ColorRepresentation;
}

const FLAG_LONG = 1.9;
const FLAG_TALL = 1.15;

/** A cloth flag on a wooden pole. It hangs when the air is still and streams out in a gust. */
export function makeFlag({ x, y, z, high, time, colour }: FlagOptions): Group {
  const pole = new Mesh(new CylinderGeometry(0.045, 0.07, high, 10), new MeshStandardMaterial({ color: 0x7a5c3d, roughness: 0.9 }));
  pole.position.y = high / 2;
  pole.castShadow = true;

  const cloth = new PlaneGeometry(FLAG_LONG, FLAG_TALL, 44, 14).translate(FLAG_LONG / 2, -FLAG_TALL / 2, 0);
  const paint = new MeshStandardMaterial({ color: colour, roughness: 0.85, side: DoubleSide, flatShading: true });
  paint.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${GUST}\nuniform float uTime;`)
      .replace("#include <begin_vertex>", `
        vec3 transformed = position;
        float along = position.x / ${FLAG_LONG.toFixed(1)}, gust = .30 + .70 * gustAt(modelMatrix[3].xz, uTime), hang = (1.0 - gust) * 1.15;
        transformed.x = position.x * cos(hang * along * .9);
        transformed.y -= position.x * sin(hang * along * .9);
        transformed.z += (sin(along * 7.5 - uTime * 7.0 + position.y * 1.1) * .20 + sin(along * 13.0 - uTime * 11.0 - position.y * 2.0) * .06) * along * (.4 + gust);`);
  };
  const sheet = new Mesh(cloth, paint);
  sheet.position.set(0.04, high - 0.08, 0);
  sheet.rotation.y = -0.32;
  sheet.castShadow = true;

  const flag = new Group();
  flag.add(pole, sheet);
  flag.position.set(x, y, z);
  return flag;
}
