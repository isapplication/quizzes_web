import { type ColorRepresentation, MeshStandardMaterial } from "three";
import { bumpFrom } from "./common";

/* Materials that look used: aged bronze, iron, old wood, chipped paint and cardboard. All worked out in the shader, nothing downloaded. */

const NOISE = /* glsl */`
  float wornHash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float wornNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(wornHash(i), wornHash(i + vec2(1, 0)), f.x), mix(wornHash(i + vec2(0, 1)), wornHash(i + vec2(1, 1)), f.x), f.y);
  }
  float layers(vec2 p) {
    return wornNoise(p) * .5 + wornNoise(p * 2.1 + 7.0) * .27 + wornNoise(p * 4.3 + 3.0) * .15 + wornNoise(p * 8.9) * .08;
  }
  float allRound(vec3 p) {
    return (layers(p.xy + p.z * .7) + layers(p.zy * 1.1 + p.x * .6 + 13.0)) * .5;
  }`;

/**
 * Each look changes the colour (tint), the roughness (rough), the shine of metal (metal) and the relief (relief) at a place
 * "own" on the thing itself.
 */
const LOOKS = {
  bronze: `
    float age = allRound(own * 1.5), fine = allRound(own * 9.0), green = smoothstep(.50, .70, age) * .55;
    tint = mix(tint * (.62 + fine * .7), vec3(.10, .20, .16), green);
    rough = mix(.30 + fine * .28, .82, green);
    metal = mix(.92, .25, green);
    relief = fine * .012;`,
  iron: `
    float fine = allRound(own * 7.0), rust = smoothstep(.50, .68, allRound(own * 2.4));
    tint = mix(vec3(.035, .036, .04), vec3(.20, .085, .035), rust * .8);
    rough = .5 + fine * .35;
    metal = mix(.8, .1, rust);
    relief = fine * .015;`,
  wood: `
    vec2 plank = GRAIN;
    float grain = layers(vec2(plank.x * 1.1, plank.y * 15.0 + wornNoise(plank * 1.7) * 2.5));
    float split = smoothstep(.70, .78, layers(vec2(plank.x * .7 + 4.0, plank.y * 22.0)));
    tint *= .45 + grain * 1.05;
    tint = mix(tint, vec3(.03, .02, .012), split * .75);
    tint = mix(tint, vec3(dot(tint, vec3(.33))) * 1.15, .30);
    rough = .85;
    relief = grain * .02 - split * .03;`,
  paint: `
    float wear = allRound(own * 2.6), fine = allRound(own * 11.0);
    float chip = smoothstep(.615, .635, wear * .85 + fine * .18), wet = 1.0 - smoothstep(-.05, .30, own.y);
    tint = mix(tint * (.72 + fine * .45), vec3(.17, .08, .04) * (.6 + fine), chip);
    tint = mix(tint, vec3(.045, .07, .03), wet * .7);
    rough = mix(.42 + fine * .25, .9, chip);
    relief = -chip * .02 + fine * .004;`,
  card: `
    float fibre = wornNoise(vec2(own.x * 3.0 + own.z * 3.0, own.y * 60.0)), stain = allRound(own * 1.7);
    tint *= .80 + fibre * .14 + stain * .22;
    rough = .92;
    relief = fibre * .003;`,
};

const GRAIN = { x: "vec2(own.x, own.y + own.z * 1.3)", y: "vec2(own.y, own.x + own.z * 1.3)" };

/** A standard material with one of the LOOKS. {@code along} is the axis that wood grain follows. */
export function worn(look: keyof typeof LOOKS, colour: ColorRepresentation, along: "x" | "y" = "x"): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: colour, roughness: 0.7 });
  material.customProgramCacheKey = () => `worn-${look}-${along}`;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vOwn;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvOwn = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vOwn;\n${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 own = vOwn, tint = diffuseColor.rgb;
        float rough = .7, metal = 0.0, relief = 0.0;
        { ${LOOKS[look].replace("GRAIN", GRAIN[along])} }
        diffuseColor.rgb = tint;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = rough;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = metal;")
      .replace("#include <normal_fragment_maps>", bumpFrom("relief"));
  };
  return material;
}
