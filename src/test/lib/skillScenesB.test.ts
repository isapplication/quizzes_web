import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import type { Gate } from "@/lib/skill3d/levels";
import { elementSign, fillShells, MOST, packNucleus } from "@/lib/skill3d/scenes/atomBuilder";
import { isLampLit, litSetting, settingsOf } from "@/lib/skill3d/scenes/logicLamp";
import { moved, placeAt, slotY } from "@/lib/skill3d/scenes/timeOrder";
import { partAfter, sideOf, sidesFor } from "@/lib/skill3d/scenes/wordBuilder";
import { inTwoLines } from "@/lib/skill3d/signs";

/* What can be checked without a screen in atomBuilder, logicLamp, timeOrder and wordBuilder. */

describe("the atom", () => {
  it("fills the shells from the inside: 2, 8, 8, 2", () => {
    expect([0, 1, 2, 3, 10, 11, 18, 19, 20].map(fillShells)).toEqual([
      [0, 0, 0, 0], [1, 0, 0, 0], [2, 0, 0, 0], [2, 1, 0, 0], [2, 8, 0, 0], [2, 8, 1, 0], [2, 8, 8, 0], [2, 8, 8, 1], [2, 8, 8, 2],
    ]);
  });

  it("has a sign for every element it can hold", () => {
    expect([0, 1, 11, 20].map(elementSign)).toEqual(["0", "1  H", "11  Na", "20  Ca"]);
    for (let protons = 1; protons <= MOST.protons; protons++) expect(elementSign(protons)).toMatch(/^\d+ {2}[A-Z][a-z]?$/);
  });

  it("packs the largest nucleus inside the inner ring, with no two marbles in the same place", () => {
    const places = Array.from({ length: MOST.protons + MOST.neutrons }, (_, i) => new Vector3(Math.sin(i * 3), Math.cos(i * 5), Math.sin(i * 7)).multiplyScalar(0.08));
    for (let picture = 0; picture < 120; picture++) packNucleus(places, 1 / 60);
    const innerRing = 1.32;
    for (const place of places) expect(place.length()).toBeLessThan(innerRing - 0.235);
    const nearest = Math.min(...places.flatMap((a, i) => places.slice(i + 1).map((b) => a.distanceTo(b))));
    expect(nearest).toBeGreaterThan(0.3);
  });
});

describe("the lamp", () => {
  const casesOf = (...gates: Gate[]) => settingsOf(gates.length + 1).map((switches) => isLampLit(gates, switches));

  it("counts the settings as the server does, with A first", () => {
    expect(settingsOf(2)).toEqual([[false, false], [false, true], [true, false], [true, true]]);
    expect(settingsOf(3)[4]).toEqual([true, false, false]);
  });

  it("follows one gate", () => {
    expect(casesOf("AND")).toEqual([false, false, false, true]);
    expect(casesOf("OR")).toEqual([false, true, true, true]);
    expect(casesOf("XOR")).toEqual([false, true, true, false]);
    expect(casesOf("NAND")).toEqual([true, true, true, false]);
  });

  it("leads the first gate and C into the second", () => {
    expect(casesOf("AND", "OR")).toEqual([false, true, false, true, false, true, true, true]);
  });

  it("stays dark while a gate is missing", () => {
    expect(isLampLit([null], [true, true])).toBe(false);
    expect(isLampLit(["OR", null], [true, true, true])).toBe(false);
  });

  it("finds a setting that lights every pair of gates that can light", () => {
    const names: Gate[] = ["AND", "OR", "XOR", "NAND"];
    for (const first of names) for (const second of names) expect(isLampLit([first, second], litSetting([first, second], 3))).toBe(true);
  });
});

describe("the boards of the signpost", () => {
  it("hang from the top down, in the middle of the post", () => {
    const heightsOf = (boards: number) => Array.from({ length: boards }, (_, place) => slotY(place, boards));
    const middle = (boards: number) => heightsOf(boards).reduce((sum, y) => sum + y, 0) / boards;
    expect(slotY(0, 4)).toBeGreaterThan(slotY(1, 4));
    expect(middle(3)).toBeCloseTo(middle(6));
  });

  it("find the nearest place for a height, also above and below the post", () => {
    for (const boards of [3, 6]) {
      for (let place = 0; place < boards; place++) expect(placeAt(slotY(place, boards) + 0.3, boards)).toBe(place);
      expect(placeAt(99, boards)).toBe(0);
      expect(placeAt(-99, boards)).toBe(boards - 1);
    }
  });

  it("make room for the board that is moved", () => {
    expect(moved([0, 1, 2, 3], 0, 2)).toEqual([1, 2, 0, 3]);
    expect(moved([0, 1, 2, 3], 3, 0)).toEqual([3, 0, 1, 2]);
  });
});

describe("the drums", () => {
  const parts = ["re", "in", "pre"];

  it("have an empty side besides the parts", () => {
    expect([2, 3, 5, 6].map(sidesFor)).toEqual([6, 6, 6, 7]);
    expect([null, "re", "pre"].map((part) => sideOf(part, parts))).toEqual([0, 1, 3]);
  });

  it("go on to the next part and round again, but never back to the empty side", () => {
    expect([null, "re", "pre"].map((part) => partAfter(part, parts))).toEqual(["re", "in", "re"]);
  });
});

describe("a long text", () => {
  it("is broken where the longer line is shortest", () => {
    const widthOf = (line: string) => line.length;
    expect(inTwoLines("Columbus reaches the Americas", widthOf)).toEqual(["Columbus reaches", "the Americas"]);
    expect(inTwoLines("Telephone", widthOf)).toEqual(["Telephone"]);
  });
});
