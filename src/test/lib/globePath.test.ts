import { describe, expect, it } from "vitest";
import { LAKES, LAND, type Outline } from "../../lib/globeLand";
import { alongWay, direction, flatLines, lonLat, onWay, wayKm, wayThrough } from "../../lib/globePath";
import { TREKS, waysOf } from "../../lib/globeTrek";

/** Whether a point is inside a drawn shape, which may run past 180 degrees. */
function inside([lon, lat]: [number, number], shape: Outline): boolean {
  return [lon, lon + 360].some((x) => {
    let within = false;
    for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
      const [[a, b], [c, d]] = [shape[i], shape[j]];
      if (b > lat !== d > lat && x < ((c - a) * (lat - b)) / (d - b) + a) within = !within;
    }
    return within;
  });
}
const landAt = (point: [number, number]) => Object.entries(LAND).find(([, shape]) => inside(point, shape))?.[0] ?? null;

describe("the drawn land", () => {
  it("has every continent and the large islands, in a few hundred points", () => {
    for (const [lon, lat, where] of [[25, 0, "africa"], [100, 50, "europeAndAsia"], [-100, 45, "northAmerica"], [-60, -10, "southAmerica"], [135, -25, "australia"], [0, -80, "antarctica"],
      [-40, 72, "greenland"], [47, -19, "madagascar"], [114, 0, "borneo"], [141, -5, "newGuinea"]] as const) expect(landAt([lon, lat]), where).toBe(where);
    for (const sea of [[-30, 0], [-150, 20], [75, -20], [-40, 35]] as [number, number][]) expect(landAt(sea), sea.join()).toBeNull();
    expect(Object.values(LAND).concat(Object.values(LAKES)).flat().length).toBeLessThan(650);
  });
});

describe("the ways over the Earth", () => {
  it("goes back and forth between a place and its direction", () => {
    for (const place of [[0, 0], [151.21, -33.87], [-112.11, 36.1], [-9.14, 38.72]] as [number, number][]) {
      const [lon, lat] = lonLat(direction(...place));
      expect(lon).toBeCloseTo(place[0], 6);
      expect(lat).toBeCloseTo(place[1], 6);
    }
  });

  it("measures the shortest line, and finds the middle of it", () => {
    // London to New York is about 5,570 km, and a quarter of the equator about 10,000.
    expect(wayKm(wayThrough([[-0.13, 51.51], [-74.01, 40.71]]))).toBeCloseTo(5570, -2);
    const quarter = wayThrough([[0, 0], [90, 0]]);
    expect(wayKm(quarter)).toBeCloseTo(10_007, -1);
    expect(lonLat(onWay(quarter, 0.5))[0]).toBeCloseTo(45, 6);
    expect(onWay(quarter, -1)).toEqual(onWay(quarter, 0));
  });

  it("cuts a line on the flat map where it goes round the back", () => {
    const pacific = flatLines(alongWay(wayThrough([[170, -40], [-170, -40]]), 10));
    expect(pacific).toHaveLength(2);
    expect(pacific[0].at(-1)![0]).toBe(180);
    expect(pacific[1][0][0]).toBe(-180);
  });

  it("goes round a corner in a bend, close to it, and still starts and ends at the two places", () => {
    const way = wayThrough([[0, 0], [30, 0], [30, 30]]);
    const [first, last] = [lonLat(way.points[0]), lonLat(way.points[way.points.length - 1])];
    for (const [there, wanted] of [[first, [0, 0]], [last, [30, 30]]]) there.forEach((v, i) => expect(v).toBeCloseTo(wanted[i], 6));
    // No turn is sharper than a fifth of a right angle, where the corner itself was a whole one.
    const turns = way.points.slice(1, -1).map((p, i) => {
      const [a, b] = [way.points[i], way.points[i + 2]].map((q) => q.map((v, k) => v - p[k]));
      const dot = -(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b));
      return (Math.acos(Math.min(1, dot)) * 180) / Math.PI;
    });
    expect(Math.max(...turns)).toBeLessThan(25);
    expect(wayKm(way)).toBeGreaterThan(6371 * (Math.PI / 3) * 0.93);
  });

  it("keeps every ship on the water and every train on the land", () => {
    for (const trek of TREKS) {
      waysOf(trek).forEach((way, i) => {
        const stop = trek.stops[i];
        // A harbour is on the coast, and the drawn coast is a few hundred kilometers rough: its first and last stretch are left out.
        const near = Math.min(0.45, 450 / wayKm(way));
        const passes = new Set(alongWay(way, 120, near, 1 - near).map((p) => landAt(lonLat(p))));
        if (stop.by === "SHIP") expect([...passes], stop.name).toEqual([null]);
        if (stop.by === "TRAIN") expect([...passes], stop.name).toEqual(["europeAndAsia"]);
      });
    }
  });
});
