/** IStopia: the whole pictures. The town map (grades 3 to 12), the main street (K to 2) and one building on its plot. */
import { type DrawingName, PLOTS, SHINING, type Town, type TownExtra } from "@/lib/classTown";
import { ball, FRONT } from "./streetFronts";
import { drawBuilding } from "./townBuildings";
import { DRAW_EXTRA } from "./townExtras";
import { at, box, C, drawFrom, flat, line, tone, tree } from "./townShapes";

export const MAP_SIZE = { width: 860, height: 560 };
export const STREET_SIZE = { width: 1470, height: 330 };

/** {@code chosen}: the subject picked out; {@code grew}: the subject whose building has just grown, which rises into place. */
export interface Marks { chosen?: string; grew?: string }

const stageIn = (town: Town, area: string) => town.buildings.find((b) => b.area === area)?.stage ?? 0;
const chosenMark = (area: string, marks: Marks) => (marks.chosen === area ? " data-on" : "");
const grewMark = (area: string, marks: Marks) => (marks.grew === area ? ' class="grew"' : "");

const pad = (x: number, y: number, stage: number) =>
  flat(x, y, 3, 3, 0, stage === 0 ? C.grass : tone(C.grass, 38), 0, `class="pad" stroke="white" stroke-width="1.5"${stage === 0 ? ' stroke-dasharray="6 5"' : ""}`);

const FIELDS = [[-7, -4, 5, 3], [19, -3, 4, 6], [19.5, 8, 5, 4], [-7.5, 5, 5, 4]];
/** Column, row and kind of each tree. More of them grow as the town does. */
const TREES = [
  [-1.2, 1.5, 1], [-1.4, 3, 1], [-2.4, 2, 1], [18, 1.6, 0], [18.4, 6, 1], [18.2, 10.5, 0], [-1.3, 7, 0], [-1.6, 9.5, 2],
  [2.5, -1.2, 1], [4.2, -1.6, 0], [6.4, -1, 2], [10.5, -1.4, 1], [12.4, -1.2, 0], [14.6, -1.3, 1], [1.4, 13.5, 0], [4.6, 13.5, 2],
  [11.5, 13.5, 0], [14.6, 13.5, 2], [17.8, 13, 1], [-3, 12, 1], [21, 14, 0], [-3.4, 6, 1], [5.4, -3.4, 1], [12.6, -3.6, 1],
];
const TREES_AT_FIRST = 6;
const BOAT_COMES_AT = 14;

function field([x, y, width, depth]: number[]): string {
  let rows = flat(x, y, width, depth, 0, C.leaf2, 45);
  for (let i = 0.5; i < width; i += 1) rows += flat(x + i, y, 0.4, depth, 0, C.leaf, 45);
  return rows;
}

function land(): string {
  const river = flat(-14, 14.2, 50, 4.4, 0, C.white) + flat(-14, 14.45, 50, 3.9, 0, C.water)
    + [[2, 15.4], [8, 17], [13, 15.6], [-3, 16.8]].map(([x, y]) => line([at(x, y), at(x + 1.3, y)], C.white, 2)).join("");
  const roads = flat(8, -24, 1, 38.2, 0, C.road) + flat(-14, 4, 44, 1, 0, C.road)
    + [0, 4, 12, 16].map((x) => flat(x, 0, 1, 13, 0, C.road)).join("") + [0, 8, 12].map((y) => flat(0, y, 17, 1, 0, C.road)).join("");
  let roadMarks = "";
  for (let i = -12; i < 28; i += 1.4) roadMarks += line([at(i, 4.5), at(i + 0.6, 4.5)], C.white, 1.4);
  const bridge = box(8, 13.6, 1, 5.4, 0.12, 0.12, C.wood);
  return `<rect width="${MAP_SIZE.width}" height="${MAP_SIZE.height}" style="fill:var(--grass)"/>` + FIELDS.map(field).join("") + river + roads + roadMarks + bridge;
}

function boat(x: number, y: number): string {
  const [bx, by] = at(x, y);
  return `<path d="M${bx - 24} ${by - 6}h48l-9 14h-30Z" style="fill:var(--danger)"/><path d="M${bx - 24} ${by - 6}h48l-2 4h-44Z" fill="white"/>`
    + `<path d="M${bx - 1} ${by - 8}v-34l22 30Z" fill="white" stroke="var(--sc)" stroke-width="1.4"/><path d="M${bx - 4} ${by - 8}v-26l-15 24Z" style="fill:var(--warning)"/>`;
}

/** The first vote's winner stands in the middle of the square; each later one takes a corner's place from its little tree. */
const SQUARE_CORNERS = [[5.55, 5.55], [7.45, 5.55], [5.55, 7.45], [7.45, 7.45]];
function square(placed: TownExtra[]): string {
  const [middle, ...corners] = placed;
  const things = SQUARE_CORNERS.map(([x, y], i) => ({ depth: x + y, markup: corners[i] ? DRAW_EXTRA[corners[i]](x, y) : tree(x, y, 0.6, 2) }));
  if (middle) things.push({ depth: 13, markup: DRAW_EXTRA[middle](6.5, 6.5) });
  return flat(5, 5, 3, 3, 0, C.stone, 40, 'stroke="white" stroke-width="1.5"') + things.sort((a, b) => a.depth - b.depth).map((thing) => thing.markup).join("");
}

export function mapMarkup(town: Town, marks: Marks = {}): string {
  drawFrom(372, 118);
  const growth = town.buildings.reduce((sum, b) => sum + b.stage, 0);
  const plots = PLOTS.map((plot) => {
    const x = 1 + plot.column * 4, y = 1 + plot.row * 4, stage = stageIn(town, plot.area);
    const garden = stage > 2 ? tree(x + 2.75, y + 2.75, 0.62, stage === SHINING ? 2 : 0) : "";
    return { depth: x + y, markup: `<g class="plot" data-area="${plot.area.replace("&", "&amp;")}"${chosenMark(plot.area, marks)}>${pad(x, y, stage)}<g${grewMark(plot.area, marks)}>${drawBuilding(plot.drawing, x, y, stage)}</g>${garden}</g>` };
  });
  const trees = TREES.slice(0, TREES_AT_FIRST + growth).map(([x, y, kind]) => ({ depth: x + y - 1.5, markup: tree(x, y, 1.15, kind) }));
  // The far ones first, so that what is nearer stands in front.
  const things = [...plots, { depth: 10, markup: square(town.placed) }, ...trees].sort((a, b) => a.depth - b.depth);
  return land() + (growth > BOAT_COMES_AT ? boat(4.6, 16.2) : "") + things.map((thing) => thing.markup).join("");
}

/** One building on its plot, for the list and for "now" and "next". */
export function plotMarkup(drawing: DrawingName, stage: number): string {
  drawFrom(100, 96);
  return `<rect x="10" width="180" height="186" style="fill:var(--grass)"/>` + pad(0, 0, stage) + drawBuilding(drawing, 0, 0, stage);
}

/** One thing to vote for, large, on a piece of the square. */
export function extraMarkup(extra: TownExtra): string {
  const big = extra === "FOUNTAIN" || extra === "BANDSTAND" || extra === "STORY_TREE";
  const size = big ? 1.8 : 2.7, middle = 135;
  drawFrom(100, 96);
  return `<rect x="10" width="180" height="186" style="fill:var(--grass)"/>` + flat(0, 0, 3, 3, 0, C.stone, 40)
    + `<g transform="translate(${100 - 100 * size} ${middle + 12 - middle * size}) scale(${size})">${DRAW_EXTRA[extra](1.5, 1.5)}</g>`;
}

const FRONT_HEIGHT = 210;

/** The main street. Each building is a pale outline that colours in from the ground up. {@code id} keeps its clip paths its own. */
export function streetMarkup(town: Town, id: string, marks: Marks = {}): string {
  const full = town.stageFrom[SHINING];
  const coloured = (area: string) => Math.min(1, (town.buildings.find((b) => b.area === area)?.perStudent ?? 0) / full) * FRONT_HEIGHT;
  const clips = PLOTS.map((plot, i) => `<clipPath id="${id}-${i}"><rect x="-66" width="132" y="${-coloured(plot.area)}" height="230"/></clipPath>`).join("");
  const clouds = [[180, 60], [560, 44], [900, 76], [1180, 46]].map(([x, y]) => `<path d="M${x} ${y}q4 -20 24 -16q12 -16 30 -2q20 -4 20 18Z" fill="white"/>`).join("");
  let roadMarks = "";
  for (let x = 10; x < STREET_SIZE.width; x += 44) roadMarks += `<rect x="${x}" y="293" width="22" height="4" fill="white"/>`;
  const ground = `<path d="M0 230Q180 140 370 210T760 200T1130 205T1470 180V330H0Z" style="fill:${tone(C.grass, 30)}"/><rect y="262" width="1470" height="68" style="fill:var(--grass)"/><rect y="280" width="1470" height="30" style="fill:var(--road)"/>`;
  const buildings = PLOTS.map((plot, i) => {
    const front = FRONT[plot.drawing]();
    return `<g class="plot" data-area="${plot.area.replace("&", "&amp;")}"${chosenMark(plot.area, marks)} transform="translate(${70 + i * 133} 268)"><rect class="pad" x="-64" y="-2" width="128" height="8" rx="4" style="fill:var(--stone)"/>`
      + `<g class="ghost">${front}</g><g clip-path="url(#${id}-${i})"><g${grewMark(plot.area, marks)}>${front}</g></g></g>`;
  }).join("");
  return `<defs>${clips}</defs><rect width="1470" height="330" style="fill:color-mix(in oklab, var(--pc) 16%, white)"/>` + ball(1330, -58, 26, C.amber, 10) + clouds + ground + roadMarks + buildings;
}
