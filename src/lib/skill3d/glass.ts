import { type ColorRepresentation, DoubleSide, FrontSide, MeshStandardMaterial, type Object3D, type Plane, Vector3 } from "three";
import type { Uniform } from "./common";

/* Glass and what is poured into it. Cheap enough for phones: no second picture of the scene, the edges do the work. */

/** Clear glass: nearly nothing in the middle, bright at the edges, with the sky in it. */
export function glass(tint: ColorRepresentation = 0xe8f4f2, { clear = 0.1, edge = 0.62 } = {}): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: tint, roughness: 0.04, metalness: 0, envMapIntensity: 1.5, transparent: true, depthWrite: false, side: DoubleSide });
  material.customProgramCacheKey = () => `glass-${clear}-${edge}`;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
      float slant = 1.0 - abs(dot(normalize(vViewPosition), normal));
      diffuseColor.a = clamp(${clear.toFixed(2)} + pow(slant, 2.6) * ${edge.toFixed(2)} + dot(reflectedLight.directSpecular, vec3(.6)), 0.0, 1.0);
      #include <opaque_fragment>`);
  };
  return material;
}

export interface JuiceOptions {
  /** Cuts the juice off at its surface; the inside seen through the cut is drawn as the flat top. Needs {@code stage.renderer.localClippingEnabled}. */
  surface?: Plane;
  /** How much light there is to shine through the juice. One object for all the juice of a game, which sets it with the sky (0.9 at sunset, 1 by day, 0.32 at night, 0.62 in rain). */
  glow: Uniform<number>;
}

/** Juice: light shines through it, so it glows a little, most at the edges. */
export function juice(colour: ColorRepresentation, { surface, glow }: JuiceOptions): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    color: colour, roughness: 0.15, envMapIntensity: 0.45, side: surface ? DoubleSide : FrontSide, clippingPlanes: surface ? [surface] : null,
  });
  material.customProgramCacheKey = () => "juice";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGlow = glow;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uGlow;")
      .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>
        if (!gl_FrontFacing) normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);`)
      .replace("#include <opaque_fragment>", `
        float slant = 1.0 - abs(dot(normalize(vViewPosition), normal));
        outgoingLight = mix(outgoingLight, diffuseColor.rgb * dot(outgoingLight, vec3(.7)), .8); // keeps the colour full in strong light
        outgoingLight += diffuseColor.rgb * uGlow * (.12 + pow(slant, 1.5) * .40);
        #include <opaque_fragment>`);
  };
  return material;
}

/** Places spread evenly through a round cup of radius 1 and height 1. */
const PLACES_IN_CUP = Array.from({ length: 240 }, (_, i) => {
  const out = Math.sqrt((i * 0.618034) % 1);
  const turn = i * 2.39996;
  return [Math.cos(turn) * out, (i + 0.5) / 240, Math.sin(turn) * out] as const;
});

/** How high the juice stands in a round cup however it is tipped: a {@code share} of the evenly spread places lies under the surface. */
export function surfaceHeight(cup: Object3D, { radius, bottom, high }: { radius: number; bottom: number; high: number }, share: number): number {
  const at = new Vector3();
  const heights = PLACES_IN_CUP.map(([x, y, z]) => cup.localToWorld(at.set(x * radius, bottom + y * high, z * radius)).y).sort((a, b) => a - b);
  return heights[Math.min(heights.length - 1, Math.floor(share * heights.length))];
}
