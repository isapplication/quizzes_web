/** IStopia: the fronts of the main street's buildings (K to 2). x runs from the middle of the building, y up from the ground. */
import type { DrawingName } from "@/lib/classTown";
import { C, tone } from "./townShapes";

const block = (x: number, y: number, w: number, h: number, c: string, t = 0, rx = 0) =>
  `<rect x="${x}" y="${-y - h}" width="${w}" height="${h}" rx="${rx}" style="fill:${tone(c, t)}"/>`;
const shape = (list: number[][], c: string, t = 0) =>
  `<polygon points="${list.map(([x, y]) => x + "," + -y).join(" ")}" style="fill:${tone(c, t)}"/>`;
export const ball = (x: number, y: number, q: number, c: string, t = 0) => `<circle cx="${x}" cy="${-y}" r="${q}" style="fill:${tone(c, t)}"/>`;
const windows = (x: number, y: number, w: number, h: number, n: number) =>
  Array.from({ length: n }, (_, i) => block(x + i * (w / n) + 2, y, w / n - 5, h, C.lit, 0, 2)).join("");
export const FRONT: Record<DrawingName, () => string> = {
  observatory: () =>
    block(-46, 0, 92, 66, C.wall) +
    `<path d="M-46 -72a46 46 0 0 1 92 0Z" style="fill:var(--pc)"/>` +
    shape(
      [
        [4, 86],
        [16, 80],
        [44, 136],
        [30, 142],
      ],
      C.navy,
    ) +
    block(-50, 64, 100, 9, C.navy) +
    windows(-38, 26, 76, 24, 3),
  clockTower: () =>
    block(-26, 0, 52, 150, C.wall) +
    shape(
      [
        [-34, 150],
        [34, 150],
        [0, 200],
      ],
      C.red,
    ) +
    ball(0, 122, 20, C.navy) +
    ball(0, 122, 16, C.white) +
    `<path d="M0 -122v-11M0 -122h8" stroke="var(--sc)" stroke-width="3" stroke-linecap="round"/>` +
    windows(-18, 58, 36, 30, 2) +
    block(-10, 0, 20, 32, C.wood, 0, 4),
  library: () =>
    block(-54, 0, 108, 84, C.wall) +
    shape(
      [
        [-62, 84],
        [62, 84],
        [0, 122],
      ],
      C.navy,
    ) +
    [-46, -22, 2, 26].map((x) => block(x + 2, 8, 12, 76, C.white)).join("") +
    block(-58, 0, 116, 8, C.stone) +
    block(-9, 8, 18, 36, C.wood),
  signalLab: () =>
    block(-46, 0, 92, 60, C.navy) +
    block(-30, 60, 60, 46, C.blue) +
    windows(-40, 22, 80, 22, 5) +
    windows(-24, 72, 48, 22, 3) +
    block(-2, 106, 4, 46, C.navy) +
    block(-14, 122, 28, 3, C.navy) +
    block(-10, 136, 20, 3, C.navy) +
    ball(0, 156, 6, C.red),
  theatre: () =>
    block(-52, 0, 104, 72, C.wall) +
    `<path d="M-52 -72q52 -62 104 0Z" style="fill:var(--danger)"/>` +
    Array.from({ length: 8 }, (_, i) =>
      shape(
        [
          [-52 + i * 13, 52],
          [-39 + i * 13, 52],
          [-37 + i * 13, 36],
          [-54 + i * 13, 36],
        ],
        i % 2 ? C.white : C.red,
      ),
    ).join("") +
    [-36, -11, 14].map((x) => block(x, 0, 22, 32, C.wood, 0, 3)).join(""),
  townHall: () =>
    block(-54, 0, 108, 64, C.wall) +
    block(-20, 64, 40, 24, C.white) +
    `<path d="M-24 -88a24 28 0 0 1 48 0Z" style="fill:var(--success)"/>` +
    block(-1.5, 114, 3, 26, C.navy) +
    shape(
      [
        [1, 140],
        [22, 134],
        [1, 126],
      ],
      C.red,
    ) +
    windows(-48, 24, 34, 24, 2) +
    windows(16, 24, 34, 24, 2) +
    block(-9, 0, 18, 36, C.wood),
  market: () =>
    [-56, 2]
      .map(
        (x, k) =>
          block(x + 2, 0, 50, 28, C.wood) +
          block(x + 4, 28, 3, 34, C.navy) +
          block(x + 47, 28, 3, 34, C.navy) +
          Array.from({ length: 6 }, (_, i) =>
            shape(
              [
                [x + i * 9, 78],
                [x + 9 + i * 9, 78],
                [x + 9 + i * 9, 56],
                [x + i * 9, 56],
              ],
              i % 2 ? C.white : [C.blue, C.amber][k],
            ),
          ).join("") +
          [10, 22, 34, 44].map((d, i) => ball(x + d, 32, 5, [C.red, C.amber, C.green, C.red][i])).join(""),
      )
      .join(""),
  lighthouse: () =>
    [0, 1, 2, 3, 4]
      .map((i) =>
        shape(
          [
            [-28 + i * 2.6, i * 28],
            [28 - i * 2.6, i * 28],
            [25.4 - i * 2.6, i * 28 + 28],
            [-25.4 + i * 2.6, i * 28 + 28],
          ],
          i % 2 ? C.white : C.red,
        ),
      )
      .join("") +
    block(-22, 140, 44, 6, C.navy) +
    block(-11, 146, 22, 20, C.lit) +
    shape(
      [
        [-16, 166],
        [16, 166],
        [0, 184],
      ],
      C.navy,
    ),
  sportsGround: () =>
    block(-58, 0, 116, 12, C.green) +
    block(-50, 12, 100, 18, C.blue) +
    block(-42, 30, 84, 14, C.blue, 25) +
    block(-34, 44, 68, 12, C.blue, 45) +
    [-52, 48]
      .map(
        (x, i) =>
          block(x, 12, 4, 92, C.navy) +
          shape(
            [
              [x + 4, 104],
              [x + 26, 96],
              [x + 4, 88],
            ],
            i ? C.red : C.amber,
          ),
      )
      .join(""),
  welcomeHouses: () =>
    ([
      [-58, 62, C.amber, C.red],
      [-20, 84, C.blue, C.navy],
      [18, 58, C.green, C.amber],
    ] as [number, number, string, string][])
      .map(
        ([x, h, c, roof]) =>
          block(x, 0, 38, h, c, 50) +
          shape(
            [
              [x - 3, h],
              [x + 41, h],
              [x + 19, h + 30],
            ],
            roof,
          ) +
          block(x + 13, 0, 13, 26, C.white, 0, 3) +
          block(x + 12, 36, 15, 14, C.lit, 0, 2),
      )
      .join(""),
  workshop: () =>
    block(-54, 0, 108, 56, C.wall) +
    [-54, -18, 18]
      .map((x) =>
        shape(
          [
            [x, 56],
            [x + 36, 56],
            [x, 86],
          ],
          C.red,
        ),
      )
      .join("") +
    block(36, 56, 12, 66, C.navy) +
    block(-44, 0, 34, 36, C.navy, 0, 2) +
    windows(0, 18, 48, 20, 3),
};
