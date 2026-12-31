import {
  BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, MathUtils, Mesh, MeshStandardMaterial, Object3D, SphereGeometry, Vector3,
} from "three";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { bumpFrom, DAYLIGHT, DEEP_WATER, noise, randomAt, type Uniform } from "./common";
import { GUST, gustAt } from "./wind";

/* Natural islands: ground that slopes from grass to dune to wet sand, blades of grass, palms and beach stones. */

const { lerp } = MathUtils;
/** An island higher than this above the sea ends in a cliff, not in a slope. */
const CLIFF_FROM = 5;
/** Layer 1 is seen by the camera but not mirrored in the water: it saves work for small things. */
const NOT_MIRRORED = 1;

export interface IslandPlan {
  /** The island's middle; it always lies at z = 0. */
  x: number;
  radius: number;
  top: number;
  seaLevel: number;
  /** Another seed is another coastline. */
  seed: number;
  /** A sandy island has no turf on top. */
  isSandy?: boolean;
}

export interface IslandShape extends Required<IslandPlan> {
  /** How far down the slope a place is: 0 at the edge of the grass, 1 at the waterline. */
  slopeShare(px: number, pz: number): number;
  /** How far from the middle a {@code share} of the slope is, in one direction. */
  reachAt(angle: number, share: number): number;
  /** The height of the ground at any place; far from the island that is the sea bed. */
  heightAt(px: number, pz: number): number;
}

export function islandShape({ x, radius, top, seaLevel, seed, isSandy = false }: IslandPlan): IslandShape {
  const high = top - seaLevel;
  const hasCliff = high > CLIFF_FROM;

  /** Where the grass ends in this direction, and how wide the beach is there. */
  const coastAt = (angle: number) => {
    const around = noise(Math.cos(angle) * 1.7 + seed, Math.sin(angle) * 1.7 + seed);
    const wide = Math.sin(angle) ** 2;
    const ragged = noise(Math.cos(angle) * 5 + seed, Math.sin(angle) * 5) - 0.5;
    return {
      grass: radius + 0.05 + around * (0.4 + wide * 0.9) + ragged * wide * 0.9,
      beach: lerp(2, hasCliff ? 3.2 : 5.4, wide) + around * 0.9,
    };
  };
  const reachAt = (angle: number, share: number) => {
    const { grass, beach } = coastAt(angle);
    return grass + share * beach;
  };
  const slopeShare = (px: number, pz: number) => {
    const { grass, beach } = coastAt(Math.atan2(pz, px - x));
    return (Math.hypot(px - x, pz) - grass) / beach;
  };
  const heightAt = (px: number, pz: number) => {
    const share = slopeShare(px, pz) + (hasCliff ? (noise(px * 1.7 + seed, pz * 1.7) - 0.5) * 0.13 : 0);
    if (share <= 0) return top - noise(px * 0.9, pz * 0.9 + seed) * 0.07;
    // Shallow at first, then it falls away.
    if (share >= 1) return seaLevel - Math.min(6, (share - 1) * 0.75 + Math.max(0, share - 1.7) ** 2 * 1.4);

    const dune = (noise(px * 0.8 + seed, pz * 0.8) - 0.5) * 0.5 * share * (1 - share) * 2;
    if (!hasCliff) return seaLevel + high * lerp(Math.pow(1 - share, 2.3), 1 - MathUtils.smoothstep(share, 0, 1), 0.28) + dune;

    const foot = 1.25;
    const cliffEnds = 0.34;
    if (share < cliffEnds) {
      const down = share / cliffEnds;
      return lerp(top, seaLevel + foot, MathUtils.smoothstep(down, 0, 1)) + (noise(px * 3.1, pz * 3.1 + seed) - 0.5) * 0.9 * Math.sin(down * Math.PI);
    }
    return seaLevel + foot * Math.pow(1 - (share - cliffEnds) / (1 - cliffEnds), 1.3) + dune * 0.5;
  };
  return { x, radius, top, seaLevel, seed, isSandy, slopeShare, reachAt, heightAt };
}

// ---------------------------------------------------------------- the ground

const GROUND_NOISE = /* glsl */`
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float smoothNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float hills(vec2 p) {
    return smoothNoise(p) * .5 + smoothNoise(p * 2.1 + 7.0) * .27 + smoothNoise(p * 4.3 + 3.0) * .15 + smoothNoise(p * 8.9) * .08;
  }`;

const groundColour = (isRock: boolean, isSandy: boolean) => /* glsl */`
  vec2 g = vGround.xz;
  float above = vGround.y - uSea, flatness = normalize(vUp).y, sharp = 1.0 - smoothstep(.02, .09, fwidth(g.x) + fwidth(g.y));
  float broad = hills(g * .7), middle = hills(g * 3.1), grain = mix(.5, hash(floor(g * 46.0)), sharp), fineGrain = mix(.5, smoothNoise(g * 31.0), sharp);

  vec3 sand = mix(vec3(.62, .45, .25), vec3(.83, .68, .45), broad * .75 + middle * .35) * (.86 + grain * .16 + fineGrain * .12);
  sand = mix(sand, vec3(.33, .25, .17), step(.985, hash(floor(g * 21.0) + 3.0)) * .55 * sharp); // bits of shell and stone
  float tide = above + (hills(g * 1.3) - .5) * .35;
  wetness = 1.0 - smoothstep(.10, .62, tide);
  sand *= mix(vec3(1.0), vec3(.47, .43, .40), wetness);

  // Streamers of dry sand that run ahead of each gust.
  vec2 blown = vec2(dot(g, DOWNWIND), dot(g, vec2(-DOWNWIND.y, DOWNWIND.x)));
  float streamer = smoothNoise(vec2(blown.x * .55 - uTime * 3.6, blown.y * 4.2 + sin(blown.x * .8) * .6)) * (.45 + .55 * smoothNoise(vec2(blown.x * 1.7 - uTime * 5.4, blown.y * 9.0)));
  sand = mix(sand, vec3(.95, .82, .60), smoothstep(.26, .62, streamer) * (1.0 - wetness) * smoothstep(.12, .8, gustAt(g, uTime)) * .75);

  // Under water: moving nets of sunlight on the sand, and the red goes out of the colour with depth.
  float under = smoothstep(.0, -.25, above);
  vec2 drift = vec2(uTime * .22, uTime * .17), bendy = g * 1.35 + vec2(smoothNoise(g * .9 + drift), smoothNoise(g * .9 - drift)) * 1.5;
  float net = pow(1.0 - abs(smoothNoise(bendy + drift) - smoothNoise(bendy * 1.13 - drift + 5.0)), 9.0);
  sand *= mix(vec3(1.0), vec3(1.25, 1.55, 1.5) * (.72 + net * .75), under);

  vec3 turf = mix(vec3(.055, .105, .022), vec3(.155, .20, .05), middle) * (.8 + grain * .4);
  turf = mix(turf, vec3(.30, .23, .12), smoothstep(.62, .82, broad) * .5);

  vec2 side = vec2(vGround.x + vGround.z, vGround.y);
  float layers = hills(vec2(side.x * .8, side.y * 2.6)), cracks = hills(side * 2.3 + 11.0);
  vec3 stone = mix(vec3(.13, .115, .10), vec3(.40, .35, .29), layers) * (.62 + cracks * .7) * (.9 + grain * .15);
  stone = mix(stone, vec3(.10, .13, .05), smoothstep(.55, .75, hills(side * .9)) * smoothstep(.15, .6, flatness) * .7);
  stone *= mix(1.0, .45, 1.0 - smoothstep(.2, 1.0, above));

  float isTurf = smoothstep(-.42, -.10, vGround.y - uTop + (middle - .5) * .45);
  float isStone = ${isRock ? "1.0" : "smoothstep(.62, .42, flatness) * smoothstep(.9, 1.5, above) * smoothstep(5.0, 6.0, uTop - uSea)"};
  ${isRock ? "stone = mix(stone, vec3(.62, .60, .55), smoothstep(-1.3, -.1, vGround.y - uTop + (cracks - .5) * 1.4) * .75);" : ""}
  ${isRock || isSandy ? "isTurf = 0.0;" : ""}
  diffuseColor.rgb = mix(mix(sand, stone, isStone), turf, isTurf * (1.0 - isStone));

  float windLines = sin((g.x * .6 + g.y * 1.0 + middle * 1.6) * 13.0) * .5 + .5;
  bumps = mix((windLines * .012 * (1.0 - wetness) + middle * .05 + fineGrain * .010) * sharp, layers * .22 + cracks * .20, isStone);`;

/** Paints grass, dry sand, wet sand and rock from height and steepness, so there are no hard joins and no stretched pictures. */
export function groundMaterial({ top, seaLevel, isRock = false, isSandy = false, time = { value: 0 } }: { top: number; seaLevel: number; isRock?: boolean; isSandy?: boolean; time?: Uniform<number> }): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.55 });
  material.customProgramCacheKey = () => `ground-${isRock}-${isSandy}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTop: { value: top }, uSea: { value: seaLevel }, uTime: time, uDaylight: DAYLIGHT });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vGround;\nvarying vec3 vUp;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvUp = mat3(modelMatrix) * objectNormal;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vGround;
        varying vec3 vUp;
        uniform float uTop, uSea, uTime;
        uniform vec3 uDaylight;
        float bumps, wetness;
        ${GROUND_NOISE}
        ${GUST}`)
      .replace("#include <color_fragment>", groundColour(isRock, isSandy))
      .replace("#include <opaque_fragment>", `
        // Water swallows the light on its way down.
        outgoingLight = mix(outgoingLight, vec3(${DEEP_WATER.map((light) => light.toFixed(3)).join(", ")}) * uDaylight, 1.0 - exp(min(above, 0.0) * 1.15));
        #include <opaque_fragment>`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .34, wetness * (1.0 - isStone));")
      .replace("#include <normal_fragment_maps>", bumpFrom("bumps"));
  };
  return material;
}

function groundMesh(shape: IslandShape, time: Uniform<number>): Mesh {
  const around = 150;
  const rings = 104;
  const outer = shape.radius + 13;
  const places: number[] = [];
  const faces: number[] = [];
  for (let ring = 0; ring <= rings; ring++) {
    const far = Math.pow(ring / rings, 0.8) * outer;
    for (let i = 0; i < around; i++) {
      const angle = (i / around) * Math.PI * 2;
      const px = shape.x + Math.cos(angle) * far;
      const pz = Math.sin(angle) * far;
      places.push(px, shape.heightAt(px, pz), pz);
    }
  }
  for (let ring = 0; ring < rings; ring++) {
    for (let i = 0; i < around; i++) {
      const a = ring * around + i;
      const b = ring * around + ((i + 1) % around);
      faces.push(a, b, b + around, a, b + around, a + around);
    }
  }
  const ground = new BufferGeometry();
  ground.setAttribute("position", new Float32BufferAttribute(places, 3));
  ground.setIndex(faces);
  ground.computeVertexNormals();
  const mesh = new Mesh(ground, groundMaterial({ ...shape, time }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------- what grows and lies on it

/** Makes a material's points sway: the higher up {@code aSway} says, the further. */
function sway(material: MeshStandardMaterial, { time, strength, kind }: { time: Uniform<number>; strength: number; kind: "grass" | "palm" }): MeshStandardMaterial {
  material.customProgramCacheKey = () => `sway-${kind}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWind = time;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${GUST}\nuniform float uWind;\nattribute float aSway;`)
      .replace("#include <project_vertex>", `
        vec4 grown = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          grown = instanceMatrix * grown;
        #endif
        vec3 stands = (modelMatrix * grown).xyz;
        float gust = gustAt(stands.xz, uWind);
        float flutter = sin(uWind * 6.5 + stands.x * 2.3 + stands.z * 1.7) * .6 + sin(uWind * 11.0 + stands.x * 5.1 - stands.z * 3.0) * .4;
        float lean = (.12 + gust + flutter * (.06 + gust * .20)) * aSway * ${strength.toFixed(3)};
        grown.xz += DOWNWIND * lean;
        grown.y -= lean * lean * ${(0.35 / strength).toFixed(3)};
        vec4 mvPosition = modelViewMatrix * grown;
        gl_Position = projectionMatrix * mvPosition;`);
    if (kind !== "grass") return;
    // The back of a blade is as light as its front.
    shader.fragmentShader = shader.fragmentShader.replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nnormal = normalize(vNormal);");
  };
  return material;
}

/** True where no grass may grow. */
export type IsClear = (x: number, z: number) => boolean;

function grassBlades(shape: IslandShape, count: number, isClear: IsClear, time: Uniform<number>): InstancedMesh {
  const blade = new BufferGeometry(); // a tapering strip that bends over
  blade.setAttribute("position", new Float32BufferAttribute([-0.032, 0, 0, 0.032, 0, 0, -0.024, 0.45, 0.05, 0.024, 0.45, 0.05, 0, 1, 0.24], 3));
  blade.setAttribute("normal", new Float32BufferAttribute(Array(5).fill([0, 0.95, 0.3]).flat(), 3));
  blade.setAttribute("color", new Float32BufferAttribute([0.35, 0.4, 0.3, 0.35, 0.4, 0.3, 0.8, 0.85, 0.7, 0.8, 0.85, 0.7, 1.25, 1.2, 1], 3));
  blade.setAttribute("aSway", new Float32BufferAttribute([0, 0, 0.3, 0.3, 1], 1));
  blade.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 4]);

  const paint = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.8, envMapIntensity: 0.5 });
  const grass = new InstancedMesh(blade, sway(paint, { time, strength: 0.24, kind: "grass" }), count);
  const put = new Object3D();
  const colour = new Color();
  let planted = 0;
  for (let i = 0; i < count * 3 && planted < count; i++) {
    const far = Math.sqrt(randomAt(i, shape.seed)) * (shape.radius + 1.5);
    const angle = randomAt(i, shape.seed + 9) * Math.PI * 2;
    const px = shape.x + Math.cos(angle) * far;
    const pz = Math.sin(angle) * far;
    const share = shape.slopeShare(px, pz);
    const thinsOut = share > 0.02 && randomAt(i, 31) < share * 3.4;
    if (isClear(px, pz) || share > 0.3 || thinsOut) continue;
    const patch = noise(px * 1.3 + shape.seed, pz * 1.3);
    if (patch < 0.22 && randomAt(i, 5) > 0.3) continue;

    const size = (0.2 + patch * 0.34) * (0.7 + randomAt(i, 14) * 0.6);
    put.position.set(px, shape.heightAt(px, pz) - 0.03, pz);
    put.rotation.set((randomAt(i, 11) - 0.5) * 0.5, randomAt(i, 12) * 6.283, (randomAt(i, 13) - 0.5) * 0.5);
    put.scale.set(0.8 + size, size, size);
    put.updateMatrix();
    grass.setMatrixAt(planted, put.matrix);
    grass.setColorAt(planted, colour.setHSL(0.255 + randomAt(i, 15) * 0.06 - (share > 0 ? 0.06 : 0), 0.48 + randomAt(i, 16) * 0.2, 0.17 + randomAt(i, 17) * 0.11));
    planted++;
  }
  grass.count = planted;
  grass.receiveShadow = true;
  grass.layers.set(NOT_MIRRORED);
  return grass;
}

function beachStones(shape: IslandShape, count: number): InstancedMesh {
  const ball = new IcosahedronGeometry(1, 5);
  ball.deleteAttribute("normal");
  ball.deleteAttribute("uv");
  const stone = mergeVertices(ball);
  const corners = stone.attributes.position;
  for (let i = 0; i < corners.count; i++) {
    const cx = corners.getX(i);
    const cy = corners.getY(i);
    const cz = corners.getZ(i);
    const out = 0.7 + noise(cx * 1.6 + 5, cz * 1.6 + cy * 1.3 + 5) * 0.5 + noise(cx * 6 + 9, cz * 6 + cy * 5) * 0.07;
    corners.setXYZ(i, cx * out, cy * out * 0.66, cz * out);
  }
  stone.computeVertexNormals();

  const stones = new InstancedMesh(stone, new MeshStandardMaterial({ roughness: 0.85, envMapIntensity: 0.5 }), count);
  const put = new Object3D();
  const colour = new Color();
  let laid = 0;
  for (let i = 0; laid < count && i < count * 30; i++) {
    const angle = randomAt(i, shape.seed + 40) * Math.PI * 2;
    const far = shape.radius + randomAt(i, shape.seed + 41) * 4.6;
    const px = shape.x + Math.cos(angle) * far;
    const pz = Math.sin(angle) * far;
    const share = shape.slopeShare(px, pz);
    if (share < 0.55 || share > 1.12) continue;

    const size = 0.09 + Math.pow(randomAt(i, 42), 4) * 0.62;
    put.position.set(px, shape.heightAt(px, pz) + size * 0.12, pz);
    put.rotation.set(randomAt(i, 43) * 0.6, randomAt(i, 44) * 6.283, randomAt(i, 45) * 0.6);
    put.scale.set(size * 1.2, size, size);
    put.updateMatrix();
    stones.setMatrixAt(laid, put.matrix);
    stones.setColorAt(laid, colour.setHSL(0.08, 0.1 + randomAt(i, 46) * 0.1, 0.22 + randomAt(i, 47) * 0.25));
    laid++;
  }
  stones.count = laid;
  stones.castShadow = true;
  stones.receiveShadow = true;
  return stones;
}

export function makeIsland(shape: IslandShape, { grassCount, isClear, time }: { grassCount: number; isClear: IsClear; time: Uniform<number> }): Group {
  const island = new Group();
  island.add(groundMesh(shape, time), grassBlades(shape, grassCount, isClear, time), beachStones(shape, 34));
  return island;
}

// ---------------------------------------------------------------- palms

const LEAFLETS = 30;

/** One palm leaf: a stalk that arches over, with narrow leaflets on both sides that hang more towards the tip. {@code dry} 0 is green, 1 is brown. */
function palmLeaf(long: number, droop: number, dry: number): BufferGeometry {
  const places: number[] = [];
  const colours: number[] = [];
  const swaying: number[] = [];
  const faces: number[] = [];
  const colour = new Color();
  const stalk = (share: number) => new Vector3(share * long * (1 - droop * 0.16 * share), share * long * (0.42 - droop * 0.92 * share), 0);
  const corner = (at: Vector3, share: number, light: number) => {
    places.push(at.x, at.y, at.z);
    colour.setHSL(lerp(0.255, 0.17, dry * 0.8 + share * 0.15), 0.52, 0.2 * light);
    colours.push(colour.r, colour.g, colour.b);
    swaying.push(share * share * 1.3);
    return places.length / 3 - 1;
  };

  let left = 0;
  let right = 0;
  for (let i = 0; i <= 14; i++) {
    const share = i / 14;
    const at = stalk(share);
    const wide = 0.05 * (1 - share * 0.8);
    const a = corner(at.clone().add(new Vector3(0, 0, -wide)), share, 1.9);
    const b = corner(at.clone().add(new Vector3(0, 0.02, wide)), share, 1.9);
    if (i) faces.push(left, right, b, left, b, a);
    left = a;
    right = b;
  }

  for (let i = 2; i <= LEAFLETS; i++) {
    for (const side of [-1, 1]) {
      const share = i / LEAFLETS;
      const root = stalk(share);
      const along = stalk(Math.min(1, share + 0.04)).sub(stalk(share - 0.04)).normalize();
      const reach = long * 0.34 * Math.pow(Math.sin(Math.min(1, share * 0.93 + 0.1) * Math.PI), 0.62) * (0.9 + randomAt(i, side + droop * 9) * 0.2);
      const out = new Vector3(0, 0, side).addScaledVector(along, 0.62 + share * 0.5).normalize();
      const sag = 0.2 + share * 0.3 + dry * 0.4;
      const wide = along.clone().multiplyScalar(0.062);
      const light = 0.8 + randomAt(i, side + 4) * 0.5;
      const middle = root.clone().addScaledVector(out, reach * 0.55).add(new Vector3(0, 0.05 - sag * reach * 0.28, 0));
      const tip = root.clone().addScaledVector(out, reach).add(new Vector3(0, -sag * reach, 0));
      const a = corner(root.clone().sub(wide), share, light);
      const b = corner(root.clone().add(wide), share, light);
      const c = corner(middle.clone().sub(wide), share, light * 1.15);
      const d = corner(middle.clone().add(wide), share, light * 1.35);
      const e = corner(tip, share, light * 1.5);
      faces.push(a, b, d, a, d, c, c, d, e);
    }
  }
  const leaf = new BufferGeometry();
  leaf.setAttribute("position", new Float32BufferAttribute(places, 3));
  leaf.setAttribute("color", new Float32BufferAttribute(colours, 3));
  leaf.setAttribute("aSway", new Float32BufferAttribute(swaying, 1));
  leaf.setIndex(faces);
  leaf.computeVertexNormals();
  return leaf;
}

/** The trunk along {@code line}, with a scar at every third ring where an old leaf fell off. */
function palmTrunk(line: (share: number) => Vector3, seed: number): BufferGeometry {
  const rings = 74;
  const around = 14;
  const places: number[] = [];
  const colours: number[] = [];
  const faces: number[] = [];
  const colour = new Color();
  for (let ring = 0; ring <= rings; ring++) {
    const share = ring / rings;
    const at = line(share);
    const scar = ring % 3 === 0 ? 0.016 : 0;
    const thick = lerp(0.2, 0.115, Math.min(1, share * 1.15)) + 0.17 * Math.exp(-share * 17) + scar;
    for (let i = 0; i < around; i++) {
      const angle = (i / around) * Math.PI * 2;
      const rough = 1 + (randomAt(i, ring + seed) - 0.5) * 0.09;
      places.push(at.x + Math.cos(angle) * thick * rough, at.y, at.z + Math.sin(angle) * thick * rough);
      colour.setHSL(0.085, 0.17, (scar ? 0.17 : 0.33) * (0.8 + randomAt(ring, i + seed) * 0.35));
      colours.push(colour.r, colour.g, colour.b);
    }
    if (ring === 0) continue;
    for (let i = 0; i < around; i++) {
      const a = (ring - 1) * around + i;
      const b = (ring - 1) * around + ((i + 1) % around);
      faces.push(a, a + around, b + around, a, b + around, b);
    }
  }
  const trunk = new BufferGeometry();
  trunk.setAttribute("position", new Float32BufferAttribute(places, 3));
  trunk.setAttribute("color", new Float32BufferAttribute(colours, 3));
  trunk.setIndex(faces);
  trunk.computeVertexNormals();
  return trunk;
}

export interface PalmOptions {
  x: number;
  y: number;
  z: number;
  high: number;
  /** The way it leans, in radians around it. */
  lean: number;
  seed: number;
  time: Uniform<number>;
}

const LEAVES = 21;
const NUTS = 6;

/** A coconut palm that leans and curves up. */
export function makePalm({ x, y, z, high, lean, seed, time }: PalmOptions): Group {
  const palm = new Group();
  const bend = high * 0.26;
  const line = (share: number) => new Vector3(Math.cos(lean) * bend * Math.pow(share, 1.7), high * share, Math.sin(lean) * bend * Math.pow(share, 1.7));
  palm.add(new Mesh(palmTrunk(line, seed), new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.5 })));

  const leaves = Array.from({ length: LEAVES }, (_, i) => {
    const level = i / (LEAVES - 1); // 0 is the youngest leaf, which stands up; 1 the oldest, which hangs
    const dry = level > 0.9 ? 0.9 : level * 0.18;
    const leaf = palmLeaf(high * (0.36 + randomAt(i, seed) * 0.07), lerp(0.35, 1.25, level) + randomAt(i, seed + 1) * 0.15, dry);
    leaf.rotateX((randomAt(i, seed + 2) - 0.5) * 0.7);
    leaf.rotateZ(lerp(0.75, -0.45, level));
    leaf.rotateY(i * 2.39996 + randomAt(i, seed + 3) * 0.3);
    return leaf;
  });
  const green = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.55, envMapIntensity: 0.55, emissive: 0x2c4a10, emissiveIntensity: 0.16 });
  const crown = new Mesh(mergeGeometries(leaves), sway(green, { time, strength: 0.42, kind: "palm" }));
  crown.position.copy(line(1));
  palm.add(crown);

  const nutShape = new SphereGeometry(0.15, 14, 10).scale(1, 1.15, 1);
  const nutPaints = [0x6f7a2c, 0x6b4a26].map((color) => new MeshStandardMaterial({ color, roughness: 0.7 }));
  for (let i = 0; i < NUTS; i++) {
    const nut = new Mesh(nutShape, nutPaints[i % 2]);
    nut.position.copy(line(1)).add(new Vector3(Math.cos(i * 1.05) * 0.23, -0.2 - (i % 2) * 0.1, Math.sin(i * 1.05) * 0.23));
    palm.add(nut);
  }
  for (const part of palm.children) {
    part.castShadow = true;
    part.receiveShadow = true;
  }
  palm.position.set(x, y, z);
  return palm;
}

/** Leans whole palms with the gust that passes them, each with its own slow swing. */
export function bendPalms(palms: Object3D[], seconds: number): void {
  for (const palm of palms) {
    const { x, z } = palm.position;
    const lean = gustAt(x, z, seconds) * 0.075 + Math.sin(seconds * 1.6 + x) * 0.008;
    palm.rotation.set(lean * 0.31, 0, -lean * 0.95);
  }
}

/** A tall sea rock, wide at the foot, worn into ledges. */
export function makeSeaRock({ x, top, seaLevel }: { x: number; top: number; seaLevel: number }): Mesh {
  const high = top - seaLevel + 3;
  const rock = new CylinderGeometry(0.5, 2.5, high, 90, 120);
  const corners = rock.attributes.position;
  for (let i = 0; i < corners.count; i++) {
    const cx = corners.getX(i);
    const cy = corners.getY(i);
    const cz = corners.getZ(i);
    if (Math.hypot(cx, cz) < 0.02) continue;
    const angle = Math.atan2(cz, cx);
    const ax = Math.cos(angle) * 1.5;
    const az = Math.sin(angle) * 1.5;
    const broad = (noise(ax * 1.3 + 9, cy * 0.35 + az * 1.3 + 20) - 0.5) * 0.85;
    const ledges = (noise(ax * 4 + 3, cy * 1.4 + az * 4 + 30) - 0.5) * 0.34;
    const fine = (noise(ax * 9 + 5, cy * 4.5 + az * 9 + 40) - 0.5) * 0.13;
    const out = 1 + broad + ledges + fine;
    corners.setXYZ(i, cx * out, cy, cz * out);
  }
  rock.computeVertexNormals();
  const mesh = new Mesh(rock, groundMaterial({ top, seaLevel, isRock: true }));
  mesh.position.set(x, top - high / 2, 0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
