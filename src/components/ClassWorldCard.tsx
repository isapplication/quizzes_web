"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { type Town, townLine, townSeason } from "@/lib/classTown";
import { lookOf, parts, Scene, WORLD_LOOKS, type WorldLook, worldLine } from "@/lib/classWorld";
import { useSay } from "@/lib/say";
import { FloatingSelect } from "@/components/ui/FloatingField";

/** Only a class with a town downloads the drawings. */
const TownPicture = dynamic(() => import("@/components/town/TownPicture").then((m) => m.TownPicture), {
  loading: () => <div style={{ aspectRatio: "860 / 560" }} />,
});

/** The scene of a class's world: ground, sprouts, flowers, trees, a pond and birds, each stage adding to the last. */
function IslandPicture({ level, label }: { level: number; label: string }) {
  const say = useSay();
  const p = parts(level);
  return (
    <svg viewBox="0 0 240 120" role="img" aria-label={say.known(label)} style={{ width: "100%", maxWidth: 420, height: "auto" }}>
      <rect width="240" height="120" fill="var(--tc, #eef6ff)" />
      <rect y="78" width="240" height="42" fill="var(--pc, #4a7c59)" opacity={0.85} />
      {p.pond && <ellipse cx="180" cy="100" rx="30" ry="9" fill="var(--sc, #3b82c4)" />}
      {Array.from({ length: p.sprouts }, (_, i) => <path key={"s" + i} d={`M${20 + i * 22} 96 q2 -10 0 -14 m0 6 q6 -6 8 -4`} stroke="var(--pc, #2f5d3a)" strokeWidth="2" fill="none" />)}
      {Array.from({ length: p.flowers }, (_, i) => <circle key={"f" + i} cx={14 + i * 27} cy={104 - (i % 3) * 3} r="3.5" fill="var(--plc, #e07a5f)" />)}
      {Array.from({ length: p.trees }, (_, i) => (
        <g key={"t" + i}>
          <rect x={30 + i * 34} y={52 - (i % 2) * 6} width="5" height="28" fill="#6b4f3a" />
          <circle cx={32.5 + i * 34} cy={48 - (i % 2) * 6} r="13" fill="var(--pc, #2f5d3a)" />
        </g>
      ))}
      {p.birds && <path d="M150 24 q5 -6 10 0 q5 -6 10 0 M186 36 q4 -5 8 0 q4 -5 8 0" stroke="#444" strokeWidth="1.6" fill="none" />}
    </svg>
  );
}

/**
 * Part run P7: the reef. Sand and sea, then seaweed, coral, coral heads, a school of fish and bubbles, each stage adding to
 * the last. The same parts as the island, drawn our own way.
 */
function ReefPicture({ level, label }: { level: number; label: string }) {
  const say = useSay();
  const p = parts(level);
  return (
    <svg viewBox="0 0 240 120" role="img" aria-label={say.known(label)} style={{ width: "100%", maxWidth: 420, height: "auto" }}>
      <rect width="240" height="120" fill="var(--sc, #3b82c4)" opacity={0.35} />
      <path d="M0 96 Q60 88 120 96 T240 94 V120 H0 Z" fill="var(--tc, #f2e3b3)" />
      {Array.from({ length: p.sprouts }, (_, i) => (
        <path key={"w" + i} d={`M${18 + i * 24} 100 q-5 -10 0 -18 q5 -8 0 -16`} stroke="var(--pc, #2f7d5a)" strokeWidth="2.4" fill="none" />
      ))}
      {Array.from({ length: p.flowers }, (_, i) => (
        <g key={"c" + i} fill="var(--plc, #e07a5f)">
          <circle cx={12 + i * 28} cy={100 - (i % 3) * 2} r="3" /><circle cx={16 + i * 28} cy={97 - (i % 3) * 2} r="2.4" />
        </g>
      ))}
      {Array.from({ length: p.trees }, (_, i) => (
        <path key={"h" + i} d={`M${36 + i * 34} 98 v-18 m0 8 l-7 -8 m7 4 l7 -9 m-7 -3 l-4 -8 m4 8 l5 -6`}
              stroke="var(--plc, #e07a5f)" strokeWidth="3" strokeLinecap="round" fill="none" />
      ))}
      {p.pond && (
        <g fill="var(--pc, #2f5d3a)">
          {[0, 1, 2, 3].map((i) => <path key={"f" + i} d={`M${150 + i * 14} ${40 + (i % 2) * 8} l8 -4 v8 z m8 -4 q6 4 0 8`} />)}
        </g>
      )}
      {p.birds && (
        <g fill="none" stroke="var(--sc, #3b82c4)" strokeWidth="1.4">
          <circle cx="60" cy="30" r="3" /><circle cx="66" cy="20" r="2" /><circle cx="58" cy="12" r="1.5" />
          <circle cx="200" cy="70" r="2.5" /><circle cx="204" cy="60" r="1.6" />
        </g>
      )}
    </svg>
  );
}

/**
 * Part run P7: the night sky. A dark sky over a hill, then stars, small planets, star shapes joined by lines, a moon and a
 * shooting star, each stage adding to the last.
 */
function SkyPicture({ level, label }: { level: number; label: string }) {
  const say = useSay();
  const p = parts(level);
  return (
    <svg viewBox="0 0 240 120" role="img" aria-label={say.known(label)} style={{ width: "100%", maxWidth: 420, height: "auto" }}>
      <rect width="240" height="120" fill="var(--pc, #1d2b4f)" />
      <rect width="240" height="120" fill="#000" opacity={0.35} />
      <path d="M0 104 Q80 90 160 102 T240 100 V120 H0 Z" fill="var(--sc, #2a3d66)" />
      {Array.from({ length: p.sprouts }, (_, i) => (
        <circle key={"s" + i} cx={16 + i * 37} cy={18 + (i % 3) * 22} r="1.6" fill="#fff" />
      ))}
      {Array.from({ length: p.flowers }, (_, i) => (
        <circle key={"p" + i} cx={30 + i * 26} cy={60 - (i % 4) * 9} r={2.5 + (i % 2)} fill="var(--plc, #f0b35a)" />
      ))}
      {p.trees > 0 && (
        <polyline points={Array.from({ length: p.trees + 1 }, (_, i) => `${40 + i * 22},${30 + (i % 2) * 14}`).join(" ")}
                  stroke="#fff" strokeWidth="1" fill="none" opacity={0.8} />
      )}
      {p.pond && <circle cx="196" cy="30" r="13" fill="var(--tc, #f5efd6)" />}
      {p.birds && <path d="M120 16 l34 12" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity={0.9} />}
    </svg>
  );
}

function WorldPicture({ look, level, label }: { look: WorldLook; level: number; label: string }) {
  const say = useSay();
  if (look === "REEF") return <ReefPicture level={level} label={say.known(label)} />;
  if (look === "NIGHT_SKY") return <SkyPicture level={level} label={say.known(label)} />;
  return <IslandPicture level={level} label={say.known(label)} />;
}

function TownSummary({ code, name, town }: { code: string; name: string; town: Town }) {
  const say = useSay();
  return (
    <>
      <TownPicture town={town} season={townSeason(town, new Date())} />
      <p>{name}: {townLine(town, say)}</p>
      <Link className="btn btn-primary" href={"/town/" + encodeURIComponent(code)} prefetch={false} aria-label={say("Visit the town") + ": " + name}>{say("Visit the town")}</Link>
    </>
  );
}

/**
 * Gap 41: a world the whole class grows together. It grows with the questions the class answers, shared out per student, and only
 * ever grows. No student is named. A teacher shows one class; a student sees each of their own.
 */
/** {@code singular}/{@code plural}: Part run P23 phase 2, this card's title translated for the student's chosen language.
 *  {@code townOnly}: show nothing while IStopia is switched off. */
export function ClassWorldCard({ classCode, singular = "Class world", plural = "Class worlds", townOnly }: {
  classCode?: string; townOnly?: boolean; singular?: string; plural?: string;
}) {
  const say = useSay();
  const id = useId();
  const [scenes, setScenes] = useState<Scene[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lookError, setLookError] = useState<string | null>(null);
  useEffect(() => {
    const path = classCode ? "/api/v1/reports/classes/" + encodeURIComponent(classCode) + "/world" : "/api/v1/me/world";
    api<Scene | Scene[]>(path).then((r) => setScenes(Array.isArray(r) ? r : [r]))
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load the class world."));
  }, [classCode]);

  /** Part run P7: a teacher of the class picks how its world is drawn. */
  async function choose(look: WorldLook) {
    if (!classCode) return;
    setLookError(null);
    try {
      const now = await api<Scene>("/api/v1/reports/classes/" + encodeURIComponent(classCode) + "/world/look", { method: "PUT", body: { look } });
      setScenes([now]);
    } catch (e) {
      setLookError(e instanceof ApiError ? e.message : "Quiz could not change the picture. Try again.");
    }
  }

  if (error) return <div className="alert alert-danger" role="alert">{say.known(error)}</div>;
  if (!scenes || scenes.length === 0) return null;
  if (townOnly && !scenes.some((s) => s.townsOn)) return null;
  const title = scenes.every((s) => s.town) ? BRAND.town : say.known(scenes.length === 1 ? singular : plural);
  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {scenes.map((s) => (
        <div key={s.code} className="stack">
          {s.town ? <TownSummary code={s.code} name={s.name} town={s.town} /> : <WorldPicture look={lookOf(s)} level={s.level} label={say("{name} world, stage {n} of 7: {stage}", { name: s.name, n: s.level, stage: say.known(s.stage) })} />}
          {classCode && (
            <>
              <FloatingSelect id={id + "-look"} label={say("Picture for this class")} value={lookOf(s)}
                              onChange={(e) => void choose(e.target.value as WorldLook)}>
                {WORLD_LOOKS.map((l) => <option key={l.value} value={l.value}>{s.townsOn && l.value === "ISLAND" ? say("{town}: a building for each subject", { town: BRAND.town }) : say.known(l.label)}</option>)}
              </FloatingSelect>
              {lookError && <p className="field-error" role="alert">{say.known(lookError)}</p>}
            </>
          )}
          {!s.town && <p>{worldLine(s, say)}</p>}
          {!s.town && s.nextName && <progress max={100} value={s.progress} aria-label={say("Progress towards {name}", { name: say.known(s.nextName) })} style={{ width: "100%" }} />}
        </div>
      ))}
    </section>
  );
}
