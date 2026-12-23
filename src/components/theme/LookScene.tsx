"use client";

import { type CSSProperties, type ReactNode, useEffect, useRef } from "react";
import { useSiteTheme } from "@/theme/ThemeProvider";
import type { ThemeId } from "@/theme/themes";
import { Blocks } from "@/theme/scene/blocks";
import type { Mover } from "@/theme/scene/calm";
import { Crayon, Push, Stars } from "@/theme/scene/canvases";
import "@/theme/scene.css";

/** Where a scene is drawn: a page's heading, a public page's stage or hero, the join page, a live game, or a small picture. */
export type ScenePlace = "head" | "stage" | "room" | "join" | "live" | "thumb";

const css = (vars: Record<string, string | number>) => vars as CSSProperties;

/**
 * The scene of the site's theme, behind a heading or a game: hills of paper, blocks, planets. Decoration only, so it is
 * hidden from screen readers and takes no clicks; it listens to its parent for the mouse. Stage and the seasons draw
 * nothing here. {@code of} draws one theme whatever the site's is (the console's pictures).
 */
export function LookScene({ at, of }: { at: ScenePlace; of?: ThemeId }) {
  const site = useSiteTheme();
  const id = of ?? site.id;
  const box = useRef<HTMLDivElement>(null);
  const draws = id in SCENES;

  useEffect(() => {
    const scene = box.current, parent = scene?.parentElement;
    if (!scene || !parent) return;
    const movers: Mover[] = [];
    if (id === "blocks") movers.push(new Blocks(scene, { head: 0.3, stage: 0.45, room: 0.5, join: 0.55, live: 0.8, thumb: 0.35 }[at]));
    if (id === "space") movers.push(new Stars(scene));
    if (id === "sketch" && at !== "thumb") movers.push(new Crayon(scene));
    if (id === "bold") movers.push(new Push(scene));
    const place = (e: PointerEvent) => {
      const r = scene.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top, r] as const;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const [x, y, r] = place(e);
      scene.style.setProperty("--mx", ((x / r.width) * 2 - 1).toFixed(2));
      scene.style.setProperty("--my", ((y / r.height) * 2 - 1).toFixed(2));
      movers.forEach((m) => m.point(x, y));
    };
    const leave = () => movers.forEach((m) => m.point(null, 0));
    const down = (e: PointerEvent) => {
      const [x, y] = place(e);
      movers.forEach((m) => m.poke(x, y));
    };
    parent.addEventListener("pointermove", move, { passive: true });
    parent.addEventListener("pointerleave", leave);
    parent.addEventListener("pointerdown", down);
    return () => {
      parent.removeEventListener("pointermove", move);
      parent.removeEventListener("pointerleave", leave);
      parent.removeEventListener("pointerdown", down);
      movers.forEach((m) => m.end());
    };
  }, [id, at]);

  if (!draws) return null;
  return <div ref={box} className={`lk lk-${id} at-${at}`} aria-hidden="true">{SCENES[id as keyof typeof SCENES]}</div>;
}

function wave(seed: number, height: number, bends: number): string {
  let d = "M0 100 L0 " + (50 + height * Math.sin(seed)).toFixed(1);
  for (let k = 1; k <= bends; k++) {
    d += ` Q${((k - 0.5) * 1000) / bends} ${(50 + height * 1.7 * Math.sin(seed + k * 2.1)).toFixed(1)} ${(k * 1000) / bends} ${(50 + height * Math.sin(seed + k * 1.7)).toFixed(1)}`;
  }
  return d + " L1000 100Z";
}
const Hill = ({ i, d, z }: { i: number; d: string; z: number }) => (
  <svg className={"lk-hill lk-hill-" + i} style={css({ "--i": i, "--z": z })} viewBox="0 0 1000 100" preserveAspectRatio="none"><path d={d} /></svg>
);
const line = (d: string, crayon?: string) => <path pathLength="1" d={d} className={crayon ? "lk-crayon" : undefined} style={crayon ? { stroke: `var(--${crayon})` } : undefined} />;

const ORBS = [["j-act", 8, 52, 24, 26], ["a4", 76, 46, 18, -34], ["a3", 54, 4, 13, 18], ["tc", 30, 10, 9, -22]] as const;
const SHAPES: [number, number, ReactNode][] = [
  [5, 16, <path key="0" style={{ fill: "var(--a4)" }} d="M50 2 61 26 86 14 78 40 99 50 78 60 86 86 61 74 50 98 39 74 14 86 22 60 1 50 22 40 14 14 39 26z" />],
  [90, 12, <circle key="1" style={{ fill: "var(--j-act)" }} cx="50" cy="50" r="44" />],
  [14, 68, <path key="2" style={{ fill: "var(--tc)" }} d="M4 72a46 46 0 0 1 92 0z" />],
  [86, 62, <path key="3" style={{ fill: "var(--j-light)" }} d="M36 4h28v32h32v28H64v32H36V64H4V36h32z" />],
  [30, 38, <path key="4" style={{ fill: "var(--j-light)" }} d="M50 6 96 90H4z" />],
  [66, 30, <path key="5" style={{ fill: "var(--a4)" }} d="M4 60 24 34 44 60 64 34 84 60 96 44v24L84 84 64 58 44 84 24 58 4 84z" />],
  [48, 74, <circle key="6" style={{ fill: "var(--j-act)" }} cx="50" cy="50" r="44" />],
];
const BLOBS = [["tc", 0, 64, 46, "50% 50% 0 0 / 70% 70% 0 0", 10], ["a4", 36, 72, 36, "50% 50% 0 0 / 80% 80% 0 0", 16], ["j-act", 66, 60, 44, "50% 50% 0 0 / 70% 70% 0 0", 8]] as const;
const TOWERS = Array.from({ length: 16 }, (_, i) => [i * 6.6, 4 + ((i * 7) % 4), 6 + ((i * 13) % 15)] as const);

const SCENES = {
  paper: (
    <>
      <i className="lk-paper-sun" />
      <svg className="lk-cloud" viewBox="0 0 120 50"><path d="M14 46h92a14 14 0 0 0-6-27A26 26 0 0 0 53 12a20 20 0 0 0-34 12A11 11 0 0 0 14 46z" /></svg>
      <Hill i={0} z={-6} d={wave(1, 26, 5)} />
      <Hill i={1} z={-12} d={wave(3.2, 20, 4)} />
      <svg className="lk-trees" viewBox="0 0 200 60" preserveAspectRatio="xMidYMax meet"><path d="M20 4 34 44H6zM17 44h6v14h-6zM178 0l16 44h-32zM175 44h6v14h-6z" /></svg>
      <Hill i={2} z={-20} d={wave(5, 14, 3)} />
    </>
  ),
  blocks: null,
  glass: <>{ORBS.map(([c, x, y, w, z], i) => <i key={i} className="lk-orb" style={css({ "--c": `var(--${c})`, "--x": x + "%", "--y": y + "%", "--w": w, "--z": z, "--i": i })} />)}</>,
  bold: <>{SHAPES.map(([x, y, art], i) => <svg key={i} className="lk-shape" style={css({ "--x": x + "%", "--y": y + "%", "--i": i, rotate: `${((i * 37) % 50) - 25}deg` })} viewBox="-4 -4 108 108">{art}</svg>)}</>,
  arcade: (
    <>
      <i className="lk-pixel-sun" />
      <svg className="lk-city" viewBox="0 0 100 24" preserveAspectRatio="none" shapeRendering="crispEdges">
        {TOWERS.map(([x, w, h]) => <rect key={x} x={x} y={24 - h} width={w} height={h} />)}
        {TOWERS.filter(([, , h]) => h > 11).map(([x, , h]) => <path key={"w" + x} className="lk-window" d={`M${x + 1} ${26 - h}h1v1h-1zM${x + 1} ${30 - h}h1v1h-1z`} />)}
      </svg>
      <span className="lk-road"><i /></span>
    </>
  ),
  clay: (
    <>
      <i className="lk-blob lk-blob-sun" style={css({ "--c": "var(--a3)", "--z": -20 })} />
      <i className="lk-blob lk-blob-cloud" style={css({ "--c": "var(--j-light)", "--z": 26 })} />
      {BLOBS.map(([c, x, y, w, r, z], i) => <i key={i} className="lk-blob" style={css({ "--c": `var(--${c})`, "--x": x + "%", "--y": y + "%", "--w": w, borderRadius: r, "--z": z, "--i": i })} />)}
    </>
  ),
  space: (
    <>
      <i className="lk-planet lk-ringed" style={css({ "--c": "var(--a4)", "--x": "76%", "--y": "12%", "--w": 14, "--z": -26 })} />
      <i className="lk-planet" style={css({ "--c": "var(--j-act)", "--x": "8%", "--y": "26%", "--w": 9, "--z": 18 })} />
      <i className="lk-planet" style={css({ "--c": "var(--tc)", "--x": "52%", "--y": "44%", "--w": 5, "--z": 34 })} />
    </>
  ),
  sketch: (
    <>
      <svg className="lk-doodle lk-doodle-sun" viewBox="0 0 100 100" style={css({ "--z": 16, "--i": 1 })}>
        {line("M30 40 70 34M27 50 74 44M28 60 72 56M36 69 64 66", "a3")}
        {line("M50 24c17 0 27 11 27 26S66 76 50 76 23 65 23 50 34 23 53 25")}
        {line("M50 4v11M50 86v11M4 50h11M86 50h11M17 17l8 8M76 76l8 8M83 17l-8 8M17 83l8-8")}
      </svg>
      <svg className="lk-doodle lk-doodle-plane" viewBox="0 0 100 70" style={css({ "--z": 30, "--i": 3 })}>{line("M4 34 96 4 60 64 44 42zM44 42 96 4M44 42 42 62 54 54")}</svg>
      <svg className="lk-doodle lk-doodle-hills" viewBox="0 0 1000 200" preserveAspectRatio="none" style={css({ "--z": 8, "--i": 0 })}>
        {line("M0 140 60 84M60 170 150 60M150 180 240 56M250 180 320 90M340 190 400 122M470 194 530 124M600 194 670 90M700 190 790 44M810 190 890 50M910 190 980 74", "tc")}
        {line("M0 96C120 20 220 24 330 92S560 150 690 66s220-40 310 14")}
      </svg>
    </>
  ),
} satisfies Partial<Record<ThemeId, ReactNode>>;
