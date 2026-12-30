/** IStopia: the buildings of the town map, from an empty plot to a finished building with its lights on. */
import type { DrawingName } from "@/lib/classTown";
import { at, box, C, disc, dome, drum, flag, flat, gable, line, onLeft, onRight, peak, poly, shade, tone, winL, winR } from "./townShapes";

/** Each building on its own 3 by 3 plot, corner at (x, y). {@code s} is its stage: 2 (first rooms), 3 (built) or 4 (shining). */
const DRAW: Record<DrawingName, (x: number, y: number, s: number) => string> = {
  observatory(x, y, s) {
    const lit = s === 4 ? C.lit : C.glass;
    return (
      shade(x + 0.5, y + 0.6, 2, 1.9, 1) +
      (s > 2 ? box(x + 0.15, y + 1.2, 1, 1.2, 0, 0.8, C.wall, C.blue) + winL(x + 0.15, y + 2.4, 0.25, 1, 0.32, 2, lit) : "") +
      drum(x + 1.75, y + 1.35, 0.82, 0, s === 2 ? 0.8 : 1.5, C.wall) +
      winR(x + 2.4, y + 1.5, 0.35, 0.6, 0.4, 1, lit) +
      (s === 2
        ? ""
        : drum(x + 1.75, y + 1.35, 0.88, 1.5, 0.16, C.navy) +
          dome(x + 1.75, y + 1.35, 0.8, 1.66, C.blue) +
          line([at(x + 1.75, y + 1.7, 2.1), at(x + 1.95, y + 2.05, 3.05)], C.navy, 8) +
          line([at(x + 1.88, y + 1.93, 2.72), at(x + 1.97, y + 2.09, 3.15)], C.amber, 9)) +
      (s === 4 ? flag(x + 0.3, y + 1.35, 0.8, C.amber) : "")
    );
  },
  clockTower(x, y, s) {
    const lit = s === 4 ? C.lit : C.glass,
      tall = s === 2 ? 1.5 : 3.1;
    const face = (side: boolean) => {
      const z = tall - 0.55,
        r = 0.38,
        ring = [];
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        ring.push(side ? at(x + 2.05, y + 1.25 + Math.cos(a) * r, z + Math.sin(a) * r) : at(x + 1.4 + Math.cos(a) * r, y + 1.9, z + Math.sin(a) * r));
      }
      const mid = side ? at(x + 2.05, y + 1.25, z) : at(x + 1.4, y + 1.9, z);
      const hand = (dx: number, dz: number) => (side ? at(x + 2.05, y + 1.25 - dx, z + dz) : at(x + 1.4 + dx, y + 1.9, z + dz));
      return (
        poly(ring, s === 4 ? C.lit : C.white, 0, `stroke-width="2" stroke="var(--sc)"`) + line([hand(0, 0.28), mid, hand(0.18, 0.06)], C.navy, 2)
      );
    };
    return (
      shade(x + 0.7, y + 0.6, 1.4, 1.3, 1.6) +
      (s > 2 ? box(x + 0.3, y + 1.3, 0.8, 1.2, 0, 0.8, C.wall, C.red) + gable(x + 0.3, y + 1.3, 0.8, 1.2, 0.8, 0.5, C.red) : "") +
      box(x + 0.75, y + 0.6, 1.3, 1.3, 0, tall, C.wall) +
      onLeft(x + 1.15, y + 1.9, 0, 0.5, 0.62, C.wood) +
      (s > 2
        ? winL(x + 0.85, y + 1.9, 1.15, 1.1, 0.5, 2, lit) + winR(x + 2.05, y + 0.7, 1.15, 1.1, 0.5, 2, lit) + face(false) + face(true)
        : winR(x + 2.05, y + 0.7, 0.5, 1.1, 0.5, 2, lit)) +
      (s > 2 ? box(x + 0.65, y + 0.5, 1.5, 1.5, tall, 0.14, C.navy) + peak(x + 0.65, y + 0.5, 1.5, 1.5, tall + 0.14, 1.05, C.red) : "") +
      (s === 4 ? flag(x + 1.4, y + 1.25, tall + 1.15, C.amber, 0.6) : "")
    );
  },
  library(x, y, s) {
    const lit = s === 4 ? C.lit : C.glass,
      h = s === 2 ? 0.8 : 1.35;
    let cols = "";
    for (let i = 0; i < 5; i++) cols += onLeft(x + 0.32 + i * 0.5, y + 2.42, 0.1, 0.2, h - 0.1, C.white, i % 2 ? -4 : 0);
    return (
      shade(x + 0.2, y + 0.5, 2.5, 1.9, 0.8) +
      box(x + 0.1, y + 0.6, 2.75, 2.1, 0, 0.1, C.stone) +
      box(x + 0.25, y + 0.6, 2.45, 1.65, 0.1, h - 0.1, C.wall) +
      winR(x + 2.7, y + 0.7, 0.35, 1.4, h * 0.45, 3, lit) +
      onLeft(x + 1.2, y + 2.26, 0.1, 0.55, 0.75, C.wood) +
      (s > 2 ? winL(x + 0.3, y + 2.26, 0.35, 2.3, 0.62, 5, lit) : "") +
      (s > 2 ? cols : "") +
      (s > 2 ? gable(x + 0.15, y + 0.5, 2.65, 2, h, 0.8, C.navy) : flat(x + 0.15, y + 0.5, 2.65, 1.85, h, C.navy, 25)) +
      (s === 4
        ? [0, 1, 2].map((i) => box(x + 2.25, y + 2.35, 0.5, 0.42, 0.1 + i * 0.14, 0.13, [C.red, C.blue, C.amber][i])).join("") +
          flag(x + 0.2, y + 1.5, h + 0.8, C.red, 0.6)
        : "")
    );
  },
  signalLab(x, y, s) {
    const lit = s === 4 ? C.lit : C.white;
    return (
      shade(x + 0.4, y + 0.5, 2.2, 1.9, 0.9) +
      box(x + 0.3, y + 0.5, 2.2, 1.9, 0, 0.9, C.navy, C.navy) +
      winL(x + 0.4, y + 2.4, 0.28, 2, 0.36, 6, s > 2 ? C.water : C.stone) +
      winR(x + 2.5, y + 0.6, 0.28, 1.7, 0.36, 5, s > 2 ? C.water : C.stone) +
      (s > 2
        ? box(x + 0.6, y + 0.7, 1.4, 1.2, 0.9, 0.9, C.blue, C.blue) +
          winL(x + 0.65, y + 1.9, 1.12, 1.3, 0.42, 4, lit) +
          winR(x + 2, y + 0.75, 1.12, 1.1, 0.42, 3, lit) +
          line([at(x + 1.3, y + 1.3, 1.8), at(x + 1.3, y + 1.3, 3)], C.navy, 3) +
          [0.2, 0.5, 0.8].map((z) => line([at(x + 1.05, y + 1.3, 1.95 + z), at(x + 1.55, y + 1.3, 1.95 + z)], C.navy, 1.8)).join("") +
          disc(x + 1.3, y + 1.3, 3.05, 0.1, C.red)
        : "") +
      (s === 4 ? line([at(x + 2.2, y + 2.05, 0.9), at(x + 2.2, y + 2.05, 1.35)], C.stone, 3) + dome(x + 2.2, y + 2.05, 0.3, 1.35, C.white, 0.7) : "")
    );
  },
  theatre(x, y, s) {
    const lit = s === 4 ? C.lit : C.glass;
    let stripes = "";
    for (let i = 0; i < 8; i++)
      stripes += poly(
        [
          at(x + 0.4 + i * 0.275, y + 2.3, 0.78),
          at(x + 0.4 + (i + 1) * 0.275, y + 2.3, 0.78),
          at(x + 0.4 + (i + 1) * 0.275, y + 2.62, 0.56),
          at(x + 0.4 + i * 0.275, y + 2.62, 0.56),
        ],
        i % 2 ? C.white : C.red,
      );
    return (
      shade(x + 0.3, y + 0.5, 2.4, 1.9, 0.9) +
      box(x + 0.3, y + 0.5, 2.3, 1.8, 0, s === 2 ? 0.8 : 1.25, C.wall, C.red) +
      [0, 1, 2].map((i) => onLeft(x + 0.65 + i * 0.62, y + 2.3, 0, 0.38, 0.55, C.wood)).join("") +
      (s > 2 ? winR(x + 2.6, y + 0.6, 0.5, 1.6, 0.45, 3, lit) : "") +
      (s > 2 ? drum(x + 1.45, y + 1.35, 0.85, 1.25, 0.35, C.red) + dome(x + 1.45, y + 1.35, 0.85, 1.6, C.red, 0.55) + stripes : "") +
      (s === 4
        ? [0, 1, 2, 3, 4, 5, 6]
            .map((i) => {
              const [cx, cy] = at(x + 0.5 + i * 0.34, y + 2.3, 1.02);
              return `<circle cx="${cx}" cy="${cy}" r="2.4" style="fill:var(--lit)"/>`;
            })
            .join("") + flag(x + 1.45, y + 1.35, 2.35, C.amber, 0.7)
        : "")
    );
  },
  townHall(x, y, s) {
    const lit = s === 4 ? C.lit : C.glass,
      h = s === 2 ? 0.75 : 1.15;
    return (
      shade(x + 0.3, y + 0.5, 2.3, 1.9, 0.8) +
      box(x + 0.25, y + 0.55, 2.4, 1.8, 0, h, C.wall, C.stone) +
      winL(x + 0.35, y + 2.35, 0.35, 2.2, 0.45, 5, lit) +
      winR(x + 2.65, y + 0.65, 0.35, 1.6, 0.45, 3, lit) +
      onLeft(x + 1.2, y + 2.36, 0, 0.5, 0.62, C.wood) +
      (s > 2 ? drum(x + 1.45, y + 1.45, 0.5, h, 0.5, C.white) + dome(x + 1.45, y + 1.45, 0.55, h + 0.5, C.green, 1) : "") +
      (s === 4
        ? flag(x + 1.45, y + 1.45, h + 1.6, C.red, 0.55) + flag(x + 0.4, y + 2.2, h, C.blue, 0.6) + flag(x + 2.5, y + 2.2, h, C.amber, 0.6)
        : "")
    );
  },
  market(x, y, s) {
    const stall = (sx: number, sy: number, c: string) => {
      let roof = "";
      for (let i = 0; i < 5; i++)
        roof += poly(
          [at(sx + i * 0.2, sy, 0.95), at(sx + (i + 1) * 0.2, sy, 0.95), at(sx + (i + 1) * 0.2, sy + 0.85, 0.66), at(sx + i * 0.2, sy + 0.85, 0.66)],
          i % 2 ? C.white : c,
        );
      return (
        shade(sx, sy, 1, 0.7, 0.3) +
        box(sx + 0.05, sy + 0.1, 0.9, 0.55, 0, 0.36, C.wood) +
        [0, 1, 2, 3]
          .map((i) => {
            const [cx, cy] = at(sx + 0.2 + i * 0.2, sy + 0.5, 0.42);
            return `<circle cx="${cx}" cy="${cy}" r="2.6" style="fill:${[C.red, C.amber, C.green, C.red][i]}"/>`;
          })
          .join("") +
        line([at(sx + 0.03, sy + 0.8, 0), at(sx + 0.03, sy + 0.8, 0.68)], C.navy, 1.8) +
        line([at(sx + 0.97, sy + 0.8, 0), at(sx + 0.97, sy + 0.8, 0.68)], C.navy, 1.8) +
        roof
      );
    };
    return (
      stall(x + 0.3, y + 0.3, C.blue) +
      (s > 2 ? stall(x + 1.65, y + 0.3, C.red) + stall(x + 0.3, y + 1.6, C.amber) : "") +
      (s === 4 ? stall(x + 1.65, y + 1.6, C.green) : "")
    );
  },
  lighthouse(x, y, s) {
    const tall = s === 2 ? 1.1 : 2.5,
      r = 0.62,
      cut = [0, 0.2, 0.4, 0.6, 0.8].map((f) => f * tall);
    return (
      shade(x + 0.9, y + 0.7, 1.2, 1.2, 1.5) +
      (s > 2
        ? box(x + 0.2, y + 1.55, 1.05, 0.95, 0, 0.55, C.wall) +
          gable(x + 0.2, y + 1.55, 1.05, 0.95, 0.55, 0.45, C.blue) +
          onLeft(x + 0.55, y + 2.5, 0, 0.25, 0.38, C.wood)
        : "") +
      drum(x + 1.75, y + 1.2, 0.8, 0, 0.18, C.stone) +
      cut.map((z, i) => drum(x + 1.75, y + 1.2, r - z * 0.09, 0.18 + z, tall / 5, i % 2 ? C.white : C.red, r - (z + tall / 5) * 0.09)).join("") +
      (s > 2
        ? drum(x + 1.75, y + 1.2, 0.5, 0.18 + tall, 0.1, C.navy) +
          drum(x + 1.75, y + 1.2, 0.28, 0.28 + tall, 0.42, s === 4 ? C.lit : C.water) +
          dome(x + 1.75, y + 1.2, 0.34, 0.7 + tall, C.navy, 0.9)
        : "") +
      (s === 4
        ? `<g opacity="0.45">${poly([at(x + 1.75, y + 1.2, 0.6 + tall), at(x + 4.4, y - 0.6, 1.4 + tall), at(x + 4.7, y - 0.3, 0.4 + tall)], C.lit)}</g>`
        : "")
    );
  },
  sportsGround(x, y, s) {
    const oval = (r: number, c: string, t: number) => {
      const [cx, cy] = at(x + 1.5, y + 1.5);
      return `<ellipse cx="${cx}" cy="${cy}" rx="${r * 50}" ry="${r * 25}" style="fill:${tone(c, t)}"/>`;
    };
    const goal = (gx: number) => line([at(gx, y + 1.2), at(gx, y + 1.2, 0.4), at(gx, y + 1.8, 0.4), at(gx, y + 1.8)], C.white, 2.4);
    return (
      oval(1.12, C.red, 18) +
      oval(0.98, C.white, 0) +
      oval(0.95, C.red, 18) +
      oval(0.76, C.green, 12) +
      (s > 2
        ? line([at(x + 1.5, y + 0.75), at(x + 1.5, y + 2.25)], C.white, 1.8) +
          `<ellipse cx="${at(x + 1.5, y + 1.5)[0]}" cy="${at(x + 1.5, y + 1.5)[1]}" rx="11" ry="5.5" fill="none" stroke="white" stroke-width="1.8"/>` +
          goal(x + 0.65) +
          goal(x + 2.35)
        : "") +
      (s > 2
        ? [0, 1, 2]
            .map((i) => box(x + 0.35, y + 0.05 + (2 - i) * 0.001 + (2 - i) * -0.16, 2.3, 0.18, 0, 0.55 - i * 0.17, [C.blue, C.blue, C.blue][i]))
            .join("")
        : "") +
      (s === 4
        ? [
            [0.15, 0.4],
            [2.85, 0.4],
            [0.15, 2.8],
            [2.85, 2.8],
          ]
            .map(([a, b], i) => flag(x + a, y + b, 0, [C.amber, C.red, C.blue, C.amber][i], 0.95))
            .join("")
        : "")
    );
  },
  welcomeHouses(x, y, s) {
    const house = (hx: number, hy: number, h: number, c: string, roof: string) =>
      shade(hx, hy, 0.8, 0.8, 0.5) +
      box(hx, hy, 0.8, 0.8, 0, h, c) +
      gable(hx, hy, 0.8, 0.8, h, 0.5, roof, c) +
      onLeft(hx + 0.28, hy + 0.8, 0, 0.24, 0.4, C.white) +
      (h > 0.8 ? onLeft(hx + 0.26, hy + 0.8, 0.62, 0.28, 0.24, s === 4 ? C.lit : C.white) : "") +
      onRight(hx + 0.8, hy + 0.28, 0.35, 0.26, 0.26, s === 4 ? C.lit : C.white);
    const speech = (bx: number, by: number, z: number, c: string, word: string) => {
      const [cx, cy] = at(bx, by, z);
      return `<path d="M${cx - 17} ${cy - 20}h34q5 0 5 5v11q0 5 -5 5h-13l-5 7 -3 -7h-13q-5 0 -5 -5v-11q0 -5 5 -5Z" style="fill:${c}" stroke="var(--sc)" stroke-width="1.5"/><text x="${cx}" y="${cy - 5.5}" text-anchor="middle" font-size="11" font-weight="800" style="fill:var(--sc)">${word}</text>`;
    };
    return (
      house(x + 0.25, y + 0.35, 1, tone(C.amber, 35), C.red) +
      (s > 2
        ? house(x + 1.7, y + 0.35, 0.8, tone(C.blue, 60), C.navy) +
          house(x + 0.25, y + 1.75, 0.75, tone(C.red, 62), C.blue) +
          house(x + 1.7, y + 1.75, 1, tone(C.green, 55), C.amber)
        : "") +
      (s === 4 ? speech(x + 0.9, y + 0.6, 2, C.white, "Hola") + speech(x + 2.6, y + 2, 2.1, C.white, "مرحبا") : "")
    );
  },
  workshop(x, y, s) {
    let saw = "";
    const h = s === 2 ? 0.6 : 0.9;
    for (let i = 0; i < 3; i++) {
      const a = x + 0.3 + i * 0.75;
      saw +=
        poly([at(a, y + 0.5, h), at(a + 0.75, y + 0.5, h), at(a, y + 0.5, h + 0.55)], C.red, 12) +
        poly([at(a, y + 0.5, h + 0.55), at(a + 0.75, y + 0.5, h), at(a + 0.75, y + 2.3, h), at(a, y + 2.3, h + 0.55)], C.red, 14) +
        poly([at(a, y + 2.3, h), at(a + 0.75, y + 2.3, h), at(a, y + 2.3, h + 0.55)], C.wall, -4);
    }
    return (
      shade(x + 0.3, y + 0.5, 2.25, 1.8, 0.7) +
      box(x + 0.3, y + 0.5, 2.25, 1.8, 0, h, C.wall) +
      onLeft(x + 0.55, y + 2.3, 0, 0.7, 0.55, C.navy) +
      (s > 2
        ? winL(x + 1.4, y + 2.3, 0.3, 1.1, 0.32, 3, s === 4 ? C.lit : C.glass) +
          winR(x + 2.55, y + 0.6, 0.3, 1.6, 0.32, 4, s === 4 ? C.lit : C.glass) +
          saw +
          drum(x + 2.2, y + 0.8, 0.16, h, 1.2, C.navy)
        : "")
    );
  },
};
/** Before there is a building: a sign on an empty plot (stage 0), or foundations with scaffolding (stage 1). */
function siteWork(x: number, y: number, s: number) {
  if (s === 0) {
    const [px, py] = at(x + 1.5, y + 1.6);
    return `<rect x="${px - 1.5}" y="${py - 16}" width="3" height="18" style="fill:var(--wood)"/><rect x="${px - 14}" y="${py - 26}" width="28" height="13" rx="2" style="fill:white" stroke="var(--sc)" stroke-width="1.4"/><path d="M${px - 8} ${py - 19.5}h16" stroke="var(--sc)" stroke-width="2.4" stroke-dasharray="3 3"/>`;
  }
  let poles = "";
  for (const [a, b] of [
    [0.5, 2.3],
    [1.5, 2.3],
    [2.5, 2.3],
    [2.5, 1.4],
    [2.5, 0.6],
  ])
    poles += line([at(x + a, y + b, 0.15), at(x + a, y + b, 1)], C.wood, 2.4);
  return (
    box(x + 0.4, y + 0.5, 2.2, 1.9, 0, 0.15, C.stone) +
    onLeft(x + 0.5, y + 2.3, 0.15, 0.9, 0.32, C.wall) +
    onRight(x + 2.5, y + 0.6, 0.15, 0.8, 0.32, C.wall) +
    poles +
    line([at(x + 0.5, y + 2.3, 0.62), at(x + 2.5, y + 2.3, 0.62), at(x + 2.5, y + 0.6, 0.62)], C.wood, 2.4) +
    box(x + 0.9, y + 1, 0.5, 0.4, 0.15, 0.25, C.amber)
  );
}

export const drawBuilding = (name: DrawingName, x: number, y: number, stage: number) => (stage < 2 ? siteWork(x, y, stage) : DRAW[name](x, y, stage));
