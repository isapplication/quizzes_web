import { useId } from "react";
import type { Band } from "../../lib/gameLook";
import { useSay } from "@/lib/say";
import { type ClassStrike, drawWall, STRIKE_LABEL, type Wall, waitingText } from "../../lib/strike";

/*
 * The classroom screen of Strike and Shield (consent-gated-games-plan.md C5.3): every team's wall.
 *
 * It is a class's screen, so it is the one that must never say which student struck, or whose answer took a block
 * off. The server's `strike` field for this screen holds teams and numbers and no player at all, and neither does
 * anything drawn here. Walls move once a question, when every pick is in, so nothing on this screen moves with one
 * student's tap — the line under the walls says as much while the class waits.
 *
 * A wall is a row of blocks with its count in words beside it, so the picture is decoration and the numbers are
 * readable without it. A wall that fell is already standing again, full: no team is ever out, and the screen never
 * shows a team as beaten.
 */

/** One team's wall: its name, its blocks, its shields, and the walls it has banked. */
function WallRow({ wall, of }: { wall: Wall; of: number }) {
  const say = useSay();
  const drawn = drawWall(wall);
  return (
    <li className="strike-wall">
      <div className="strike-wall-top">
        <span className="strike-wall-name">{wall.name}</span>
        <span className="strike-wall-count">
          {say("{n} of {of} blocks", { n: drawn.blocks, of })}
          {drawn.shields > 0 && " · " + say(drawn.shields === 1 ? "{n} shield" : "{n} shields", { n: drawn.shields })}
          {wall.walls > 0 && " · " + say(wall.walls === 1 ? "{n} wall down" : "{n} walls down", { n: wall.walls })}
        </span>
      </div>
      <div className="strike-wall-row" aria-hidden="true">
        {Array.from({ length: drawn.blocks }, (_, i) => <span key={i} className="strike-cell" />)}
        {Array.from({ length: drawn.gaps }, (_, i) => <span key={"g" + i} className="strike-cell is-gone" />)}
        {Array.from({ length: drawn.shields }, (_, i) => <span key={"s" + i} className="strike-cell is-shield" />)}
      </div>
    </li>
  );
}

/**
 * The class's panel. {@code variant}: "host" (after a question: the walls and how the picks are coming in),
 * "lobby" (before the game: the walls as they start) or "final" (the podium: the walls as they ended).
 */
export function StrikeWalls({ strike, band, variant = "host" }: {
  strike: ClassStrike;
  band: Band;
  variant?: "host" | "lobby" | "final";
}) {
  const say = useSay();
  const titleId = useId();
  const note = variant === "host"
    ? say.known(waitingText(strike))
    : variant === "lobby"
      ? say("Every team starts behind a wall of {n} blocks.", { n: strike.of })
      : say("The walls as the game ended.");
  return (
    <div className={"strike-walls strike-walls-" + variant} data-band={band} aria-labelledby={titleId}>
      <h2 className="strike-walls-title" id={titleId}>
        <span className="strike-emblem" aria-hidden="true">🧱 </span>{say.known(STRIKE_LABEL)}
      </h2>
      <ul className="strike-wall-list">
        {strike.walls.map((w) => <WallRow key={w.team} wall={w} of={strike.of} />)}
      </ul>
      <p className="strike-walls-note">{say.known(note)}</p>
    </div>
  );
}
