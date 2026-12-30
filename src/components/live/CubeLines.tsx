"use client";

import { GradeChip } from "@/components/GradeChip";
import { type CSSProperties, type KeyboardEvent, memo, type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { useNow } from "@/components/live/OwnPace";
import { useOneTapAtATime, useReplay } from "@/components/live/payoffHooks";
import { Stage3D } from "@/components/live/Stage3D";
import { TeamBadge } from "@/components/Stage";
import {
  bestFirst, broughtText, countAt, countMs, type Cube, cubeAdvice, type CubeBoard, cubeClosedText, cubeDecidedText, type CubeEnding, type CubeMine, cubeNews, type CubePhone,
  cubeProblem, type CubeReport, type CubeSetupValue, type CubeTeam, CUBE_TEAM_COUNTS, cubeText, cubeWinnerText, type CubeView, droppedText, finishesLine, hintsShown, type HostCube,
  landingPlace, lastDropText, layerOf, linedPlaces, myPartLines, myTeamText, newCubeText, nextPeg, pegLabel, pegName, pegOf, pegRows, teamMarks, whatNowText,
} from "@/lib/cubeLines";
import { clock, type OwnHost, stuckText } from "@/lib/ownPace";
import { useSay } from "@/lib/say";
import "@/theme/own-pace.css";
import "@/theme/cube-lines.css";

/*
 * Cube Lines: the setup on the Own-pace card, the cube on the class screen, the pegs on the phone, the count and the
 * report. The game server decides every bead and line; these only draw what it says (lib/cubeLines.ts). Nothing here is
 * only a colour: each team has a shape and a letter, a line has a heavy outline, and every count is a number. The flat
 * picture, one grid for each layer, is the whole game; the 3D one (lib/stage3d/cubeScene.ts) is laid over it where the
 * device can draw it.
 */

/** three.js comes with it, so it is fetched only when a cube is on the screen. */
const loadCube3D = () => import("@/lib/stage3d/cubeScene").then((m) => m.openCube3D);

// ---------------------------------------------------------------- beads and the flat picture

/** A team's shape in a square one unit wide around 0, 0: ball, block, cone and ring, the same four in both pictures. */
function BeadShape({ team, mark }: { team: number; mark: string }) {
  return (
    <>
      {team === 2 ? <rect className="cu-body" x={-0.36} y={-0.36} width={0.72} height={0.72} rx={0.08} />
        : team === 3 ? <path className="cu-body" d="M0-.42.42.36H-.42Z" />
        : team === 4 ? <circle className="cu-body is-ring" r={0.31} /> : <circle className="cu-body" r={0.39} />}
      <text className="cu-letter" y={team === 3 ? 0.27 : 0.13}>{mark}</text>
    </>
  );
}

const teamClass = (team: number) => "team-" + team;

/** A team's bead beside its name, wherever teams are listed. */
function BeadMark({ team, mark }: { team: number; mark: string }) {
  return <svg className={"cu-mark " + teamClass(team)} viewBox="-.5 -.5 1 1" aria-hidden="true"><BeadShape team={team} mark={mark} /></svg>;
}

/** What is special about a place: part of a line, being counted now, just landed, or where the chosen bead would land. */
type Sign = "line" | "lit" | "new" | "ghost" | "column" | "";

/** One layer from above. Kept by its few values, so a bead redraws the one layer it fell on. */
const Layer = memo(function Layer({ size, teams, signs, marks, caption }: { size: number; teams: string; signs: string; marks: string; caption: string }) {
  const sign = signs.split(",") as Sign[];
  const letters = marks.split(",");
  return (
    <figure className="cu-layer">
      <svg viewBox={`-.12 -.12 ${size + 0.24} ${size + 0.3}`} aria-hidden="true">
        <rect className="cu-plate-side" x={-0.06} y={0.02} width={size + 0.12} height={size + 0.12} rx={0.3} />
        <rect className="cu-plate" x={-0.06} y={-0.06} width={size + 0.12} height={size + 0.12} rx={0.3} />
        {[...teams].map((digit, i) => {
          const team = Number(digit);
          return (
            <g key={i} className={(team > 0 ? teamClass(team) : "is-empty") + (sign[i] ? " is-" + sign[i] : "")} transform={`translate(${(i % size) + 0.5} ${Math.floor(i / size) + 0.5})`}>
              {sign[i] && <circle className="cu-sign" r={0.46} />}
              {team > 0 ? <g className="cu-bead"><BeadShape team={team} mark={letters[team] ?? ""} /></g> : <circle className="cu-socket" r={0.1} />}
            </g>
          );
        })}
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
});

/** The cube as one grid for each layer, the bottom one first. {@code label} says it in words. */
export function FlatCube({ cube, teams, turns = 0, chosen = 0, fresh, lit, label }: CubeView & { turns?: number; label: string }) {
  const say = useSay();
  const { size, places } = cube;
  const lined = useMemo(() => linedPlaces(cube), [cube]);
  const seen = pegRows(size, turns).flat();
  const landing = chosen ? landingPlace(cube, chosen) : 0;
  const signOf = (place: number): Sign => (lit?.includes(place) ? "lit" : place === landing ? "ghost" : fresh?.includes(place) ? "new" : lined.has(place) ? "line"
    : chosen > 0 && pegOf(place, size) === chosen ? "column" : "");
  const marks = teamMarks(teams).join(",");
  return (
    <div className="cu-layers" data-size={size} role="img" aria-label={label}>
      {Array.from({ length: size }, (_, up) => {
        const here = seen.map((peg) => up * size * size + peg);
        const caption = up === 0 ? say("Layer {n}, the bottom", { n: 1 }) : up === size - 1 ? say("Layer {n}, the top", { n: size }) : say("Layer {n}", { n: up + 1 });
        return <Layer key={up} size={size} teams={here.map((p) => places[p - 1]).join("")} signs={here.map(signOf).join(",")} marks={marks} caption={caption} />;
      })}
    </div>
  );
}

/** Each team's two figures: its lines, which decide, and its beads. */
function TeamFigures({ teams, count, winners }: { teams: CubeTeam[]; count?: (team: number) => number; winners?: number[] }) {
  const say = useSay();
  const marks = teamMarks(teams);
  return (
    <ul className="cu-teams" aria-label={say("Teams")}>
      {teams.map((t) => {
        const lines = count ? count(t.team) : t.lines;
        return (
          <li key={t.team} className={"gl-card cu-team" + (winners?.includes(t.team) ? " is-winner" : "")}>
            <BeadMark team={t.team} mark={marks[t.team]} />
            <span className="cu-name" dir="auto">{t.name}{winners?.includes(t.team) && <span aria-hidden="true"> 🏆</span>}</span>
            <span className="cu-figure"><b>{lines === 1 ? say("1 line") : say("{n} lines", { n: lines })}</b></span>
            <span className="cu-figure is-small">{t.members === 0 ? say("no players yet") : t.beads === 1 ? say("1 bead") : say("{n} beads", { n: t.beads })}</span>
          </li>
        );
      })}
    </ul>
  );
}

// ---------------------------------------------------------------- setup

/** Cube Lines on the Own-pace card: one switch, and its choices once it is on. {@code names}: the team names fields. */
export function CubeSetup({ value, onChange, minutes, look, teamNames, names, note }: {
  value: CubeSetupValue; onChange: (next: CubeSetupValue) => void; minutes: number; look: number; teamNames: string[]; names: ReactNode; note: string | null;
}) {
  const say = useSay();
  const id = useId();
  const set = (part: Partial<CubeSetupValue>) => onChange({ ...value, ...part });
  const problem = cubeProblem(value, teamNames, minutes, say);
  return (
    <div className="cu-setup">
      <label className="check">
        <input type="checkbox" checked={value.on} onChange={(e) => set({ on: e.target.checked })} />
        <span>{say("Make it Cube Lines")}{" "}
          <span className="muted">{say("(teams share one cube: a right answer earns beads, a bead drops onto a peg, and four in a row in any direction is a line)")}</span>{" "}<GradeChip game="CUBE" /></span>
      </label>
      {/* What the switch changed elsewhere on this card, said where the teacher is looking. */}
      <p className="muted" role="status">{note}</p>
      {value.on && (
        <>
          <p className="muted">{say("Every student needs their own device, and the class screen should be where everyone can see it.")}</p>
          <label htmlFor={id + "teams"} className="cu-label">{say("Teams")}</label>
          <select id={id + "teams"} value={value.teams} onChange={(e) => set({ teams: Number(e.target.value) })} aria-describedby={id + "teams-hint"}>
            {CUBE_TEAM_COUNTS.map((n) => <option key={n} value={n}>{say("{n} teams", { n })}</option>)}
          </select>
          <span id={id + "teams-hint"} className="muted">{say("Players are put in even teams as they join; you can move them in the lobby. A shorter team earns its beads a little faster.")}</span>
          {names}
          <label className="check">
            <input type="checkbox" checked={hintsShown(value, look)} onChange={(e) => set({ hints: e.target.checked })} />
            <span>{say("Show hints on the phones")}{" "}<span className="muted">{say("(marks the pegs that finish a line for the student's own team)")}</span></span>
          </label>
          <label htmlFor={id + "students"} className="cu-label">{say("About how many students will play")}</label>
          <input id={id + "students"} type="number" inputMode="numeric" min={1} max={500} value={value.students} aria-describedby={id + "hint"}
                 onChange={(e) => set({ students: Math.max(1, Math.min(500, Math.floor(Number(e.target.value)) || 1)) })} />
          <span id={id + "hint"} className="muted">{say("Only for the line below. The cube is set for the students who are there when you press Start.")}</span>
          <p className={"cu-estimate" + (problem ? " is-short" : "")} role="status">{problem ? problem.message : cubeAdvice(value, minutes, say)}</p>
          <p className="muted">{say("The team with the most lines wins. A full cube is put aside with its lines and a fresh one starts. Students get no places.")}</p>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the class screen

/**
 * The class screen while the round runs: the 3-2-1, then the cube filling, each team's figures and the clock. The only
 * student named is whoever dropped the last bead; {@code nameOf} gives the name this screen may show.
 */
export function CubeHost({ cube, own, serverNow, nameOf, onEnd }: {
  cube: HostCube; own: OwnHost | null; serverNow: () => number; nameOf: (id: string, name: string) => string; onEnd: () => void;
}) {
  const say = useSay();
  const now = useNow(serverNow, 500);
  const { board, last, fresh } = cube;
  const view = useMemo((): CubeView | null => (board ? { cube: board, teams: board.teams, fresh } : null), [board, fresh]);
  if (own && now < own.startsAt) {
    const n = Math.max(1, Math.ceil((own.startsAt - now) / 1000));
    return <div className="cu-count" role="status" aria-label={say("Starting in {n}", { n })}><b aria-hidden="true">{n}</b></div>;
  }
  if (!board || !view) return null;
  const left = own ? own.endsAt - now : 0;
  const news = own ? cubeNews(cube, left, own.moving, say) : "";
  return (
    <div className="cu">
      <ul className="cu-strip" aria-label={say("The class")}>
        <li className="cu-chip">{left <= 0 ? say("Time is up") : <>{say("Time left")} <b role="timer">{clock(left)}</b></>}</li>
        <li className="cu-chip">{say("Right answers")} <b>{own?.right ?? 0}</b></li>
        <li className="cu-chip">{say("Holding a bead")} <b>{cube.canDrop}</b></li>
        {own && own.offline > 0 && <li className="cu-chip">{say("Offline")} <b>{own.offline}</b></li>}
      </ul>
      <p className={"cu-news" + (news ? "" : " is-empty")} role="status">{news}</p>
      <div className="cu-stage">
        <div className="cu-picture">
          <Stage3D flat={<FlatCube {...view} label={cubeText(board, say)} />} load={loadCube3D} state={view} label={cubeText(board, say)} flatOnly={cube.flatOnly} idle />
          <p className={"cu-last" + (last && last.lines > 0 ? " is-line" : "")} dir="auto">
            {last && <BeadMark team={last.team} mark={teamMarks(board.teams)[last.team] ?? ""} />}
            {lastDropText(cube, last ? nameOf(last.id, last.name) : "", say)}
          </p>
        </div>
        <div className="cu-side">
          <TeamFigures teams={board.teams} />
          <p className="cu-rule">{say("Four in a row, in any direction, is a line. The most lines wins.")}</p>
          {own && own.stuck > 0 && <p className="cu-rule">{stuckText(own.stuck, say)}</p>}
          {own && left <= 0 && own.extraTime && <p className="cu-rule">{say("Some students have extra time and are still playing.")}</p>}
          <button type="button" className="gl-quiet" onClick={onEnd}>{say("End now")}</button>
        </div>
      </div>
    </div>
  );
}

/**
 * The count: each line lights up in the order it was made and its team's number goes up, then the winner. The result is
 * there at once for anyone who asked for less motion, with the count one press away. {@code onLine}: a line was counted.
 */
export function CubeEnd({ ending, quiet = false, cheer, onLine }: { ending: CubeEnding; quiet?: boolean; cheer?: ReactNode; onLine?: () => void }) {
  const say = useSay();
  const total = countMs(ending);
  const { playing, elapsed, play, skip } = useReplay(total, quiet);
  const [picked, setPicked] = useState(ending.cubes.length - 1);
  const now = playing ? countAt(ending, elapsed) : null;
  const counted = now?.counted ?? 0;
  const lineCounted = useRef(onLine);
  lineCounted.current = onLine;
  useEffect(() => {
    if (counted > 0) lineCounted.current?.();
  }, [counted]);
  const cube = now?.cube ?? ending.cubes[picked];
  const lit = now?.line?.places;
  const view = useMemo((): CubeView => ({ cube, teams: ending.teams, lit }), [cube, ending.teams, lit]);
  const label = playing ? say("The lines are counted in the order they were made.") : cubeText(cube, say);
  return (
    <div className="cu">
      {!playing && ending.winners.length > 0 && cheer}
      {/* The result is said once, when the count is over: the numbers that run up are for the eye. */}
      <div role="status" className="cu-result">
        {playing ? <p className="cu-winner">{say("Counting the lines")}</p> : (
          <>
            <h1 className="cu-winner">{cubeWinnerText(ending, say)}</h1>
            {cubeDecidedText(ending, say) && <p>{cubeDecidedText(ending, say)}</p>}
          </>
        )}
      </div>
      <div className="cu-stage">
        <div className="cu-picture">
          <Stage3D flat={<FlatCube {...view} label={label} />} load={loadCube3D} state={view} label={label} flatOnly={ending.flatOnly} />
          {!playing && ending.cubes.length > 1 && (
            <div className="cu-turns" role="group" aria-label={say("Which cube to show")}>
              {ending.cubes.map((c, i) => (
                <button key={c.cube} type="button" className="gl-quiet" aria-pressed={picked === i} onClick={() => setPicked(i)}>{say("Cube {n}", { n: c.cube })}</button>
              ))}
            </div>
          )}
        </div>
        <div className="cu-side">
          {/* While it counts the teams stay in their own order, so nobody reads the winner off the list before the end. */}
          <TeamFigures teams={playing ? ending.teams : bestFirst(ending.teams)} count={now?.count} winners={playing ? undefined : ending.winners} />
          {total > 0 && (playing ? <button type="button" className="gl-quiet" onClick={skip}>{say("Skip the count")}</button>
            : <button type="button" className="gl-quiet" onClick={play}>{say("Count again")}</button>)}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the phone

/** A little longer than the count itself, for a class screen that began it late. */
const COUNT_LATE_MS = 1_500;

/** The pegs from above, as buttons: one tab stop, the arrow keys move between them, and each says what is on it. */
function Pegs({ board, team, turns, chosen, onChoose }: { board: CubeBoard; team: number; turns: number; chosen: number; onChoose: (peg: number) => void }) {
  const say = useSay();
  const grid = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const { size } = board;
  const rows = pegRows(size, turns);
  const current = active || chosen || rows[0][0];
  const marks = teamMarks(board.teams);

  function keyed(e: KeyboardEvent<HTMLDivElement>) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const from = Number((e.target as HTMLElement).dataset?.peg);
    const next = from ? nextPeg(from, e.key, rows) : null;
    // No peg that way: the key is left alone, so it scrolls the page as it would anywhere.
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    const button = grid.current?.querySelector<HTMLElement>('[data-peg="' + next + '"]');
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  return (
    <div ref={grid} className="cu-pegs" style={{ "--n": size } as CSSProperties} role="grid" aria-label={say("The pegs from above")} aria-rowcount={size} aria-colcount={size} onKeyDown={keyed}>
      {rows.map((row, r) => (
        <div key={r} className="cu-row" role="row">
          {row.map((peg) => {
            const full = landingPlace(board, peg) === 0;
            const hint = !full && finishesLine(peg, board, team);
            return (
              <div key={peg} role="gridcell" className="cu-cell">
                <button type="button" className={"cu-peg" + (hint ? " is-hint" : "")} data-peg={peg} tabIndex={peg === current ? 0 : -1} aria-pressed={peg === chosen}
                        aria-disabled={full || undefined} aria-label={pegLabel(peg, board, team, say)} onFocus={() => setActive(peg)} onClick={() => onChoose(peg)}>
                  <span className="cu-peg-name">{pegName(peg, size)}{hint && <span className="cu-star" aria-hidden="true">★</span>}</span>
                  <span className="cu-pips" aria-hidden="true">
                    {Array.from({ length: size }, (_, up) => {
                      const at = board.places[up * size * size + peg - 1];
                      return at > 0 ? <BeadMark key={up} team={at} mark={marks[at] ?? ""} /> : <i key={up} />;
                    })}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/**
 * The cube on a phone: its picture, the pegs as buttons, and the bead to drop. Two steps on purpose: a tap chooses a peg
 * and shows where the bead would land, and only "Drop the bead" drops it, so a slip never costs a bead.
 */
export function DropPanel({ phone, more, onDrop }: { phone: CubePhone; more: boolean; onDrop: (peg: number, cube: number) => void }) {
  const say = useSay();
  const board = phone.board as CubeBoard;
  const [chosen, setChosen] = useState(0);
  /** Quarters walked round the cube: the picture and the pegs turn together, so "in front" is the same on both. */
  const [turns, setTurns] = useState(0);
  const { team, fresh } = phone;
  const view = useMemo((): CubeView => ({ cube: board, teams: board.teams, chosen, mine: team, fresh }), [board, chosen, team, fresh]);
  const { late, sendOnce } = useOneTapAtATime(phone.note);
  /** The layer the phone showed for the bead that is on its way. */
  const expected = useRef(0);
  const said = useRef<HTMLParagraphElement>(null);
  const ready = phone.beads > 0 && chosen > 0 && landingPlace(board, chosen) > 0;

  // The bead has landed: the next one starts with a choice of its own.
  useEffect(() => {
    if (!phone.note) return;
    if (phone.note.ok) setChosen(0);
    said.current?.scrollIntoView({ block: "nearest" });
  }, [phone.note]);

  function drop() {
    if (!ready) return;
    expected.current = layerOf(landingPlace(board, chosen), board.size);
    sendOnce(() => onDrop(chosen, board.cube));
  }

  const note = late ? say("The game has not answered yet. Check your connection, then drop the bead again.") : droppedText(phone, expected.current, say);
  const fullNews = newCubeText(board, say);
  return (
    <div className="cu-panel">
      <div className="cu-bar">
        <span className="cu-pill">{say("Beads: {n}", { n: phone.beads })}</span>
        <span className="cu-pill">{say("Cube {n}", { n: board.cube })}</span>
      </div>
      {fullNews && <p className="cu-said" role="status">{fullNews}</p>}
      <div className="cu-both">
        <Stage3D flat={<FlatCube {...view} turns={turns} label={cubeText(board, say)} />} load={loadCube3D} state={view} label={cubeText(board, say)} flatOnly={phone.flatOnly}
                 turns={turns} onTurns={setTurns} onTap={setChosen} />
        <Pegs board={board} team={phone.team} turns={turns} chosen={chosen} onChoose={setChosen} />
      </div>
      <div className="cu-drop">
        <p className={"cu-said" + (note && (late || !phone.note?.ok) ? " is-warn" : "")} role="status" ref={said}>{note}</p>
        <p className="cu-now" role="status">{whatNowText(phone, chosen, more, say)}</p>
        <button type="button" className="gl-btn" aria-disabled={ready ? undefined : true} onClick={drop}>{say("Drop the bead")}</button>
      </div>
      <ul className="cu-key" aria-label={say("The teams")}>
        {board.teams.map((t) => (
          <li key={t.team}><BeadMark team={t.team} mark={teamMarks(board.teams)[t.team]} /><span dir="auto">{t.name}</span> <b>{t.lines === 1 ? say("1 line") : say("{n} lines", { n: t.lines })}</b></li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The phone's beads while the questions run: what the student holds, how far the next one is, and the way to the cube,
 * which opens in a dialog over the question so that the student's place is kept.
 * {@code stage}: "result" while the last answer's result shows, "done" once this student has been through every question
 * (the cube is then simply shown for as long as it is open), "closed" once their time is up.
 */
export function CubePhoneBar({ phone, stage, onDrop }: { phone: CubePhone; stage: "question" | "result" | "done" | "closed"; onDrop: (peg: number, cube: number) => void }) {
  const say = useSay();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);
  if (!phone.board) return null;
  if (stage === "closed") return <div className="cu"><div className="cu-bar"><span className="cu-pill">{say("Beads: {n}", { n: phone.beads })}</span></div><p className="cu-said" role="status">{cubeClosedText(phone, say)}</p></div>;
  if (stage === "done") return <div className="cu gl-card cu-inline"><h2>{say("The cube")}</h2><DropPanel phone={phone} more={false} onDrop={onDrop} /></div>;
  return (
    <div className="cu">
      <div className="cu-bar">
        <span className="cu-pill">{say("Beads: {n}", { n: phone.beads })}</span>
        <span className="cu-next">
          <span id={titleId + "next"}>{say("Next bead")}</span>
          <span className="cu-meter" role="progressbar" aria-labelledby={titleId + "next"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={phone.percent} style={{ "--p": phone.percent + "%" } as CSSProperties}><i /></span>
        </span>
        <button type="button" className={(phone.beads > 0 ? "gl-btn" : "gl-quiet") + " cu-go"}
                onClick={() => { setOpen(true); requestAnimationFrame(() => ref.current?.showModal()); }}>
          {phone.beads > 0 ? say("Drop a bead") : say("See the cube")}
        </button>
      </div>
      {/* Always there, so that what an answer brought is read out as it is filled in. */}
      <p className="cu-gain" role="status">{stage === "result" ? broughtText(phone, say) : ""}</p>
      <dialog ref={ref} className="dialog cu-dialog" aria-labelledby={titleId} onClose={() => setOpen(false)}>
        {open && (
          <div className="dialog-body">
            <div className="cu-dialog-top">
              <h1 id={titleId}>{say("The cube")}</h1>
              <form method="dialog"><button className="btn btn-light" autoFocus>{say("Back to the questions")}</button></form>
            </div>
            <p>{say("The clock keeps running while you are here.")}</p>
            <DropPanel phone={phone} more onDrop={onDrop} />
          </div>
        )}
      </dialog>
    </div>
  );
}

/** A student's own ending: how their team did, and their own part. No place among students, and no losing screen. */
export function CubeFinal({ ending, mine, team, counted = false }: { ending: CubeEnding | null; mine: CubeMine | null; team: number; counted?: boolean }) {
  const say = useSay();
  const [told, setTold] = useState(counted);
  const count = ending ? countMs(ending) : 0;
  useEffect(() => {
    const id = window.setTimeout(() => setTold(true), count > 0 ? count + COUNT_LATE_MS : 0);
    return () => window.clearTimeout(id);
  }, [count]);
  const own = ending?.teams.find((t) => t.team === team);
  return (
    <>
      {/* The class screen counts the lines first: a phone that said who won at once would spoil it. */}
      {ending && <p className="gl-big" role="status">{told ? myTeamText(ending, team, say) : say("Look up at the class screen for the count.")}</p>}
      {own && <div className="gl-sub"><TeamBadge team={own.team} name={own.name} /></div>}
      {mine && <div className="gl-card cu-mine">{myPartLines(mine, say).map((line) => <p key={line}>{line}</p>)}</div>}
    </>
  );
}

// ---------------------------------------------------------------- the report

/** The report's cubes: how each one ended, each team's figures and each student's beads. */
export function CubeReportView({ report }: { report: CubeReport }) {
  const say = useSay();
  const { ending } = report;
  return (
    <section className="cu-report" aria-labelledby="report-cube">
      <h2 id="report-cube">{say("Cube Lines")}</h2>
      <p><b>{cubeWinnerText(ending, say)}</b> {cubeDecidedText(ending, say)}</p>
      {ending.cubes.map((cube) => (
        <div key={cube.cube} className="cu">
          <h3>{cubeText(cube, say)}</h3>
          <FlatCube cube={cube} teams={ending.teams} label={cubeText(cube, say)} />
        </div>
      ))}
      <p className="muted">{say("Each grid is one layer seen from above. A bead with a heavy ring is part of a line.")}</p>
      <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="report-cube-teams">
        <table>
          <caption id="report-cube-teams">{say("What each team made")}</caption>
          <thead>
            <tr>
              <th scope="col">{say("Team")}</th><th scope="col" className="num">{say("Lines")}</th><th scope="col" className="num">{say("Players")}</th>
              <th scope="col" className="num">{say("Beads earned")}</th><th scope="col" className="num">{say("Beads dropped")}</th><th scope="col" className="num">{say("Beads left over")}</th>
            </tr>
          </thead>
          <tbody>
            {report.teams.map((t) => (
              <tr key={t.team}>
                <th scope="row"><TeamBadge team={t.team} name={t.name} /></th>
                <td className="num">{t.lines}</td><td className="num">{t.members}</td><td className="num">{t.earned}</td><td className="num">{t.beads}</td><td className="num">{t.left}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">{say("Beads left over is the useful line: these are the beads students had earned and not dropped when the round ended. A student with some of them knew the answers and did not go to the cube.")}</p>
      <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="report-cube-students">
        <table>
          <caption id="report-cube-students">{say("What each student earned and dropped")}</caption>
          <thead>
            <tr>
              <th scope="col">{say("Student")}</th><th scope="col">{say("Team")}</th><th scope="col" className="num">{say("Beads earned")}</th>
              <th scope="col" className="num">{say("Beads dropped")}</th><th scope="col" className="num">{say("Beads left over")}</th>
            </tr>
          </thead>
          <tbody>
            {report.students.map((s, i) => (
              <tr key={i}>
                <th scope="row" dir="auto">{s.name}</th>
                <td>{s.team > 0 ? <TeamBadge team={s.team} name={ending.teams.find((t) => t.team === s.team)?.name} /> : "–"}</td>
                <td className="num">{s.beads}</td><td className="num">{s.dropped}</td><td className="num">{s.left}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">{say("Lines and beads are part of the game, not a mark: they never reach the gradebook.")}</p>
    </section>
  );
}
