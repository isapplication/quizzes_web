/** IStopia: the solid shapes every building is made of, seen from above. Each returns SVG markup made only of our own numbers and colours. */

const HALF_WIDTH = 26,
  HALF_DEPTH = 13,
  HEIGHT = 25;
type Point = [number, number];

/** Where the ground's corner (0, 0) sits in the picture. Each picture sets it before it draws; drawing never pauses. */
const origin = { x: 0, y: 0 };
export function drawFrom(x: number, y: number): void {
  origin.x = x;
  origin.y = y;
}

/** A place on the ground ({@code x} right and down, {@code y} left and down), {@code z} above it, as a point in the picture. */
export const at = (x: number, y: number, z = 0): Point => [origin.x + (x - y) * HALF_WIDTH, origin.y + (x + y) * HALF_DEPTH - z * HEIGHT];
const points = (list: Point[]) => list.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ");
/** A colour made lighter ({@code t} above 0) or darker (below 0), in percent. */
export const tone = (c: string, t: number) => (t === 0 ? c : `color-mix(in oklab, ${c}, ${t > 0 ? "white" : "black"} ${Math.abs(t)}%)`);
export const poly = (list: Point[], c: string, t = 0, more = "") => `<polygon points="${points(list)}" style="fill:${tone(c, t)}" ${more}/>`;
/** The town's colours: theme variables, some mixed in class-town.css. */
export const C = {
  blue: "var(--pc)",
  navy: "var(--sc)",
  green: "var(--success)",
  amber: "var(--warning)",
  red: "var(--danger)",
  wall: "var(--wall)",
  stone: "var(--stone)",
  glass: "var(--glass)",
  lit: "var(--lit)",
  wood: "var(--wood)",
  white: "white",
  leaf: "var(--leaf)",
  leaf2: "var(--leaf-2)",
  water: "var(--water)",
  grass: "var(--grass)",
  road: "var(--road)",
};

/* A wall facing left, a wall facing right, and flat ground or roof. */
export const onLeft = (x: number, y: number, z: number, w: number, h: number, c: string, t = 0) =>
  poly([at(x, y, z), at(x + w, y, z), at(x + w, y, z + h), at(x, y, z + h)], c, t);
export const onRight = (x: number, y: number, z: number, d: number, h: number, c: string, t = -14) =>
  poly([at(x, y, z), at(x, y + d, z), at(x, y + d, z + h), at(x, y, z + h)], c, t);
export const flat = (x: number, y: number, w: number, d: number, z: number, c: string, t = 0, more = "") =>
  poly([at(x, y, z), at(x + w, y, z), at(x + w, y + d, z), at(x, y + d, z)], c, t, more);
export const shade = (x: number, y: number, w: number, d: number, reach: number) =>
  `<g opacity="0.16">${poly([at(x + w, y), at(x + w + reach, y - reach * 0.1), at(x + w + reach, y + d - reach * 0.1), at(x + w, y + d), at(x, y + d)], "black")}</g>`;
export const box = (x: number, y: number, w: number, d: number, z: number, h: number, c: string, top = c) =>
  onLeft(x, y + d, z, w, h, c) + onRight(x + w, y, z, d, h, c, -16) + flat(x, y, w, d, z + h, top, 26);
export const gable = (x: number, y: number, w: number, d: number, z: number, h: number, c: string, end: string = C.wall) =>
  poly([at(x, y, z), at(x + w, y, z), at(x + w, y + d / 2, z + h), at(x, y + d / 2, z + h)], c, 20) +
  poly([at(x + w, y, z), at(x + w, y + d, z), at(x + w, y + d / 2, z + h)], end, -14) +
  poly(
    [
      at(x - 0.08, y + d + 0.1, z - 0.06),
      at(x + w + 0.08, y + d + 0.1, z - 0.06),
      at(x + w + 0.08, y + d / 2, z + h),
      at(x - 0.08, y + d / 2, z + h),
    ],
    c,
  );
export const peak = (x: number, y: number, w: number, d: number, z: number, h: number, c: string) => {
  const a = at(x + w / 2, y + d / 2, z + h);
  return poly([at(x, y + d, z), at(x + w, y + d, z), a], c) + poly([at(x + w, y, z), at(x + w, y + d, z), a], c, -22);
};
const round = (r: number): Point => [r * HALF_WIDTH * Math.SQRT2, r * HALF_DEPTH * Math.SQRT2];
export const disc = (x: number, y: number, z: number, r: number, c: string, t = 0) => {
  const [cx, cy] = at(x, y, z),
    [rx, ry] = round(r);
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" style="fill:${tone(c, t)}"/>`;
};
export function drum(x: number, y: number, r: number, z: number, h: number, c: string, topR = r) {
  const [bx, by] = at(x, y, z),
    [tx, ty] = at(x, y, z + h),
    [br, bq] = round(r),
    [tr, tq] = round(topR);
  const side = (from: number, col: string, t: number) =>
    `<path d="M${bx + from * br} ${by}A${br} ${bq} 0 0 0 ${bx + br} ${by}L${tx + tr} ${ty}A${tr} ${tq} 0 0 1 ${tx + from * tr} ${ty}Z" style="fill:${tone(col, t)}"/>`;
  return (
    side(-1, c, 0) +
    `<path d="M${bx + br * 0.25} ${by + bq * 0.968}A${br} ${bq} 0 0 0 ${bx + br} ${by}L${tx + tr} ${ty}A${tr} ${tq} 0 0 1 ${tx + tr * 0.25} ${ty + tq * 0.968}Z" style="fill:${tone(c, -16)}"/>` +
    `<ellipse cx="${tx}" cy="${ty}" rx="${tr}" ry="${tq}" style="fill:${tone(c, 26)}"/>`
  );
}
export function dome(x: number, y: number, r: number, z: number, c: string, tall = 0.95) {
  const [cx, cy] = at(x, y, z),
    [rx, ry] = round(r),
    up = rx * tall;
  return (
    `<path d="M${cx - rx} ${cy}A${rx} ${up} 0 0 1 ${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}Z" style="fill:${c}"/>` +
    `<path d="M${cx + rx * 0.1} ${cy - up}A${rx} ${up} 0 0 1 ${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx + rx * 0.35} ${cy + ry * 0.94}Q${cx + rx * 0.62} ${cy - up * 0.5} ${cx + rx * 0.1} ${cy - up}Z" style="fill:${tone(c, -18)}"/>` +
    `<ellipse cx="${cx - rx * 0.4}" cy="${cy - up * 0.55}" rx="${rx * 0.2}" ry="${up * 0.16}" fill="white" opacity="0.4" transform="rotate(-35 ${cx - rx * 0.4} ${cy - up * 0.55})"/>`
  );
}
export const line = (list: Point[], c: string, w = 2) =>
  `<polyline points="${points(list)}" fill="none" style="stroke:${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** A row of {@code n} windows on a wall facing left, or right. */
export const winL = (x: number, y: number, z: number, w: number, h: number, n: number, c: string) => {
  let s = "";
  const gap = w / n;
  for (let i = 0; i < n; i++) s += onLeft(x + gap * i + gap * 0.2, y, z, gap * 0.6, h, c);
  return s;
};
export const winR = (x: number, y: number, z: number, d: number, h: number, n: number, c: string) => {
  let s = "";
  const gap = d / n;
  for (let i = 0; i < n; i++) s += onRight(x, y + gap * i + gap * 0.2, z, gap * 0.6, h, c, -8);
  return s;
};
export const flag = (x: number, y: number, z: number, c: string, tall = 0.8) => {
  const [bx, by] = at(x, y, z),
    [tx, ty] = at(x, y, z + tall);
  return (
    line(
      [
        [bx, by],
        [tx, ty],
      ],
      C.navy,
      1.8,
    ) + `<path d="M${tx} ${ty}q6 -3 13 1l-2 4 2 4q-7 -3 -13 0Z" style="fill:${c}"/>`
  );
};
/** {@code kind}: 0 a green tree, 1 a pine, 2 a tree in the season's colour. */
export function tree(x: number, y: number, size = 1, kind = 0) {
  const [bx, by] = at(x, y),
    s = size * 9;
  const shadow = `<ellipse cx="${bx + s * 0.5}" cy="${by + 1}" rx="${s * 1.1}" ry="${s * 0.45}" fill="black" opacity="0.13"/><rect x="${bx - 1.6}" y="${by - s * 1.1}" width="3.2" height="${s * 1.1}" style="fill:${C.wood}"/>`;
  if (kind === 1)
    return (
      shadow +
      [0, 1, 2]
        .map(
          (i) =>
            `<path d="M${bx - s * (1 - i * 0.22)} ${by - s * (0.6 + i * 0.65)}L${bx} ${by - s * (1.8 + i * 0.62)}L${bx + s * (1 - i * 0.22)} ${by - s * (0.6 + i * 0.65)}Z" style="fill:${tone(C.leaf, i * 9)}"/>`,
        )
        .join("")
    );
  return (
    shadow +
    `<circle cx="${bx}" cy="${by - s * 1.75}" r="${s}" style="fill:${kind === 2 ? C.leaf2 : C.leaf}"/><circle cx="${bx - s * 0.3}" cy="${by - s * 2.1}" r="${s * 0.55}" style="fill:${tone(kind === 2 ? C.leaf2 : C.leaf, 22)}"/>`
  );
}
