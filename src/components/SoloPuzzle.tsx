"use client";

import { useMemo, useState } from "react";
import { DropPanel } from "@/components/live/CubeLines";
import { GameLook } from "@/components/live/GameLook";
import { PiecePhoneBar } from "@/components/live/PiecePhoneBar";
import { PlacePanel } from "@/components/live/TowerTeams";
import { broughtText } from "@/lib/cubeLines";
import { useSay } from "@/lib/say";
import { cubeAlone, goalText, type PieceNote, type PuzzleTurn, type PuzzleView, reachedText, towerAlone } from "@/lib/soloPuzzle";
import { blocksBroughtText } from "@/lib/towerTeams";

/**
 * A student's own cube or tower in an assignment: a bar beside the question with what they hold and their goal, and the board in
 * a dialog over it, so that their place is kept. After the last question the board is simply shown, for the pieces still held.
 * {@code turn}: what the answer just given brought, while its result shows. {@code onPlace} asks the API and says what came of it.
 */
export function SoloPuzzle({ puzzle, turn, finished, onPlace }: {
  puzzle: PuzzleView; turn: PuzzleTurn | null; finished: boolean;
  onPlace: (place: number, kind: number | null, placed: number) => Promise<PieceNote>;
}) {
  const say = useSay();
  const [note, setNote] = useState<PieceNote | null>(null);
  const cube = useMemo(() => cubeAlone(puzzle, turn, note, say), [puzzle, turn, note, say]);
  const tower = useMemo(() => towerAlone(puzzle, turn, note, say), [puzzle, turn, note, say]);
  const place = (at: number, kind: number | null) => { void onPlace(at, kind, puzzle.placed).then(setNote); };
  const stage = finished ? "done" : turn ? "result" : "question";
  const reached = reachedText(puzzle, note, say);
  const shared = { stage, percent: puzzle.percent, goal: goalText(puzzle, say), ready: puzzle.pieces > 0, clock: false, closed: "" } as const;
  if (!cube && !tower) return null;
  return (
    <GameLook grade={puzzle.grade} kind="compact" className="oasis-look">
      {cube && (
        <PiecePhoneBar {...shared} held={say("Beads: {n}", { n: puzzle.pieces })} next={say("Next bead")} brought={broughtText(cube, say)} title={say("Your cube")}
                       open={puzzle.pieces > 0 ? say("Drop a bead") : say("See the cube")}>
          {(more) => <>{reached && <p className="cu-reached" role="status">{reached}</p>}<DropPanel phone={cube} more={more} onDrop={(peg) => place(peg, null)} /></>}
        </PiecePhoneBar>
      )}
      {tower && (
        <PiecePhoneBar {...shared} held={say("Blocks: {n}", { n: puzzle.pieces })} next={say("Next block")} brought={blocksBroughtText(tower, say)} title={say("Your tower")}
                       open={puzzle.pieces > 0 ? say("Place a block") : say("See the tower")}>
          {(more) => <>{reached && <p className="cu-reached" role="status">{reached}</p>}<PlacePanel phone={tower} more={more} onPlace={(_, at, kind) => place(at, kind)} /></>}
        </PiecePhoneBar>
      )}
    </GameLook>
  );
}
