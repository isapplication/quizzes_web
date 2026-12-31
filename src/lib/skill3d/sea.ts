import {
  BufferGeometry, CircleGeometry, type Color, DataTexture, DataUtils, Float32BufferAttribute, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, RedFormat, RepeatWrapping,
  RGFormat, type ShaderMaterial, type Texture, Vector3, Vector4, type WebGLRenderTarget,
} from "three";
import { Water } from "three/addons/objects/Water.js";
import { DAYLIGHT, DEEP_WATER, randomAt, type Uniform } from "./common";
import { GUST } from "./wind";

/* The sea: rolling waves, a true mirror image of the scene, clear shallow water and foam on the beach. */

/** Points across the picture of small waves. */
const RIPPLE_SIZE = 512;
const RIPPLE_WAVES = 56;
const SEABED_ACROSS = 512;
const SEABED_ALONG = 256;
/** Metres. Deeper water all looks the same. */
const DEEPEST = 3;
/** Rings that can spread at the same time. */
const RINGS = 8;

/** Slopes of small wind waves. The picture repeats without a seam because every wave fits it a whole number of times. */
function ripplePicture(): DataTexture {
  const slopes = new Float32Array(RIPPLE_SIZE * RIPPLE_SIZE * 2);
  const turn = (Math.PI * 2) / RIPPLE_SIZE;
  for (let wave = 0; wave < RIPPLE_WAVES; wave++) {
    const length = 2 + Math.pow(randomAt(wave, 1), 1.7) * 38;
    const heading = 0.5 + (randomAt(wave, 2) - 0.5) * 3.4;
    const across = Math.round(Math.cos(heading) * length);
    const along = Math.round(Math.sin(heading) * length);
    const size = Math.hypot(across, along);
    if (!size) continue;
    const start = randomAt(wave, 3) * 6.283;
    const steep = Math.pow(size, -0.42);
    const slopeAcross = (steep * across) / size;
    const slopeAlong = (steep * along) / size;
    // The next cosine comes from the last one by turning it a fixed step: far quicker than working out each cosine.
    const stepCos = Math.cos(across * turn);
    const stepSin = Math.sin(across * turn);
    for (let y = 0; y < RIPPLE_SIZE; y++) {
      let cos = Math.cos(along * y * turn + start);
      let sin = Math.sin(along * y * turn + start);
      let at = y * RIPPLE_SIZE * 2;
      for (let x = 0; x < RIPPLE_SIZE; x++) {
        slopes[at++] += cos * slopeAcross;
        slopes[at++] += cos * slopeAlong;
        const next = cos * stepCos - sin * stepSin;
        sin = sin * stepCos + cos * stepSin;
        cos = next;
      }
    }
  }
  let steepest = 0;
  for (const slope of slopes) steepest = Math.max(steepest, Math.abs(slope));

  // Half floats, not 8 bits: with only 256 steps, a mirror-smooth sea shows every step as a line.
  const pixels = new Uint16Array(slopes.length);
  for (let i = 0; i < slopes.length; i++) pixels[i] = DataUtils.toHalfFloat(slopes[i] / steepest);
  const picture = new DataTexture(pixels, RIPPLE_SIZE, RIPPLE_SIZE, RGFormat, HalfFloatType);
  picture.wrapS = RepeatWrapping;
  picture.wrapT = RepeatWrapping;
  picture.magFilter = LinearFilter;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.generateMipmaps = true;
  picture.anisotropy = 16;
  picture.needsUpdate = true;
  return picture;
}

/** A round sheet with small pieces near the islands and large ones far out. */
function seaSheet(): BufferGeometry {
  const around = 300;
  const rings = 170;
  const places = [0, 0, 0];
  const faces: number[] = [];
  for (let ring = 1; ring <= rings; ring++) {
    const far = ring * 0.5 + Math.pow(ring / rings, 9) * 5200;
    for (let i = 0; i < around; i++) {
      const angle = (i / around) * Math.PI * 2;
      places.push(Math.cos(angle) * far, Math.sin(angle) * far, 0);
    }
  }
  for (let i = 0; i < around; i++) faces.push(0, 1 + i, 1 + ((i + 1) % around));
  for (let ring = 0; ring < rings - 1; ring++) {
    for (let i = 0; i < around; i++) {
      const a = 1 + ring * around + i;
      const b = 1 + ring * around + ((i + 1) % around);
      const c = a + around;
      const d = b + around;
      faces.push(a, c, d, a, d, b);
    }
  }
  const sheet = new BufferGeometry();
  sheet.setAttribute("position", new Float32BufferAttribute(places, 3));
  sheet.setIndex(faces);
  sheet.computeVertexNormals();
  return sheet;
}

const SHARED = /* glsl */`
  ${GUST}
  uniform sampler2D uSeabed;
  uniform vec4 uSeabedPlace;
  uniform float time;
  uniform vec3 uRings[${RINGS}];
  // Rolling waves of many lengths and headings, so that no two crests line up: heading x and y, length and height in metres.
  const vec4 WAVES[10] = vec4[10](
    vec4(.48, .88, 23.0, .120), vec4(-.31, .95, 15.7, .085), vec4(.86, .51, 11.9, .062), vec4(.09, .99, 8.3, .046), vec4(-.72, .69, 6.4, .034),
    vec4(.63, .77, 4.9, .025), vec4(-.12, .99, 3.7, .018), vec4(.95, .30, 2.9, .013), vec4(-.53, .85, 2.2, .010), vec4(.35, .94, 1.7, .0075));
  vec2 bent(vec2 place) {
    return place + vec2(sin(place.y * .13 + 1.0) + sin(place.y * .049), sin(place.x * .11) + sin(place.x * .057 + 2.0)) * 1.4;
  }
  float turnOf(vec4 wave, vec2 place) {
    float k = 6.28318 / wave.z;
    return k * dot(wave.xy, place) - sqrt(9.8 * k) * time * .8;
  }
  // Depth of the water in metres, up to ${DEEPEST}.
  float depthAt(vec2 place) {
    vec2 at = (place - uSeabedPlace.xy) / uSeabedPlace.zw;
    if (any(lessThan(at, vec2(0.0))) || any(greaterThan(at, vec2(1.0)))) return ${DEEPEST}.0;
    return texture2D(uSeabed, at).r * ${DEEPEST}.0;
  }`;

const VERTEX = /* glsl */`
  ${SHARED}
  uniform mat4 textureMatrix;
  varying vec4 vMirror;
  varying vec3 vPlace;
  varying vec2 vFlat;
  varying float vRise;
  #include <common>
  #include <fog_pars_vertex>
  void main() {
    vec3 place = (modelMatrix * vec4(position, 1.0)).xyz;
    vFlat = place.xz;
    vMirror = textureMatrix * vec4(place, 1.0);
    float calm = mix(.4, 1.0, smoothstep(.2, 2.6, depthAt(place.xz))) * (1.0 - smoothstep(60.0, 150.0, length(place.xz - cameraPosition.xz)));
    vec2 crooked = bent(place.xz);
    vec3 moved = vec3(0.0);
    // Only waves the sheet has enough points for; the shorter ones are drawn as light, below.
    for (int i = 0; i < 5; i++) {
      vec4 wave = WAVES[i];
      float turn = turnOf(wave, crooked), high = wave.w * calm;
      moved.y += high * sin(turn);
      moved.xz += wave.xy * high * .7 * cos(turn);
    }
    place += moved;
    vPlace = place;
    vRise = moved.y;
    vec4 mvPosition = viewMatrix * vec4(place, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

/** The picture of the scene in the water, blurred by the waves. Without it the water shows only the colours of the sky. */
const MIRRORED_SCENE = /* glsl */`
  vec3 scenery = vec3(0.0);
  vec2 sideways = vec2(viewMatrix[0][0], viewMatrix[2][0]);
  vec2 tilt = vec2(up.x * sideways.x + up.z * sideways.y, up.z * sideways.x - up.x * sideways.y);
  vec2 at = vMirror.xy / vMirror.w - tilt * vec2(.07, .24) * (.35 + 14.0 / (far + 14.0));
  for (int i = -2; i <= 2; i++) {
    float share = float(i) * .5;
    vec2 spot = clamp(at + vec2(share * share * .1 - .02, share) * blur * .11, .003, .997);
    scenery += min(textureLod(mirrorSampler, spot, 1.0 + blur * 7.0).rgb, vec3(1.5)) * (i == 0 ? .30 : (i == 1 || i == -1 ? .23 : .12));
  }
  mirrored = mix(mirrored, scenery, uMirrorShare);`;

const fragmentShader = (hasMirror: boolean) => /* glsl */`
  ${SHARED}
  uniform sampler2D mirrorSampler, normalSampler;
  uniform vec3 sunDirection, sunColor, uDaylight, uLowSky, uHighSky;
  uniform float uRain, uMirrorShare;
  varying vec4 vMirror;
  varying vec3 vPlace;
  varying vec2 vFlat;
  varying float vRise;
  #include <common>
  #include <fog_pars_fragment>
  // Ripples turned to their own angle, so that the repeats of one layer never line up with another's.
  vec2 ripples(vec2 place, float size, float angle, vec2 drift) {
    mat2 turn = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
    return texture2D(normalSampler, turn * place / size + drift * time).xy * turn;
  }
  void main() {
    vec3 toEye = cameraPosition - vPlace;
    float far = length(toEye);
    toEye /= far;
    float depth = depthAt(vFlat);
    float footprint = max(length(dFdx(vFlat)), length(dFdy(vFlat))); // metres of sea in one pixel
    float wind = .72 + .55 * (ripples(vFlat, 210.0, 1.1, vec2(.0011, .0017)).x + .35) + gustAt(vFlat * .8, time) * .42; // calmer patches, and rough ones that run with the gusts

    vec2 crooked = bent(vFlat), slope = vec2(0.0);
    float hidden = 0.0;
    for (int i = 0; i < 10; i++) {
      vec4 wave = WAVES[i];
      float seen = 1.0 - smoothstep(.12, .42, footprint / wave.z), steep = wave.w * 6.28318 / wave.z;
      slope += wave.xy * steep * cos(turnOf(wave, crooked)) * seen;
      hidden += steep * steep * (1.0 - seen);
    }
    slope *= mix(.5, 1.0, smoothstep(.1, 1.8, depth));
    vec2 small = ripples(vFlat, 47.0, .35, vec2(.008, .013)) * .085;
    small += ripples(vFlat, 19.3, 1.31, vec2(-.018, .021)) * .10;
    small += ripples(vFlat, 7.7, 2.17, vec2(.041, .035)) * .12;
    small += ripples(vFlat, 3.1, .83, vec2(-.07, .09)) * .10;
    small += ripples(vFlat, 1.37, 2.71, vec2(.13, -.11)) * .07 * (1.0 - smoothstep(25.0, 70.0, far));
    slope += small * wind;
    // Far waves are seen edge-on, where every crest would become a thin line: ease them out and let blur stand in for them.
    float distant = smoothstep(45.0, 260.0, far);
    slope *= mix(1.0, .22, distant);

    // Rain: small rings that open and fade, a new place each time.
    if (uRain > .01 && far < 130.0) for (int layer = 0; layer < 2; layer++) {
      vec2 grid = vFlat * (layer == 0 ? .9 : 1.45) + float(layer) * 7.3, cell = floor(grid);
      float seed = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5), beat = time * 1.3 + seed * 9.0, age = fract(beat);
      vec2 spot = fract(sin(vec2(dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(113.5, 271.9))) + floor(beat)) * 43758.5) * .5 + .25;
      vec2 away = fract(grid) - spot;
      float reach = length(away), front = reach - age * .32;
      slope += away / max(reach, .01) * sin(front * 48.0) * exp(-abs(front) * 26.0) * (1.0 - age) * uRain * .55;
    }
    // Rings that spread where something falls into the sea or leaps out of it. Each is a place and the second it began.
    float churned = 0.0;
    for (int i = 0; i < ${RINGS}; i++) {
      float age = time - uRings[i].z;
      if (age <= 0.0 || age > 4.0) continue;
      vec2 away = vFlat - uRings[i].xy;
      float reach = length(away), front = age * 2.3 + .3, near = exp(-abs(reach - front) * 1.5) * exp(-age * 1.0);
      slope += away / max(reach, .01) * sin((reach - front) * 6.0) * near * .55;
      churned += (1.0 - smoothstep(.2, 1.0 + age * 1.1, reach)) * exp(-age * 1.3);
    }
    // Waves too small to see still blur what the sea mirrors. That blur, not flicker, is what far water shows.
    float blur = clamp(sqrt(hidden) * 2.2 + smoothstep(.03, .6, footprint) * .16 + .05 + distant * .10, .0, .42);
    vec3 up = normalize(vec3(-slope.x, 1.0, -slope.y));

    vec3 mirrored = mix(uLowSky, uHighSky, smoothstep(.0, .55, reflect(-toEye, up).y));
    ${hasMirror ? MIRRORED_SCENE : ""}
    float facing = max(dot(up, toEye), 0.0), shine = .02 + .98 * pow(1.0 - facing, 5.0 - blur * 2.0);
    shine = min(shine, mix(.82, .58, smoothstep(40.0, 500.0, far)));

    // Clear water: light reaches the sand in the shallows, and turns green, then blue, as it goes deeper.
    float lit = clamp(vRise * 1.5 + .45 + dot(slope, -sunDirection.xz) * .8, 0.0, 1.0);
    vec3 deep = mix(vec3(.004, .058, .108), vec3(.010, .165, .205), lit * .75), clear = vec3(.05, .40, .40);
    vec3 body = mix(deep, clear, exp(-depth * .85) * .9) * uDaylight;
    vec3 colour = mix(body, mirrored, shine);

    // The sun on the water: a soft path, with small glints near by.
    float spread = clamp(blur * 3.2, 0.0, 1.0), gleam = max(dot(up, normalize(toEye + sunDirection)), 0.0);
    colour += sunColor * (pow(gleam, mix(900.0, 90.0, spread)) * mix(1.1, .30, spread) + pow(gleam, 45.0) * .035);

    // Foam: a loose net that thins out as it is washed up the beach and drawn back.
    vec2 stir = ripples(vFlat, 9.0, .5, vec2(.012, .009));
    float strands = ripples(vFlat + stir * .5, 2.6, 1.9, vec2(.015, -.01)).x + ripples(vFlat - stir * .4, 1.7, .4, vec2(-.012, .016)).y * .7;
    float net = 1.0 - smoothstep(.0, .30, abs(strands));
    float patchy = smoothstep(-.35, .45, stir.x + ripples(vFlat, 27.0, 2.6, vec2(.006, .004)).y * .8), wash = .30 + .16 * sin(time * .75 + stir.y * 4.0 + vFlat.x * .22);
    float edge = 1.0 - smoothstep(.0, wash * .42, depth + stir.x * .05), trail = (1.0 - smoothstep(wash * .3, wash * 2.7, depth)) * net * patchy;
    float foam = clamp(edge * (.35 + .5 * patchy) + trail * .62 + churned * (.25 + net * .75), 0.0, .92);
    colour = mix(colour, vec3(.80, .85, .85) * uDaylight, foam);

    float cover = mix(.10, 1.0, 1.0 - exp(-depth * 1.55)); // how much of the sand below is hidden
    gl_FragColor = vec4(colour, max(max(foam, cover), shine * smoothstep(.0, .3, depth)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

/** The part of the sea floor that the water is told about. It must reach past every beach on all sides. */
export interface SeabedArea {
  left: number;
  back: number;
  width: number;
  length: number;
}

export interface SeaOptions {
  seaLevel: number;
  /** The same vector that the world turns with the sun. */
  sunDirection: Vector3;
  time: Uniform<number>;
  /** Pixels across the mirror picture. 0 for none: the water then shows the colours of the sky only. */
  mirrorSize: number;
}

export interface Sea {
  water: Water;
  /** The picture that the water mirrors, drawn anew before every picture of the scene; null without a mirror. */
  mirror: WebGLRenderTarget | null;
  /** Until this is called the water shows the sky only, so that the first picture does not wait for the mirror. */
  startMirror(): void;
  /** {@code gleam} is the colour of the sun on the water; {@code rain} 0 to 1; low and high sky are for a sea without a mirror. */
  setSky(look: { gleam: Color; rain: number; lowSky: Color; highSky: Color }): void;
  /** Tells the water how deep it is around the islands. {@code heightAt(x, z)} is the height of the ground. */
  setSeabed(heightAt: (x: number, z: number) => number, area: SeabedArea): void;
  /** Starts a ring where something falls into the water. */
  addRing(x: number, z: number): void;
}

/** The mirror picture comes up softly over the colours of the sky. */
const MIRROR_FADE_SECONDS = 0.8;

export function makeSea({ seaLevel, sunDirection, time, mirrorSize }: SeaOptions): Sea {
  const hasMirror = mirrorSize > 0;
  const water = new Water(seaSheet(), {
    textureWidth: mirrorSize || 1, textureHeight: mirrorSize || 1, waterNormals: ripplePicture(), sunDirection, sunColor: 0xffd9a0, fog: true, clipBias: 0.002,
  });
  const material: ShaderMaterial = water.material;
  const mirrored: Texture = material.uniforms.mirrorSampler.value;
  const mirror = mirrored.renderTarget as WebGLRenderTarget;
  if (hasMirror) {
    // Smaller and smaller copies of the mirror picture, so that a blurred reflection is smooth and not jagged.
    mirrored.generateMipmaps = true;
    mirrored.minFilter = LinearMipmapLinearFilter;
    mirror.samples = 4;
  }
  // Here Water draws the whole scene a second time.
  const drawMirror = water.onBeforeRender;
  water.onBeforeRender = () => {};

  const seabed = new DataTexture(new Uint8Array(SEABED_ACROSS * SEABED_ALONG).fill(255), SEABED_ACROSS, SEABED_ALONG, RedFormat);
  seabed.magFilter = LinearFilter;
  seabed.minFilter = LinearFilter;
  seabed.needsUpdate = true;
  const depths = seabed.image.data as Uint8Array;
  const seabedPlace = new Vector4(-20, -20, 80, 40);
  const rings = Array.from({ length: RINGS }, () => new Vector3(0, 0, -99));
  const lowSky = { value: DAYLIGHT.value.clone() };
  const highSky = { value: DAYLIGHT.value.clone() };
  const raining = { value: 0 };
  const mirrorShare = { value: 0 };
  Object.assign(material.uniforms, {
    time, uDaylight: DAYLIGHT, uRain: raining, uRings: { value: rings }, uSeabed: { value: seabed }, uSeabedPlace: { value: seabedPlace }, uLowSky: lowSky, uHighSky: highSky, uMirrorShare: mirrorShare,
  });
  Object.assign(material, { vertexShader: VERTEX, fragmentShader: fragmentShader(hasMirror), transparent: true, lights: false });

  // A deep floor in the colour of deep water, so that nothing shows where the sand of an island ends.
  const floorPaint = new MeshBasicMaterial({ fog: false });
  const floor = new Mesh(new CircleGeometry(400, 48), floorPaint);
  floor.onBeforeRender = () => { floorPaint.color.setRGB(...DEEP_WATER).multiply(DAYLIGHT.value); };
  floor.position.z = -7;
  floor.layers.set(1);
  floor.renderOrder = -2;
  water.add(floor);

  water.rotation.x = -Math.PI / 2;
  water.position.set(16, seaLevel, 0);
  water.renderOrder = -1;
  water.frustumCulled = false;

  let nextRing = 0;
  return {
    water,
    mirror: hasMirror ? mirror : null,
    startMirror() {
      if (!hasMirror) return;
      let startedAt: number | null = null;
      water.onBeforeRender = (...drawing) => {
        startedAt ??= performance.now();
        mirrorShare.value = Math.min(1, (performance.now() - startedAt) / 1000 / MIRROR_FADE_SECONDS);
        drawMirror.apply(water, drawing);
      };
    },
    setSky(look) {
      material.uniforms.sunColor.value.copy(look.gleam);
      raining.value = look.rain;
      lowSky.value.copy(look.lowSky);
      highSky.value.copy(look.highSky);
    },
    setSeabed(heightAt, { left, back, width, length }) {
      for (let row = 0; row < SEABED_ALONG; row++) {
        for (let column = 0; column < SEABED_ACROSS; column++) {
          const depth = seaLevel - heightAt(left + ((column + 0.5) / SEABED_ACROSS) * width, back + ((row + 0.5) / SEABED_ALONG) * length);
          depths[row * SEABED_ACROSS + column] = Math.min(1, Math.max(0, depth / DEEPEST)) * 255;
        }
      }
      seabed.needsUpdate = true;
      seabedPlace.set(left, back, width, length);
    },
    addRing(x, z) {
      rings[nextRing++ % RINGS].set(x, z, time.value);
    },
  };
}
