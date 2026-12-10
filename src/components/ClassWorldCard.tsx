"use client";

import { useEffect, useId, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { parts, Scene, worldLine } from "@/lib/classWorld";

/** The scene of a class's world: ground, sprouts, flowers, trees, a pond and birds, each stage adding to the last. */
function WorldPicture({ level, label }: { level: number; label: string }) {
  const p = parts(level);
  return (
    <svg viewBox="0 0 240 120" role="img" aria-label={label} style={{ width: "100%", maxWidth: 420, height: "auto" }}>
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
 * Gap 41: a world the whole class grows together. It grows with the questions the class answers, shared out per student, and only
 * ever grows. No student is named. A teacher shows one class; a student sees each of their own.
 */
export function ClassWorldCard({ classCode }: { classCode?: string }) {
  const id = useId();
  const [scenes, setScenes] = useState<Scene[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const path = classCode ? "/api/v1/reports/classes/" + encodeURIComponent(classCode) + "/world" : "/api/v1/me/world";
    api<Scene | Scene[]>(path).then((r) => setScenes(Array.isArray(r) ? r : [r]))
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quizplayo could not load the class world."));
  }, [classCode]);

  if (error) return <div className="alert alert-danger" role="alert">{error}</div>;
  if (!scenes || scenes.length === 0) return null;
  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>{scenes.length === 1 ? "Class world" : "Class worlds"}</h2>
      {scenes.map((s) => (
        <div key={s.code} className="stack">
          <WorldPicture level={s.level} label={s.name + " world, stage " + s.level + " of 7: " + s.stage} />
          <p>{worldLine(s)}</p>
          {s.nextName && <progress max={100} value={s.progress} aria-label={"Progress towards " + s.nextName} style={{ width: "100%" }} />}
        </div>
      ))}
    </section>
  );
}
