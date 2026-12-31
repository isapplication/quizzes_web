import { describe, expect, it } from "vitest";
import type { AngleLaunchLevel } from "@/lib/skill3d/levels";
import { aimDots, bounceAt, buoyPlaces, flightPath, positionAt } from "@/lib/skill3d/scenes/angleLaunch";
import { amountOf, jarFor, juiceIn, pouringPlace } from "@/lib/skill3d/scenes/fractionPour";
import { handleAt, lineEnds, slopeHandle, slopeTo } from "@/lib/skill3d/scenes/lineHunter";

/* The sums behind three pictures: juice in a jar, a rope on a net and a parcel in the air. */

describe("fraction pour", () => {
  const smallJar = jarFor({ target: "3/4", cups: ["1/2", "1/4"] });
  const largeJar = jarFor({ target: "19/12", cups: ["1/12", "5/4"] });

  it("reads fractions and whole numbers", () => {
    expect(amountOf("3/4")).toBe(0.75);
    expect(amountOf("2")).toBe(2);
    expect(amountOf("2/1")).toBe(2);
  });

  it("takes a jar for two wholes when the line or a cup is above one", () => {
    expect(smallJar.wholes).toBe(1);
    expect(largeJar.wholes).toBe(2);
    expect(jarFor({ target: "1/2", cups: ["5/4"] }).wholes).toBe(2);
  });

  it("stands as high as the amount says", () => {
    const half = juiceIn(smallJar, 0.5);
    expect(half).toEqual({ high: smallJar.wholeHigh / 2, spilt: 0 });
    expect(juiceIn(smallJar, 1).spilt).toBe(0);
    expect(juiceIn(largeJar, 2).spilt).toBe(0);
  });

  it("runs over instead of standing above the rim, and loses nothing", () => {
    const { high, spilt } = juiceIn(smallJar, 3);
    expect(high).toBe(juiceIn(smallJar, 2).high);
    expect(high / smallJar.wholeHigh + spilt).toBeCloseTo(3);
  });

  it("holds a taller cup further away, on the side it comes from", () => {
    expect(pouringPlace(3.4, largeJar, 1).x).toBeGreaterThan(pouringPlace(0.4, largeJar, 1).x);
    expect(pouringPlace(1, smallJar, -1).x).toBe(-pouringPlace(1, smallJar, 1).x);
  });
});

describe("line hunter", () => {
  it("cuts the line where it leaves the net", () => {
    expect(lineEnds({ slope: 0, start: 2 })).toEqual([-5, 5]);
    expect(lineEnds({ slope: 1, start: 1 })).toEqual([-5, 4]);
    const [left, right] = lineEnds({ slope: -4, start: 5 });
    expect(left).toBeCloseTo(0);
    expect(right).toBeCloseTo(2.5);
  });

  it("keeps the ring within reach for every line", () => {
    expect(slopeHandle({ slope: 2, start: 1 })).toEqual({ x: 1, y: 3 });
    for (let slope = -4; slope <= 4; slope += 0.5) {
      for (let start = -5; start <= 5; start++) {
        const ring = slopeHandle({ slope, start });
        expect(Math.abs(ring.y)).toBeLessThanOrEqual(5.5 + 1e-9);
        expect(ring.x).toBeGreaterThan(0);
        expect(handleAt({ slope, start }, ring.x, ring.y)).toBe("slope");
        expect(handleAt({ slope, start }, 0, start)).toBe("start");
      }
    }
  });

  it("leaves the rest of the net alone", () => {
    expect(handleAt({ slope: 1, start: 0 }, -3, 2)).toBeNull();
  });

  it("sets the slope in halves from -4 to 4", () => {
    expect(slopeTo(3.3, 1)).toBe(2.5);
    expect(slopeTo(5, -5)).toBe(4);
    expect(slopeTo(-5, 5)).toBe(-4);
    expect(Object.is(slopeTo(1, 1), 0)).toBe(true);
  });
});

describe("angle launch", () => {
  const level = { x: 35, y: 0, power: 20 } as AngleLaunchLevel;
  const lastOf = <T>(all: T[]): T => all[all.length - 1];

  it("flies as the sums say: 45 degrees at 20 m/s comes back down after 40 metres", () => {
    const { x, y } = positionAt((2 * 20 * Math.SQRT1_2) / 10, { angle: 45, power: 20 });
    expect(x).toBeCloseTo(40);
    expect(y).toBeCloseTo(0);
  });

  it("ends at the place that the server named", () => {
    expect(lastOf(flightPath(level, { angle: 45, power: 20 }, "sea")).y).toBeLessThanOrEqual(-3);
    const onMat = lastOf(flightPath(level, { angle: 31, power: 20 }, "mat"));
    expect(Math.abs(onMat.x - 35)).toBeLessThan(1.5);
    expect(onMat.y).toBeCloseTo(0, 0);

    const withRock = { ...level, rock: { x: 20, height: 12 } } as AngleLaunchLevel;
    expect(Math.abs(lastOf(flightPath(withRock, { angle: 45, power: 20 }, "rock")).x - 20)).toBeLessThan(0.6);
  });

  it("always comes down, whatever is aimed", () => {
    for (const angle of [5, 45, 85]) {
      for (const power of [10, 30]) {
        for (const end of ["sea", "rock", "cliff", "island", "mat"] as const) expect(lastOf(flightPath({ ...level, x: 85, y: 20 }, { angle, power }, end)).y).toBeGreaterThan(-4);
      }
    }
  });

  it("shows at most half the way while aiming", () => {
    for (const matX of [12, 35, 85]) {
      const dots = aimDots({ angle: 5, power: 30 }, matX);
      expect(dots).toHaveLength(8);
      expect(lastOf(dots).x).toBeLessThanOrEqual(matX / 2 + 1e-9);
    }
  });

  it("bounces and then lies still", () => {
    expect(bounceAt(0.31).up).toBeCloseTo(0.95);
    expect(bounceAt(0.31).up).toBeGreaterThan(bounceAt(0.81).up);
    expect(bounceAt(60)).toEqual({ up: 0, tipped: 0, slid: 0.33 });
  });

  it("puts a buoy every ten metres, off the beach", () => {
    expect(buoyPlaces(35, () => -9)).toEqual([10, 20, 30, 40].map((metres) => ({ metres, z: 9 })));
    const [first] = buoyPlaces(12, (_x, z) => (z < 11 ? 0 : -9));
    expect(first).toEqual({ metres: 10, z: 11 });
  });
});
