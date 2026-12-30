/** IStopia: the things a class votes into its town square, around the point ({@code x}, {@code y}) they stand on. */
import type { TownExtra } from "@/lib/classTown";
import { at, box, C, disc, dome, drum, flat, gable, line, onLeft, poly, tone, winL } from "./townShapes";

const post = (x: number, y: number, from: number, to: number, c: string = C.wood, width = 2) => line([at(x, y, from), at(x, y, to)], c, width);
const dot = ([x, y]: number[], r: number, c: string) => `<circle cx="${x}" cy="${y}" r="${r}" style="fill:${c}"/>`;

function fountain(x: number, y: number): string {
  const [cx, cy] = at(x, y, 0.75);
  const jets = [-1, 0, 1].map((i) => `<path d="M${cx} ${cy}q${i * 9} -20 ${i * 19} 10" fill="none" style="stroke:${C.water}" stroke-width="2.6" stroke-linecap="round"/>`);
  return drum(x, y, 0.62, 0, 0.2, C.stone) + disc(x, y, 0.2, 0.52, C.water) + drum(x, y, 0.12, 0.2, 0.5, C.white) + drum(x, y, 0.3, 0.62, 0.08, C.stone) + jets.join("");
}

function bandstand(x: number, y: number): string {
  const posts = [[-0.45, 0.1], [0.1, -0.45], [0.45, -0.05], [-0.05, 0.45]].map(([a, b]) => post(x + a, y + b, 0.16, 0.95, C.navy, 2.2));
  return drum(x, y, 0.65, 0, 0.16, C.white) + posts.join("") + drum(x, y, 0.7, 0.95, 0.1, C.red) + dome(x, y, 0.66, 1.05, C.red, 0.6);
}

function storyTree(x: number, y: number): string {
  const [bx, by] = at(x, y);
  const crown = [[-16, -34, 17], [15, -36, 18], [0, -52, 20], [-2, -36, 16]].map(([a, b, r], i) => dot([bx + a, by + b], r, tone(i === 2 ? C.leaf2 : C.leaf, i * 5)));
  const lights = [[-14, -30], [10, -44], [2, -60], [18, -30]].map(([a, b]) => dot([bx + a, by + b], 2.6, C.lit));
  return `<ellipse cx="${bx + 8}" cy="${by + 2}" rx="34" ry="13" fill="black" opacity="0.13"/><path d="M${bx - 6} ${by}q3 -16 -1 -30h14q-4 14 1 30Z" style="fill:${C.wood}"/>` + crown.join("") + lights.join("");
}

function flowerBeds(x: number, y: number): string {
  const flowers = [C.red, C.amber, C.white, C.blue, C.red, C.amber].map((c, i) => dot(at(x - 0.28 + (i % 3) * 0.28, y - 0.13 + Math.floor(i / 3) * 0.28, 0.26), 3, c));
  return box(x - 0.45, y - 0.32, 0.9, 0.64, 0, 0.12, C.wood, C.leaf) + flowers.join("");
}

function picnicTable(x: number, y: number): string {
  return box(x - 0.36, y - 0.46, 0.72, 0.14, 0, 0.14, C.wood) + box(x - 0.28, y - 0.12, 0.56, 0.24, 0, 0.26, C.wood)
    + box(x - 0.42, y - 0.22, 0.84, 0.44, 0.26, 0.06, C.red) + flat(x - 0.12, y - 0.22, 0.24, 0.44, 0.32, C.white) + box(x - 0.36, y + 0.36, 0.72, 0.14, 0, 0.14, C.wood);
}

function birdHouse(x: number, y: number): string {
  return post(x, y, 0, 0.6, C.wood, 3) + box(x - 0.17, y - 0.17, 0.34, 0.34, 0.6, 0.34, C.amber) + gable(x - 0.22, y - 0.22, 0.44, 0.44, 0.94, 0.24, C.blue, C.amber) + dot(at(x, y + 0.17, 0.78), 2.8, C.navy);
}

function slide(x: number, y: number): string {
  const [top, end] = [x - 0.12, x + 0.55];
  return box(x - 0.45, y - 0.17, 0.33, 0.34, 0, 0.72, C.amber) + poly([at(top, y - 0.16, 0.7), at(end, y - 0.16, 0.08), at(end, y + 0.16, 0.08), at(top, y + 0.16, 0.7)], C.blue, 25)
    + poly([at(top, y + 0.16, 0.8), at(end, y + 0.16, 0.18), at(end, y + 0.16, 0), at(top, y + 0.16, 0.6)], C.blue) + post(x - 0.45, y + 0.17, 0.72, 1, C.navy) + post(x - 0.12, y + 0.17, 0.72, 1, C.navy);
}

function swings(x: number, y: number): string {
  const frame = (a: number) => line([at(x + a, y - 0.26), at(x + a, y, 1), at(x + a, y + 0.26)], C.red, 2.6);
  const seat = (a: number) => post(x + a - 0.07, y, 0.3, 1, C.navy, 1) + post(x + a + 0.07, y, 0.3, 1, C.navy, 1) + box(x + a - 0.1, y - 0.06, 0.2, 0.12, 0.26, 0.04, C.amber);
  return frame(-0.46) + seat(-0.2) + seat(0.2) + line([at(x - 0.46, y, 1), at(x + 0.46, y, 1)], C.red, 2.6) + frame(0.46);
}

function sandpit(x: number, y: number): string {
  return box(x - 0.44, y - 0.44, 0.88, 0.88, 0, 0.1, C.wood) + flat(x - 0.36, y - 0.36, 0.72, 0.72, 0.1, C.lit, 20)
    + dome(x - 0.1, y - 0.08, 0.17, 0.1, C.lit, 0.6) + drum(x + 0.18, y + 0.14, 0.08, 0.1, 0.16, C.red, 0.1);
}

function iceCreamCart(x: number, y: number): string {
  const wheel = (a: number) => dot(at(x + a, y + 0.22, 0.12), 4.4, C.navy) + dot(at(x + a, y + 0.22, 0.12), 1.8, C.white);
  return box(x - 0.34, y - 0.2, 0.68, 0.4, 0.12, 0.36, C.white) + onLeft(x - 0.34, y + 0.2, 0.26, 0.68, 0.1, C.red) + wheel(-0.2) + wheel(0.2)
    + post(x, y, 0.48, 1.05, C.wood) + drum(x, y, 0.42, 0.9, 0.24, C.red, 0.03);
}

function lemonadeStand(x: number, y: number): string {
  return post(x - 0.34, y - 0.16, 0, 0.85) + box(x - 0.38, y - 0.16, 0.76, 0.36, 0, 0.36, C.amber) + drum(x + 0.12, y + 0.02, 0.07, 0.36, 0.17, C.lit) + drum(x - 0.12, y + 0.05, 0.04, 0.36, 0.09, C.white)
    + post(x - 0.36, y + 0.2, 0, 0.85) + post(x + 0.36, y + 0.2, 0, 0.85) + gable(x - 0.44, y - 0.26, 0.88, 0.56, 0.85, 0.2, C.green, C.white);
}

function bookSwapBox(x: number, y: number): string {
  return post(x, y, 0, 0.4, C.wood, 4) + box(x - 0.26, y - 0.17, 0.52, 0.34, 0.4, 0.36, C.blue) + onLeft(x - 0.2, y + 0.17, 0.45, 0.4, 0.25, C.white)
    + winL(x - 0.2, y + 0.17, 0.46, 0.4, 0.2, 4, C.red) + gable(x - 0.31, y - 0.22, 0.62, 0.44, 0.76, 0.2, C.navy, C.blue);
}

function statue(x: number, y: number): string {
  const [cx, cy] = at(x, y, 1.02);
  const star = Array.from({ length: 10 }, (_, i) => {
    const reach = i % 2 ? 5 : 12, turn = (i * Math.PI) / 5 - Math.PI / 2;
    return `${(cx + reach * Math.cos(turn)).toFixed(1)},${(cy + reach * Math.sin(turn)).toFixed(1)}`;
  });
  return box(x - 0.34, y - 0.34, 0.68, 0.68, 0, 0.14, C.stone) + box(x - 0.2, y - 0.2, 0.4, 0.4, 0.14, 0.4, C.white) + `<polygon points="${star.join(" ")}" style="fill:${C.amber};stroke:${tone(C.amber, -25)}" stroke-linejoin="round"/>`;
}

function sundial(x: number, y: number): string {
  return drum(x, y, 0.44, 0, 0.12, C.stone) + drum(x, y, 0.2, 0.12, 0.3, C.wall) + drum(x, y, 0.36, 0.42, 0.06, C.white)
    + [[-0.26, 0], [0, -0.26], [0.26, 0], [0, 0.26]].map(([a, b]) => dot(at(x + a, y + b, 0.48), 1.5, C.red)).join("")
    + line([at(x, y, 0.48), at(x + 0.2, y + 0.06, 0.48)], tone(C.stone, -30), 2) + line([at(x, y, 0.48), at(x - 0.1, y - 0.1, 0.92)], C.navy, 3);
}

function bigKite(x: number, y: number): string {
  const [kx, ky] = at(x + 0.25, y - 0.25, 1.75), [px, py] = at(x, y, 0.3);
  return drum(x, y, 0.16, 0, 0.3, C.wood) + `<path d="M${px} ${py}Q${px - 2} ${ky + 34} ${kx} ${ky + 15}" fill="none" stroke="var(--sc)" stroke-width="1"/>`
    + `<path d="M${kx} ${ky - 16}l12 14l-12 18Z" style="fill:${C.amber}"/><path d="M${kx} ${ky - 16}l-12 14l12 18Z" style="fill:${C.red}"/><path d="M${kx} ${ky + 16}q7 5 0 10t0 9" fill="none" style="stroke:${C.blue}" stroke-width="2.4" stroke-linecap="round"/>`;
}

export const DRAW_EXTRA: Record<TownExtra, (x: number, y: number) => string> = {
  FOUNTAIN: fountain, BANDSTAND: bandstand, STORY_TREE: storyTree,
  FLOWER_BEDS: flowerBeds, PICNIC_TABLE: picnicTable, BIRD_HOUSE: birdHouse,
  SLIDE: slide, SWINGS: swings, SANDPIT: sandpit,
  ICE_CREAM_CART: iceCreamCart, LEMONADE_STAND: lemonadeStand, BOOK_SWAP_BOX: bookSwapBox,
  STATUE: statue, SUNDIAL: sundial, BIG_KITE: bigKite,
};
