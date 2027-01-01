/*
 * How Globe Trek's Earth is painted. The drawn land (lib/globeLand.ts) is a few hundred points; PAINT turns it once, when
 * the picture opens, into two maps of the whole Earth, with ragged coasts, climates, mountains and clouds. Each picture
 * after that only looks those maps up and lights them (EARTH), so a frame is cheap. AIR is the thin blue edge.
 */

/** Cloudy numbers that are always the same for the same place, so the Earth looks the same on every screen. */
const NOISE = /* glsl */ `
precision highp float;
float speck(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(speck(i), speck(i + vec3(1, 0, 0)), f.x), mix(speck(i + vec3(0, 1, 0)), speck(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(speck(i + vec3(0, 0, 1)), speck(i + vec3(1, 0, 1)), f.x), mix(speck(i + vec3(0, 1, 1)), speck(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float cloudy(vec3 p) {
  p += 17.3;
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < 6; i++) { sum += noise(p) * size; p = p.yzx * 2.03 + 3.1; size *= 0.5; }
  return sum;
}
const float PI = 3.14159265;
vec2 mapAt(vec3 n) { return vec2(atan(-n.z, n.x) / (2.0 * PI) + 0.5, asin(clamp(n.y, -1.0, 1.0)) / PI + 0.5); }
`;

/** One flat picture of the whole Earth: west to east, south to north. */
export const MAP_VERTEX = /* glsl */ `
varying vec2 vMap;
void main() { vMap = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const PAINT = /* glsl */ `
${NOISE}
varying vec2 vMap;
/* red: land, green: mountains, blue: desert, each drawn with hard edges. */
uniform sampler2D drawn;
/* The drawing seen with soft eyes: {reach} degrees to every side. */
vec3 soft(vec2 at, float reach) {
  vec2 wide = vec2(reach / 360.0 / max(0.12, cos((at.y - 0.5) * PI)), reach / 180.0);
  vec3 sum = vec3(0.0);
  /* Points on a spiral, each turned by the golden angle, so that no ring of them shows. */
  for (int i = 0; i < 28; i++) {
    float a = float(i) * 2.39996;
    sum += texture2D(drawn, at + vec2(cos(a), sin(a)) * wide * sqrt((float(i) + 0.5) / 28.0)).rgb;
  }
  return sum / 28.0;
}
vec3 place() {
  float lon = (vMap.x - 0.5) * 2.0 * PI, lat = (vMap.y - 0.5) * PI;
  return vec3(cos(lat) * cos(lon), sin(lat), -cos(lat) * sin(lon));
}
float heightAt(vec3 n, float mountains) {
  float ridge = 1.0 - abs(cloudy(n * 34.0) * 2.0 - 1.0);
  float range = smoothstep(0.10, 0.95, mountains + (cloudy(n * 22.0 + 8.0) - 0.5) * 0.75 * step(0.02, mountains));
  return clamp(range * (0.18 + 0.95 * ridge * ridge * ridge) + 0.12 * cloudy(n * 18.0), 0.0, 1.0);
}
`;

/** Red, green and blue: the ground's colour (its square root, so that dark ground keeps its shades). Alpha: 0.5 is the coast. */
export const PAINT_GROUND = /* glsl */ `
${PAINT}
void main() {
  vec3 n = place();
  vec3 ground = soft(vMap, 1.4);
  float lat = degrees(asin(n.y));
  float away = abs(lat) + (cloudy(n * 5.0) - 0.5) * 16.0;
  float patches = cloudy(n * 11.0);
  float height = heightAt(n, soft(vMap, 2.8).g);

  vec3 colour = mix(vec3(0.022, 0.060, 0.012), vec3(0.145, 0.118, 0.045), smoothstep(8.0, 21.0, away));
  colour = mix(colour, mix(vec3(0.060, 0.095, 0.025), vec3(0.130, 0.130, 0.050), smoothstep(0.42, 0.62, patches)), smoothstep(22.0, 35.0, away));
  colour = mix(colour, vec3(0.028, 0.055, 0.024), smoothstep(48.0, 57.0, away));
  colour = mix(colour, vec3(0.140, 0.130, 0.090), smoothstep(62.0, 69.0, away));
  float desert = smoothstep(0.12, 0.75, soft(vMap, 3.2).b + (patches - 0.5) * 0.5);
  colour = mix(colour, mix(vec3(0.46, 0.30, 0.14), vec3(0.34, 0.19, 0.085), smoothstep(0.35, 0.65, cloudy(n * 8.0 + 4.0))), desert);
  colour *= 0.72 + 0.56 * cloudy(n * 42.0);
  colour = mix(colour, vec3(0.125, 0.098, 0.070), smoothstep(0.24, 0.62, height) * 0.7);

  /* Snow: high ground, far north, Greenland, and all of the Antarctic. */
  float snowLine = mix(1.10, 0.36, smoothstep(22.0, 68.0, abs(lat)));
  float greenland = smoothstep(0.958, 0.988, dot(n, vec3(0.2340, 0.9525, 0.1951)));
  float snow = max(max(smoothstep(snowLine - 0.10, snowLine + 0.14, height), smoothstep(70.0, 78.0, away)), max(greenland, smoothstep(-58.0, -64.0, lat)));
  colour = mix(colour, vec3(0.80, 0.85, 0.90) * (0.86 + 0.2 * patches), snow);

  float coast = ground.r + (cloudy(n * 14.0) - 0.5) * 0.80 + (cloudy(n * 48.0) - 0.5) * 0.62;
  /* The sea ice round the north pole counts as ground. */
  coast = max(coast, smoothstep(78.0, 84.0, lat + (patches - 0.5) * 9.0));
  gl_FragColor = vec4(sqrt(colour), clamp(coast, 0.0, 1.0));
}
`;

/** Red: height. Green: clouds. Blue: how near land is, for the shallow sea. Alpha: lights at night. */
export const PAINT_RELIEF = /* glsl */ `
${PAINT}
void main() {
  vec3 n = place();
  float lat = degrees(asin(n.y));
  vec3 wide = soft(vMap, 4.2);
  float land = soft(vMap, 1.4).r;

  /* Clouds: curled by bending the place they are read at, thick over the equator and the stormy latitudes, thin over the deserts. */
  vec3 q = n * vec3(2.3, 3.4, 2.3);
  vec3 bend = vec3(cloudy(q + 1.7), cloudy(q + 9.2), cloudy(q + 5.1)) - 0.5;
  float banks = cloudy(q * 1.5 + bend * 3.4);
  float wisps = cloudy(n * 17.0 + bend * 6.0);
  float belt = exp(-pow((lat - 4.0) / 9.0, 2.0)) + 1.1 * exp(-pow((abs(lat) - 54.0) / 15.0, 2.0)) - 0.7 * exp(-pow((abs(lat) - 24.0) / 9.0, 2.0)) - wide.b * 0.8;
  float clouds = smoothstep(0.53, 0.84, banks + belt * 0.07 + (wisps - 0.5) * 0.42);

  float lights = smoothstep(0.56, 0.74, cloudy(n * 21.0 + 2.0)) * smoothstep(0.62, 0.85, noise(n * 190.0)) * smoothstep(0.55, 0.9, land)
    * smoothstep(61.0, 50.0, abs(lat)) * (1.0 - wide.b) * (1.0 - soft(vMap, 2.8).g);
  gl_FragColor = vec4(heightAt(n, soft(vMap, 2.8).g), clouds, smoothstep(0.02, 0.5, wide.r), lights);
}
`;

export const EARTH_VERTEX = /* glsl */ `
varying vec3 vAt;
void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

/** The day side, the night side, the shine on the sea, the clouds with their shadows, and the haze towards the edge. */
export const EARTH_FRAGMENT = /* glsl */ `
${NOISE}
varying vec3 vAt;
uniform sampler2D ground;
uniform sampler2D relief;
/* Directions from the middle of the Earth, and where the camera is. */
uniform vec3 sun;
uniform vec3 eye;
/* One dot of the maps. */
uniform vec2 dotSize;
/* How far the clouds have moved round. */
uniform float drift;
/* 1: small detail worked out for each dot on the screen, for a good device. */
uniform float fine;

vec3 film(vec3 c) { return clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0); }
vec3 turned(vec3 n) { float c = cos(drift), s = sin(drift); return vec3(c * n.x - s * n.z, n.y, s * n.x + c * n.z); }

void main() {
  vec3 n = normalize(vAt);
  vec3 towardsEye = normalize(eye - n);
  vec2 at = mapAt(n);
  vec4 painted = texture2D(ground, at);
  vec4 lay = texture2D(relief, at);
  float grain = fine > 0.5 ? (noise(n * 130.0) + 0.5 * noise(n * 290.0)) / 1.5 - 0.5 : 0.0;
  float coast = painted.a + grain * 0.16;
  float edge = fine > 0.5 ? clamp(fwidth(coast), 0.012, 0.2) : 0.05;
  float land = smoothstep(0.5 - edge, 0.5 + edge, coast);

  /* Slopes: the light falls on the ground as if the painted height were real. */
  vec3 east = normalize(vec3(n.z, 0.0, -n.x) + vec3(1e-5, 0.0, 0.0));
  vec3 north = cross(n, east);
  vec2 wide = vec2(dotSize.x / max(0.2, sqrt(1.0 - n.y * n.y)), dotSize.y) * 1.2;
  float up = texture2D(relief, at + vec2(0.0, wide.y)).r - texture2D(relief, at - vec2(0.0, wide.y)).r;
  float over = texture2D(relief, at + vec2(wide.x, 0.0)).r - texture2D(relief, at - vec2(wide.x, 0.0)).r;
  vec3 slope = normalize(n - (east * over + north * up) * 2.6 * land);

  float high = dot(n, sun);
  float day = smoothstep(-0.10, 0.22, high);
  vec3 sunlight = mix(vec3(1.0, 0.42, 0.17), vec3(1.0, 0.965, 0.91), smoothstep(-0.02, 0.34, high)) * 2.9;

  vec3 soil = painted.rgb * painted.rgb * (1.0 + grain * 0.55);
  vec3 sea = mix(vec3(0.0035, 0.0150, 0.0460), vec3(0.0080, 0.0560, 0.0820), lay.b * lay.b * 0.9);
  float lightOnGround = mix(max(high, 0.0), max(dot(slope, sun), 0.0), land) * day;

  /* Clouds float a little above the ground: seen from the side they move over it, and their shadow falls away from the sun. */
  vec3 above = normalize(n + towardsEye * 0.008);
  float cloud = texture2D(relief, mapAt(turned(above))).g;
  float shade = texture2D(relief, mapAt(turned(normalize(n + sun * 0.014)))).g;

  vec3 halfway = normalize(sun + towardsEye);
  float gloss = max(dot(normalize(n + (fine > 0.5 ? grain * 0.02 : 0.0) * east), halfway), 0.0);
  /* The sun on the sea is a small light in a wide, patchy shine: wind ruffles some of the water and leaves the rest smooth. */
  float ruffled = fine > 0.5 ? smoothstep(0.30, 0.78, noise(n * 17.0) * 0.55 + noise(n * 61.0) * 0.45) : 0.5;
  float shining = pow(gloss, 420.0) * 0.30 + pow(gloss, 70.0) * 0.17 * ruffled + pow(gloss, 16.0) * 0.022 * (0.4 + ruffled);
  vec3 shine = sunlight * shining * (1.0 - land) * day;

  vec3 colour = (mix(sea, soil, land) * lightOnGround * sunlight + shine) * (1.0 - 0.62 * shade);
  /* The sky lights the day side from every direction; the night side keeps a little blue so that the land can still be read. */
  colour += mix(sea, soil, land) * mix(vec3(0.045, 0.070, 0.125), vec3(0.11, 0.15, 0.22), day);
  vec3 cloudLight = vec3(0.90) * sunlight * 0.42 * smoothstep(-0.08, 0.75, high) + vec3(0.010, 0.014, 0.026);
  colour = mix(colour, cloudLight, cloud * 0.93);
  colour += vec3(1.0, 0.58, 0.24) * lay.a * (1.0 - day) * (1.0 - cloud) * 0.85;

  /* The air, looked through at a slant. */
  float slant = 1.0 - max(dot(n, towardsEye), 0.0);
  vec3 air = mix(vec3(0.10, 0.27, 0.72), vec3(0.34, 0.60, 1.0), slant) * smoothstep(-0.16, 0.5, high);
  colour = mix(colour, air, clamp(0.05 + 0.80 * pow(slant, 3.2), 0.0, 1.0) * (0.25 + 0.75 * day));

  gl_FragColor = vec4(pow(film(colour), vec3(1.0 / 2.2)), 1.0);
}
`;

/** Drawn on the inside of a larger ball behind the Earth: how close a line of sight comes to the ground decides how blue it is. */
export const AIR_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vAt;
uniform vec3 sun;
uniform vec3 eye;
void main() {
  vec3 look = normalize(vAt - eye);
  vec3 nearest = eye - look * dot(eye, look);
  float height = max(length(nearest) - 1.0, 0.0);
  float day = smoothstep(-0.30, 0.45, dot(normalize(nearest), sun));
  float glow = exp(-height * 34.0);
  vec3 colour = mix(vec3(0.10, 0.34, 0.95), vec3(0.45, 0.74, 1.0), exp(-height * 90.0));
  gl_FragColor = vec4(colour * glow * day * 0.95, 1.0);
}
`;
