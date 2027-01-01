import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SheetRow } from "@/lib/answerSheet";
import { agreeing, type CameraPicture, readSheet, type RowReading } from "@/lib/sheetScan";
import { photoOf, type PencilMark, pseudoRandom, type SheetPhoto, turned } from "../sheetPhoto";

/** Drawing a picture pixel by pixel takes a second or more on a busy machine; the last test times the reading alone. */
vi.setConfig({ testTimeout: 60_000 });
/** Lets the test runner report between two long drawings. */
beforeEach(() => new Promise<void>((resolve) => setTimeout(resolve)));

const CODE = "1a3f09b7c2d4e5f601";
/** A full page: 50 rows of two to six choices, every seventh with more than one answer. */
const ROWS: SheetRow[] = Array.from({ length: 50 }, (_, i) => ({ number: i + 1, choices: 2 + (i % 5), many: i % 7 === 0 }));

/** One mark in each row, except every ninth, which is left empty. */
function filledIn(seed = 3): PencilMark[] {
  const random = pseudoRandom(seed);
  return ROWS.flatMap((row, i) => (i % 9 === 4 ? [] : [{ row: i, choice: Math.floor(random() * row.choices), darkness: 0.45 + 0.4 * random(), size: 0.85 + 0.2 * random() }]));
}

function read(photo: Partial<SheetPhoto>) {
  return readSheet(photoOf({ code: CODE, rows: ROWS, marks: filledIn(), ...photo }), (code) => (code === CODE ? ROWS : null));
}

function rowsOf(photo: Partial<SheetPhoto>): RowReading[] {
  const reading = read(photo);
  expect(reading.problem).toBeNull();
  if (reading.problem !== null || !reading.rows) throw new Error("not read");
  expect(reading.code).toBe(CODE);
  return reading.rows;
}

const ALL_RIGHT: RowReading[] = ROWS.map((_, i) => ({ marked: filledIn().filter((m) => m.row === i).map((m) => m.choice), doubt: null }));

describe("reading a photo of a sheet", () => {
  it("reads every row of a straight picture, the empty ones too", () => {
    expect(rowsOf({})).toEqual(ALL_RIGHT);
  });

  it.each([7, -12, 45, 90, 180, 263])("reads a sheet turned by %i degrees", (degrees) => {
    expect(rowsOf({ width: 1200, height: 1200, corners: turned(degrees, 1200, 1200, 660) })).toEqual(ALL_RIGHT);
  });

  it("reads a sheet photographed from the side and from below", () => {
    expect(rowsOf({ corners: [{ x: 190, y: 150 }, { x: 740, y: 90 }, { x: 850, y: 1130 }, { x: 70, y: 1000 }] })).toEqual(ALL_RIGHT);
  });

  it("reads a page that is much darker in one corner than in the other", () => {
    expect(rowsOf({ light: (x, y) => 0.35 + 0.6 * x * y })).toEqual(ALL_RIGHT);
  });

  it("reads through a sharp shadow, and at most asks about the circles on its edge", () => {
    const rows = rowsOf({ light: (x, y) => (x + y > 0.9 ? 0.5 : 1) });
    const sure = rows.filter((row) => row.doubt === null);
    expect(sure.length).toBeGreaterThan(40);
    expect(rows.every((row, i) => row.doubt !== null || row.marked.join() === ALL_RIGHT[i].marked.join())).toBe(true);
  });

  it("reads a grainy, slightly blurred picture", () => {
    expect(rowsOf({ noise: 22, blur: 1, light: () => 0.7 })).toEqual(ALL_RIGHT);
  });

  it("reads paper that does not lie flat", () => {
    const bend = ({ x, y }: { x: number; y: number }) => ({ x: 0.8 * Math.sin((Math.PI * y) / 250), y: 1.3 * Math.sin((Math.PI * x) / 180) });
    expect(rowsOf({ bend })).toEqual(ALL_RIGHT);
  });

  it("reads the small picture of a cheap camera", () => {
    expect(rowsOf({ width: 720, height: 1000, corners: [{ x: 40, y: 30 }, { x: 680, y: 30 }, { x: 680, y: 919 }, { x: 40, y: 919 }] })).toEqual(ALL_RIGHT);
  });
});

describe("rows it is not sure of", () => {
  const marksWith = (marks: PencilMark[]) => rowsOf({ marks });

  it("asks about a faint mark and a small one, and never guesses them empty", () => {
    const rows = marksWith([{ row: 1, choice: 1, darkness: 0.25 }, { row: 2, choice: 0, darkness: 0.8, size: 0.35 }, { row: 3, choice: 2 }]);
    expect(rows[1].doubt).toBe("FAINT");
    expect(rows[2].doubt).toBe("FAINT");
    expect(rows[3]).toEqual({ marked: [2], doubt: null });
  });

  it("asks about an answer that was rubbed out beside a new one", () => {
    expect(marksWith([{ row: 3, choice: 0, darkness: 0.22 }, { row: 3, choice: 2 }])[3]).toEqual({ marked: [2], doubt: "FAINT" });
  });

  it("asks about two marks where one answer is asked, and takes them where several are", () => {
    const rows = marksWith([{ row: 3, choice: 0 }, { row: 3, choice: 2 }, { row: 14, choice: 1 }, { row: 14, choice: 3 }]);
    expect(rows[3]).toEqual({ marked: [0, 2], doubt: "TWO_MARKS" });
    expect(rows[14]).toEqual({ marked: [1, 3], doubt: null });
  });

  it("asks about rows under a thumb instead of calling them empty", () => {
    for (const brightness of [0.5, 0.95]) {
      const rows = rowsOf({ cover: { x: 10, y: 120, width: 75, height: 30, brightness } });
      const covered = rows.slice(9, 13);
      expect(covered.every((row) => row.doubt !== null), "brightness " + brightness).toBe(true);
    }
  });
});

describe("pictures that can't be read", () => {
  it("says when only part of the sheet is in view", () => {
    expect(read({ corners: [{ x: -220, y: 40 }, { x: 600, y: 40 }, { x: 600, y: 1170 }, { x: -220, y: 1170 }] }).problem).toBe("PART_OF_SHEET");
  });

  it("says when there is no sheet, on a blank picture and on a noisy one", () => {
    const blank: CameraPicture = { data: new Uint8ClampedArray(640 * 480 * 4).fill(200), width: 640, height: 480 };
    const random = pseudoRandom(5);
    const noisy: CameraPicture = { data: new Uint8ClampedArray(640 * 480 * 4).map(() => 256 * random()), width: 640, height: 480 };
    expect(readSheet(blank, () => ROWS).problem).toBe("NO_SHEET");
    expect(readSheet(noisy, () => ROWS).problem).toBe("NO_SHEET");
  });

  it("says when the code is covered", () => {
    expect(read({ cover: { x: 140, y: 25, width: 20, height: 12, brightness: 1 } }).problem).toBe("BLURRED");
  });

  it("gives the code but no rows for a sheet the page does not know", () => {
    expect(readSheet(photoOf({ code: CODE, rows: ROWS }), () => null)).toEqual({ problem: null, code: CODE, rows: null });
  });

  it("says when two sheets are in view", () => {
    const size = { width: 1400, height: 1000 };
    const left = photoOf({ code: CODE, rows: ROWS, ...size, corners: [{ x: 30, y: 30 }, { x: 670, y: 30 }, { x: 670, y: 919 }, { x: 30, y: 919 }] });
    const right = photoOf({ code: "1a3f09ffffffffff01", rows: ROWS, ...size, corners: [{ x: 730, y: 30 }, { x: 1370, y: 30 }, { x: 1370, y: 919 }, { x: 730, y: 919 }] });
    const both = left.data.map((value, i) => (Math.floor(i / 4) % 1400 < 700 ? value : right.data[i]));
    expect(readSheet({ data: both, ...size }, () => ROWS).problem).toBe("TWO_SHEETS");
  });
});

describe("two looks at the same sheet", () => {
  it("keeps what both read alike and asks about the rest", () => {
    const first: RowReading[] = [{ marked: [1], doubt: null }, { marked: [], doubt: null }, { marked: [0], doubt: "FAINT" }, { marked: [0], doubt: null }];
    const second: RowReading[] = [{ marked: [1], doubt: null }, { marked: [2], doubt: null }, { marked: [0], doubt: null }, { marked: [0], doubt: "HIDDEN" }];
    expect(agreeing(first, second).map((row) => row.doubt)).toEqual([null, "FAINT", "FAINT", "HIDDEN"]);
  });
});

it("reads the largest picture the page gives it in under a second", () => {
  const picture = photoOf({ code: CODE, rows: ROWS, marks: filledIn(), width: 1200, height: 1600 });
  const times: number[] = [];
  for (let i = 0; i < 7; i++) {
    const start = performance.now();
    readSheet(picture, () => ROWS);
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  console.info("SHEET SCAN: " + picture.width + " x " + picture.height + ", 50 rows: middle " + times[3].toFixed(0) + " ms, slowest " + times[6].toFixed(0) + " ms");
  expect(times[3]).toBeLessThan(1000);
});
