"use client";

import { useSay } from "@/lib/say";
const COLS = 20;
const ROWS = 12;

type MapDef = { doors: { id: string; x: number; y: number }[]; exit: [number, number] };

const MAPS: Record<number, MapDef> = {
  1: { doors: [{ id: "d0", x: 7, y: 3 }, { id: "d1", x: 12, y: 6 }, { id: "d2", x: 8, y: 9 }], exit: [18, 10] },
  2: { doors: [{ id: "d0", x: 5, y: 3 }, { id: "d1", x: 7, y: 6 }, { id: "d2", x: 11, y: 9 }], exit: [18, 10] },
  3: { doors: [{ id: "d0", x: 3, y: 4 }, { id: "d1", x: 7, y: 6 }, { id: "d2", x: 9, y: 10 }], exit: [18, 9] },
  4: { doors: [{ id: "d0", x: 7, y: 3 }, { id: "d1", x: 10, y: 6 }, { id: "d2", x: 7, y: 9 }], exit: [18, 10] },
};

const PLAYER_COLORS = ["#4A90E2", "#E25B4A", "#50C878", "#FFB347", "#DA70D6", "#40E0D0"];
const W = 480;
const H = 240;
const TW = W / COLS;
const TH = H / ROWS;

/** SVG minimap for the teacher's view in EXPLORE mode. */
export default function WorldHost({
  mapIndex,
  positions,
  openDoors,
  ended,
  onEnd,
}: {
  mapIndex: number;
  positions: Record<string, [number, number]>;
  openDoors: string[];
  ended: { winnerName: string } | null;
  onEnd: () => void;
}) {
  const say = useSay();
  const mapDef = MAPS[Math.min(4, Math.max(1, mapIndex))];
  const userIds = Object.keys(positions);

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, padding: 16 }}>
      {ended && (
        <div style={{ background: "var(--j-act)", color: "var(--j-light)", borderRadius: 12,
                      padding: "12px 24px", fontWeight: 700, fontSize: 20, textAlign: "center" }}>{say("🎉 {winnerName} reached the exit!", { winnerName: ended.winnerName })}</div>
      )}
      <div>
        <p style={{ margin: "0 0 8px", fontWeight: 600, textAlign: "center" }}>
          {say("2D World")} — {say(userIds.length === 1 ? "{n} player" : "{n} players", { n: userIds.length })} •{" "}
          {say("{open}/{total} doors open", { open: openDoors.length, total: mapDef.doors.length })}
        </p>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H}
             style={{ border: "2px solid var(--border-strong)", borderRadius: 8, background: "#f0ede8", display: "block" }}>
          {/* Grid */}
          {Array.from({ length: COLS + 1 }, (_, i) => (
            <line key={`v${i}`} x1={i * TW} y1={0} x2={i * TW} y2={H} stroke="#ddd" strokeWidth={0.5} />
          ))}
          {Array.from({ length: ROWS + 1 }, (_, i) => (
            <line key={`h${i}`} x1={0} y1={i * TH} x2={W} y2={i * TH} stroke="#ddd" strokeWidth={0.5} />
          ))}
          {/* Exit */}
          <rect x={mapDef.exit[0] * TW + 1} y={mapDef.exit[1] * TH + 1}
                width={TW - 2} height={TH - 2} fill="#FFD700" rx={2} />
          <text x={mapDef.exit[0] * TW + TW / 2} y={mapDef.exit[1] * TH + TH / 2 + 3}
                textAnchor="middle" fontSize={8} fill="#555" fontWeight="bold">{say("EXIT")}</text>
          {/* Doors */}
          {mapDef.doors.map((door) => {
            const open = openDoors.includes(door.id);
            return (
              <g key={door.id}>
                <rect x={door.x * TW + 2} y={door.y * TH + 2}
                      width={TW - 4} height={TH - 4} fill={open ? "#90EE90" : "#FF6B6B"} rx={2} />
                <text x={door.x * TW + TW / 2} y={door.y * TH + TH / 2 + 3}
                      textAnchor="middle" fontSize={8} fill="#333">{open ? "✓" : "🔒"}</text>
              </g>
            );
          })}
          {/* Players */}
          {userIds.map((uid, i) => {
            const pos = positions[uid];
            if (!pos) return null;
            return (
              <circle key={uid}
                      cx={pos[0] * TW + TW / 2} cy={pos[1] * TH + TH / 2}
                      r={5} fill={PLAYER_COLORS[i % PLAYER_COLORS.length]} />
            );
          })}
        </svg>
      </div>
      <button type="button" className="gl-btn" onClick={onEnd}
              style={{ background: "var(--danger)", color: "var(--on-danger)" }}>{say("End game")}</button>
    </div>
  );
}
