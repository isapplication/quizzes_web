/*
 * Ways over a round Earth, for Globe Trek's drawings: points as directions from its middle, the shortest line between two
 * of them, and how far along a leg something is. Plain numbers only, so the flat map, the globe and the tests share it.
 */
import type { Outline } from "./globeLand";

/** A direction from the middle of the Earth, one long: x towards 0°, 0°; y towards the north pole; z towards 90° west. */
export type Direction = readonly [x: number, y: number, z: number];

const RADIAN = Math.PI / 180;
/** The Earth's mean radius in kilometres. */
const EARTH_KM = 6371;

export function direction(lon: number, lat: number): Direction {
  const [a, b] = [lon * RADIAN, lat * RADIAN];
  return [Math.cos(b) * Math.cos(a), Math.sin(b), -Math.cos(b) * Math.sin(a)];
}

export function lonLat([x, y, z]: Direction): [lon: number, lat: number] {
  return [Math.atan2(-z, x) / RADIAN, Math.asin(Math.max(-1, Math.min(1, y))) / RADIAN];
}

const angle = (a: Direction, b: Direction) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));

/** The point {@code part} of the way (0 to 1) along the shortest line from one direction to another. */
function between(a: Direction, b: Direction, part: number): Direction {
  const all = angle(a, b);
  if (all < 1e-9) return a;
  const [p, q] = [Math.sin((1 - part) * all) / Math.sin(all), Math.sin(part * all) / Math.sin(all)];
  return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q];
}

/** A way from place to place, through the points between them. */
export interface Way {
  points: Direction[];
  /** How far from the start each point is, as an angle; the last is the whole way. */
  reached: number[];
}

/** A bend starts at most this far before its corner, and ends as far behind it. */
const BEND = 7 * RADIAN;
const BEND_STEPS = 6;

/** A ship or a train goes round a corner in a bend, not on the spot: every corner between the first and last point is rounded. */
function rounded(points: Direction[]): Direction[] {
  return points.flatMap((corner, i) => {
    if (i === 0 || i === points.length - 1) return [corner];
    const [before, after] = [points[i - 1], points[i + 1]];
    const [long, longAfter] = [angle(before, corner), angle(corner, after)];
    const bend = Math.min(BEND, long * 0.45, longAfter * 0.45);
    const [into, out] = [between(corner, before, bend / long), between(corner, after, bend / longAfter)];
    return Array.from({ length: BEND_STEPS + 1 }, (_, k) => {
      const part = k / BEND_STEPS;
      return between(between(into, corner, part), between(corner, out, part), part);
    });
  });
}

/** {@code through}: longitude and latitude of every point, the start and the end included. */
export function wayThrough(through: Outline): Way {
  const points = rounded(through.map(([lon, lat]) => direction(lon, lat)));
  const reached = [0];
  for (let i = 1; i < points.length; i++) reached.push(reached[i - 1] + angle(points[i - 1], points[i]));
  return { points, reached };
}

export const wayLength = (way: Way) => way.reached[way.reached.length - 1];
export const wayKm = (way: Way) => wayLength(way) * EARTH_KM;

/** Where something is after {@code part} of the way (0 to 1). */
export function onWay(way: Way, part: number): Direction {
  const far = Math.max(0, Math.min(1, part)) * wayLength(way);
  let i = 1;
  while (i < way.points.length - 1 && way.reached[i] < far) i++;
  const long = way.reached[i] - way.reached[i - 1];
  return between(way.points[i - 1], way.points[i], long > 0 ? (far - way.reached[i - 1]) / long : 0);
}

/** The way from {@code from} to {@code to} (parts of it) as evenly spaced points, for a line. */
export function alongWay(way: Way, steps: number, from = 0, to = 1): Direction[] {
  return Array.from({ length: steps + 1 }, (_, i) => onWay(way, from + ((to - from) * i) / steps));
}

/** A line over a flat map, cut in two where it leaves one side and comes back on the other. */
export function flatLines(points: Direction[]): [number, number][][] {
  const lines: [number, number][][] = [[]];
  for (const point of points) {
    const [lon, lat] = lonLat(point);
    const line = lines[lines.length - 1];
    const last = line[line.length - 1];
    if (last && Math.abs(lon - last[0]) > 180) {
      const side = last[0] > 0 ? 180 : -180;
      const there = lon + 2 * side;
      const edge = last[1] + ((lat - last[1]) * (side - last[0])) / (there - last[0]);
      line.push([side, edge]);
      lines.push([[-side, edge], [lon, lat]]);
    } else line.push([lon, lat]);
  }
  return lines;
}
