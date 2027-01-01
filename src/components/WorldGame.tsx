"use client";
import { useSay } from "@/lib/say";
import { useEffect, useRef, useCallback } from "react";

const TILE = 36;
const COLS = 20;
const ROWS = 12;
const PLAYER_COLORS = ["#4A90E2", "#E25B4A", "#50C878", "#FFB347", "#DA70D6", "#40E0D0"];

/** Canvas tile-map renderer for EXPLORE mode. No external engine. */
export default function WorldGame({
  mapIndex,
  positions,
  openDoors,
  myUserId,
  ended,
  onMove,
  onEnterDoor,
}: {
  mapIndex: number;
  positions: Record<string, [number, number]>;
  openDoors: string[];
  myUserId: string;
  ended: { winnerId: string; winnerName: string } | null;
  onMove: (x: number, y: number) => void;
  onEnterDoor: (doorId: string) => void;
}) {
  const say = useSay();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const posRef = useRef(positions);
  posRef.current = positions;

  // Static door/exit definitions mirroring WorldMaps.java
  const mapDef = MAPS[Math.min(4, Math.max(1, mapIndex))];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#f0ede8";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "#ddd";
    ctx.lineWidth = 0.5;
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath(); ctx.moveTo(x * TILE, 0); ctx.lineTo(x * TILE, ROWS * TILE); ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath(); ctx.moveTo(0, y * TILE); ctx.lineTo(COLS * TILE, y * TILE); ctx.stroke();
    }

    const [ex, ey] = mapDef.exit;
    ctx.fillStyle = "#FFD700";
    ctx.fillRect(ex * TILE + 2, ey * TILE + 2, TILE - 4, TILE - 4);
    ctx.fillStyle = "#555";
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("EXIT", ex * TILE + TILE / 2, ey * TILE + TILE / 2 + 5);

    for (const door of mapDef.doors) {
      const open = openDoors.includes(door.id);
      ctx.fillStyle = open ? "#90EE90" : "#FF6B6B";
      ctx.fillRect(door.x * TILE + 4, door.y * TILE + 4, TILE - 8, TILE - 8);
      ctx.fillStyle = "#333";
      ctx.font = "14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(open ? "✓" : "🔒", door.x * TILE + TILE / 2, door.y * TILE + TILE / 2 + 5);
    }

    const userIds = Object.keys(positions);
    userIds.forEach((uid, i) => {
      const pos = positions[uid];
      if (!pos) return;
      const [px, py] = pos;
      ctx.beginPath();
      ctx.arc(px * TILE + TILE / 2, py * TILE + TILE / 2, uid === myUserId ? 12 : 9, 0, Math.PI * 2);
      ctx.fillStyle = PLAYER_COLORS[i % PLAYER_COLORS.length];
      ctx.fill();
      if (uid === myUserId) {
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    });
  }, [mapDef, positions, openDoors, myUserId]);

  const tryMove = useCallback((nx: number, ny: number) => {
    if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) return;
    onMove(nx, ny);
    const door = mapDef.doors.find((d) => d.x === nx && d.y === ny && !openDoors.includes(d.id));
    if (door) onEnterDoor(door.id);
  }, [mapDef, openDoors, onMove, onEnterDoor]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const dirs: Record<string, [number, number]> = {
        ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1],
        ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0],
      };
      const dir = dirs[e.key];
      if (!dir) return;
      e.preventDefault();
      const [cx, cy] = posRef.current[myUserId] ?? [1, 1];
      tryMove(cx + dir[0], cy + dir[1]);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [myUserId, tryMove]);

  const joyMove = useCallback((dx: number, dy: number) => {
    const [cx, cy] = posRef.current[myUserId] ?? [1, 1];
    tryMove(cx + dx, cy + dy);
  }, [myUserId, tryMove]);

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, padding: 8, width: "100%" }}>
      {ended && (
        <div style={{ background: "var(--j-act)", color: "var(--j-light)", borderRadius: 12,
                      padding: "12px 24px", fontWeight: 700, fontSize: 18, textAlign: "center" }}>
          {ended.winnerId === myUserId
            ? say("🎉 You reached the exit!")
            : say("{name} reached the exit first!", { name: ended.winnerName })}
        </div>
      )}
      <div style={{ overflowX: "auto", maxWidth: "100%" }}>
        <canvas ref={canvasRef} width={COLS * TILE} height={ROWS * TILE}
                style={{ border: "2px solid var(--border-strong)", borderRadius: 8, display: "block" }} />
      </div>
      <div role="group" aria-label={say("Movement controls")}
           style={{ display: "grid", gridTemplateColumns: "repeat(3, 52px)", gridTemplateRows: "repeat(3, 52px)", gap: 6 }}>
        <span />
        <JoyBtn label="▲" aria-label={say("Move up")} onClick={() => joyMove(0, -1)} />
        <span />
        <JoyBtn label="◄" aria-label={say("Move left")} onClick={() => joyMove(-1, 0)} />
        <span />
        <JoyBtn label="►" aria-label={say("Move right")} onClick={() => joyMove(1, 0)} />
        <span />
        <JoyBtn label="▼" aria-label={say("Move down")} onClick={() => joyMove(0, 1)} />
        <span />
      </div>
    </div>
  );
}

function JoyBtn({ label, onClick, "aria-label": ariaLabel }: { label: string; "aria-label": string; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label={ariaLabel}
            style={{ width: 52, height: 52, fontSize: 18, borderRadius: 10,
                     border: "1px solid var(--border-strong)", background: "var(--card)", color: "var(--text)",
                     cursor: "pointer", touchAction: "manipulation", display: "flex",
                     alignItems: "center", justifyContent: "center" }}>
      {label}
    </button>
  );
}

type MapDef = { doors: { id: string; x: number; y: number }[]; exit: [number, number] };

const MAPS: Record<number, MapDef> = {
  1: { doors: [{ id: "d0", x: 7, y: 3 }, { id: "d1", x: 12, y: 6 }, { id: "d2", x: 8, y: 9 }], exit: [18, 10] },
  2: { doors: [{ id: "d0", x: 5, y: 3 }, { id: "d1", x: 7, y: 6 }, { id: "d2", x: 11, y: 9 }], exit: [18, 10] },
  3: { doors: [{ id: "d0", x: 3, y: 4 }, { id: "d1", x: 7, y: 6 }, { id: "d2", x: 9, y: 10 }], exit: [18, 9] },
  4: { doors: [{ id: "d0", x: 7, y: 3 }, { id: "d1", x: 10, y: 6 }, { id: "d2", x: 7, y: 9 }], exit: [18, 10] },
};
