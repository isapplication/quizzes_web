/*
 * Which picture a screen gets: 3D, lighter 3D, or flat (docs/cube-lines-design.md, 5, in quiz-docs). Every 3D picture has a
 * flat one that is the whole game, so nothing here can stop anybody playing. This file and Stage3D.tsx are what a game
 * uses; the drawing itself is in lib/stage3d, which holds three.js and is only ever fetched with import().
 */

/** FULL: shadows and sharp edges. LIGHT: the same picture without them, for a slower device. */
export type Drawing = "FULL" | "LIGHT" | "FLAT";
export type Drawing3D = Exclude<Drawing, "FLAT">;

// ---------------------------------------------------------------- what a 3D picture offers

/** A 3D picture that is open. {@code State} is what the game's flat picture is drawn from too. */
export interface Picture3D<State> {
  /** Settles when there is something whole to look at; until then the flat picture stays. Without it: at once. */
  painted?: Promise<void>;
  show(state: State): void;
  /** Quarters walked round it, to the right. Also what a drag ends on. */
  turnTo(turns: number): void;
  close(): void;
}

export interface Picture3DOptions {
  drawing: Drawing3D;
  /** Time the first pictures, and report back once with {@code onTimed}. */
  timed: boolean;
  /** Turn slowly while nobody touches it, for a class screen. */
  idle: boolean;
  turns: number;
  /** A tap on something: what it means is the scene's own (a peg's number in Cube Lines). */
  onTap?: (what: number) => void;
  /** A drag came to rest on another side. */
  onTurns?: (turns: number) => void;
  onTimed: (slow: boolean) => void;
  /** The browser took the 3D picture away, or it could not be drawn at all. */
  onLost: () => void;
}

export type OpenPicture3D<State> = (host: HTMLElement, first: State, options: Picture3DOptions) => Picture3D<State>;

// ---------------------------------------------------------------- what this device can do

export interface Device {
  /** WebGL 2 is there and the browser does not warn that it is slow. three.js no longer draws with WebGL 1. */
  draws3D: boolean;
  /** The reader asked the browser to use less data. */
  savesData: boolean;
}

/** What this tab has learned and been told, so that the next screen does not have to find out again. */
export interface Remembered {
  /** What the first pictures showed this device can manage. */
  managed: Drawing | null;
  /** The reader's own choice with "Flat view" and "3D view", which wins over everything but what cannot be drawn. */
  wanted: "3D" | "FLAT" | null;
}

/** The picture to start with. {@code flatOnly}: the school's or the server's switch, for everyone in this game. */
export function firstDrawing(device: Device, told: Remembered, flatOnly: boolean): Drawing {
  if (flatOnly || !device.draws3D || told.wanted === "FLAT") return "FLAT";
  // Asked for by name on a device that was too slow: the lighter one, and it is not taken away again.
  if (told.wanted === "3D") return told.managed === "FULL" || told.managed === null ? "FULL" : "LIGHT";
  if (told.managed !== null) return told.managed;
  return device.savesData ? "FLAT" : "FULL";
}

/** One step down for a device whose first pictures were slow. */
export const lighter = (now: Drawing3D, wanted: Remembered["wanted"]): Drawing => (now === "FULL" || wanted === "3D" ? "LIGHT" : "FLAT");

/** The first pictures also compile the drawing, so they say nothing about the ones after them. */
const WARM_UP = 4;
/** Pictures looked at before a device is judged: a third of a second on a good one. */
export const TIMED_PICTURES = 16;
/** Slower than this between two pictures (under 24 a second) reads as stuttering. */
const SLOW_MS = 42;

/** Whether pictures that came at these times came too slowly. The middle gap, so one hiccup does not decide it. */
export function tooSlow(times: number[]): boolean {
  const gaps = times.slice(WARM_UP).map((t, i) => t - times[WARM_UP + i - 1]).sort((a, b) => a - b);
  return gaps.length > 0 && gaps[Math.floor(gaps.length / 2)] > SLOW_MS;
}

export function thisDevice(): Device {
  let draws3D = false;
  try {
    const canvas = document.createElement("canvas");
    // A browser that would draw it without the graphics chip says so here, and the flat picture is the better one.
    const gl = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    draws3D = gl !== null;
    // Browsers allow only a few of these at once, and a screen may open the picture many times.
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch { /* A browser that throws here cannot draw it either. */ }
  const net = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return { draws3D, savesData: net?.saveData === true };
}

type Store = Pick<Storage, "getItem" | "setItem">;
const MANAGED = "quiz.picture3d.managed";
const WANTED = "quiz.picture3d.wanted";

const session = (): Store | null => {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
};

export function recall(store: Store | null = session()): Remembered {
  const managed = store?.getItem(MANAGED);
  const wanted = store?.getItem(WANTED);
  return {
    managed: managed === "FULL" || managed === "LIGHT" || managed === "FLAT" ? managed : null,
    wanted: wanted === "3D" || wanted === "FLAT" ? wanted : null,
  };
}

/** Kept for the tab. A full or closed store only means that the next screen finds out again. */
export function remember(part: Partial<Remembered>, store: Store | null = session()): void {
  try {
    if (part.managed) store?.setItem(MANAGED, part.managed);
    if (part.wanted) store?.setItem(WANTED, part.wanted);
  } catch { /* Not worth stopping a game for. */ }
}
