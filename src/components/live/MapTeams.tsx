"use client";

import { GradeChip } from "@/components/GradeChip";
import { type CSSProperties, type KeyboardEvent, memo, type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { useNow } from "@/components/live/OwnPace";
import { TeamBadge } from "@/components/Stage";
import {
  bestFirst, boardMinWidth, boardSpan, boardText, canAfford, cellLabel, closedText, countNotes, decidedText, estimateBoard, gainedText, gardenText, heldLabel, type HostMap,
  MAP_SIZES, MAP_TEAM_COUNTS, type MapBoard, type MapEnding, type MapMine, mapNews, type MapPhone, mapProblem, type MapReport, type MapSetupValue, type MapSize,
  myPartLines, myTeamText, nearestCell, nextCell, nudgeText, plantable, plantText, placeOf, priceText, replayAt, replayMs, rowsOfCells, type Shape, sizeText, teamMark,
  type TeamLand, winnerText,
} from "@/lib/mapTeams";
import { clock, type OwnHost, stuckText } from "@/lib/ownPace";
import { useSay } from "@/lib/say";
import "@/theme/own-pace.css";
import "@/theme/map-teams.css";

/*
 * Map teams: the setup on the Own-pace card, the board on the class screen, the garden on the phone, the ending and the
 * report. The game server decides every tile, price and cell; these only draw what it says (lib/mapTeams.ts). Nothing
 * here is only a colour: a team's cells carry its letter and its pattern, a cell that can be planted shows its price, and
 * every count is a number. The class screen gets teams and totals and never a student's name.
 */

// ---------------------------------------------------------------- the board

const teamClass = (team: number) => (team > 0 ? " team-" + team : "");

/** One hexagon of a board nobody taps. Kept by its few values, so a board of 240 redraws only the cells that changed. */
const Cell = memo(function Cell({ x, y, team, mark, home, auto }: { x: number; y: number; team: number; mark: string; home: boolean; auto: boolean }) {
  return (
    <span className={"mt-cell" + teamClass(team) + (home ? " is-home" : "") + (auto ? " is-auto" : "")} style={{ "--x": x, "--y": y } as CSSProperties}>
      <span className="mt-hex">{team > 0 && <b>{mark}</b>}</span>
    </span>
  );
});

const boardStyle = (shape: Shape, more: CSSProperties = {}) => {
  const { across, down } = boardSpan(shape);
  return { "--across": across, "--ar": across / down, ...more } as CSSProperties;
};

/** The board as a picture. {@code label} says it in words; without one it is decoration beside words that already do. */
export function MapPicture({ board, owners = board.land.owners, auto, label }: { board: MapBoard; owners?: number[]; auto?: Set<number>; label?: string }) {
  const { teams } = board.land;
  return (
    <div className="mt-board" style={boardStyle(board)} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {owners.map((team, i) => {
        const { x, y } = placeOf(board, i + 1);
        return <Cell key={i} x={x} y={y} team={team} mark={team > 0 ? teamMark(teams, team) : ""} home={board.homes.includes(i + 1)} auto={auto?.has(i + 1) === true} />;
      })}
    </div>
  );
}

function Mark({ teams, team }: { teams: TeamLand[]; team: number }) {
  return <span className={"mt-mark" + teamClass(team)} aria-hidden="true"><b>{teamMark(teams, team)}</b></span>;
}

/** Each team's two figures: its cells, and its cells for each player, which is the one that decides. */
function TeamFigures({ teams, count, winners }: { teams: TeamLand[]; count?: (team: number) => number; winners?: number[] }) {
  const say = useSay();
  return (
    <ul className="mt-teams" aria-label={say("Teams")}>
      {teams.map((t) => (
        <li key={t.team} className={"gl-card mt-team" + (winners?.includes(t.team) ? " is-winner" : "")}>
          <Mark teams={teams} team={t.team} />
          <span className="mt-name" dir="auto">{t.name}{winners?.includes(t.team) && <span aria-hidden="true"> 🏆</span>}</span>
          <span className="mt-figure"><b>{count ? count(t.team) : t.cells}</b> <small>{say("cells")}</small></span>
          {!count && (t.members > 0 ? <span className="mt-figure is-each"><b>{t.each}</b> <small>{say("for each player")}</small></span>
            : <span className="mt-figure is-each"><small>{say("no players yet")}</small></span>)}
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------- setup

/** Map teams on the Own-pace card: one switch, and its choices once it is on. {@code names}: the team names fields. */
export function MapSetup({ value, onChange, minutes, teamNames, names, note }: {
  value: MapSetupValue; onChange: (next: MapSetupValue) => void; minutes: number; teamNames: string[]; names: ReactNode; note: string | null;
}) {
  const say = useSay();
  const id = useId();
  const set = (part: Partial<MapSetupValue>) => onChange({ ...value, ...part });
  const problem = mapProblem(value, teamNames, minutes, say);
  return (
    <div className="mt-setup">
      <label className="check">
        <input type="checkbox" checked={value.on} onChange={(e) => set({ on: e.target.checked })} />
        <span>{say("Make it Map teams")}{" "}
          <span className="muted">{say("(teams fill one board by answering: a right answer earns tiles, and tiles plant empty cells; nothing is ever taken from anyone)")}</span>{" "}<GradeChip game="MAP" /></span>
      </label>
      {/* What the switch changed elsewhere on this card, said where the teacher is looking. */}
      <p className="muted" role="status">{note}</p>
      {value.on && (
        <>
          <p className="muted">{say("Every student needs their own device, and the class screen should be where everyone can see it.")}</p>
          <label htmlFor={id + "teams"} className="mt-label">{say("Teams")}</label>
          <select id={id + "teams"} value={value.teams} onChange={(e) => set({ teams: Number(e.target.value) })} aria-describedby={id + "teams-hint"}>
            {MAP_TEAM_COUNTS.map((n) => <option key={n} value={n}>{say("{n} teams", { n })}</option>)}
          </select>
          <span id={id + "teams-hint"} className="muted">{say("Players are put in even teams as they join; you can move them in the lobby.")}</span>
          {names}
          <label htmlFor={id + "students"} className="mt-label">{say("About how many students will play")}</label>
          <input id={id + "students"} type="number" inputMode="numeric" min={1} max={500} value={value.students} aria-describedby={id + "hint"}
                 onChange={(e) => set({ students: Math.max(1, Math.min(500, Math.floor(Number(e.target.value)) || 1)) })} />
          <span id={id + "hint"} className="muted">{say("Only for the estimate below. The board is laid out for the students who are there when you press Start.")}</span>
          <fieldset className="mt-sizes">
            <legend>{say("Size of the board")}</legend>
            {(Object.keys(MAP_SIZES) as MapSize[]).map((size) => (
              <label key={size} className="check">
                <input type="radio" name={id + "size"} value={size} checked={value.size === size} onChange={() => set({ size })} />
                <span>{sizeText(size, say)}</span>
              </label>
            ))}
          </fieldset>
          <p className={"mt-estimate" + (problem ? " is-short" : "")} role="status">{problem ? problem.message : estimateBoard(value, say)}</p>
          <p className="muted">{say("The team with the most cells for each player wins. Students get no places, and the round ends early if the board is full.")}</p>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the class screen

/** The class screen while the round runs: the 3-2-1, then the board filling, each team's figures and the clock. No names. */
export function MapHost({ map, own, serverNow, onEnd }: { map: HostMap; own: OwnHost | null; serverNow: () => number; onEnd: () => void }) {
  const say = useSay();
  const now = useNow(serverNow, 500);
  const { board } = map;
  if (own && now < own.startsAt) {
    const n = Math.max(1, Math.ceil((own.startsAt - now) / 1000));
    return <div className="mt-count" role="status" aria-label={say("Starting in {n}", { n })}><b aria-hidden="true">{n}</b></div>;
  }
  if (!board) return null;
  const left = own ? own.endsAt - now : 0;
  const news = own ? mapNews(map, left, now, own.moving, say) : "";
  return (
    <div className="mt">
      <ul className="mt-strip" aria-label={say("The class")}>
        <li className="mt-chip">{left <= 0 ? say("Time is up") : <>{say("Time left")} <b role="timer">{clock(left)}</b></>}</li>
        <li className="mt-chip">{say("Right answers")} <b>{own?.right ?? 0}</b></li>
        <li className="mt-chip">{say("Ready to plant")} <b>{map.canPlant}</b></li>
        {own && own.offline > 0 && <li className="mt-chip">{say("Offline")} <b>{own.offline}</b></li>}
      </ul>
      <p className={"mt-news" + (news ? "" : " is-empty")} role="status">{news}</p>
      <div className="mt-stage">
        <MapPicture board={board} label={boardText(board, say)} />
        <div className="mt-side">
          <TeamFigures teams={board.land.teams} />
          <p className="mt-rule">{say("The most cells for each player wins.")}</p>
          {own && own.stuck > 0 && <p className="mt-rule">{stuckText(own.stuck, say)}</p>}
          {own && left <= 0 && own.extraTime && <p className="mt-rule">{say("Some students have extra time and are still playing.")}</p>}
          <button type="button" className="gl-quiet" onClick={onEnd}>{say("End now")}</button>
        </div>
      </div>
    </div>
  );
}

/**
 * The count: the board grows again in the order it was planted, each team's number with it, then the winner line. The
 * finished board and the result are there at once for anyone who asked for less motion, with the replay one press away.
 */
export function MapEnd({ ending, quiet = false, cheer }: { ending: MapEnding; quiet?: boolean; cheer?: ReactNode }) {
  const say = useSay();
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const total = replayMs(ending);
  useEffect(() => {
    if (total > 0 && !quiet && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) setStartedAt(performance.now());
  }, [total, quiet]);
  useEffect(() => {
    if (startedAt === null) return;
    const id = window.setInterval(() => {
      const t = performance.now() - startedAt;
      if (t >= total + 600) setStartedAt(null);
      else setElapsed(t);
    }, 100);
    return () => window.clearInterval(id);
  }, [startedAt, total]);
  const playing = startedAt !== null;
  const shown = playing ? replayAt(ending, elapsed) : null;
  const { board } = ending;
  const auto = useMemo(() => new Set(ending.order.filter((c) => c.auto).map((c) => c.cell)), [ending]);
  return (
    <div className="mt">
      {!playing && ending.winners.length > 0 && cheer}
      {/* The result is said once, when the count is over: the numbers that run up are for the eye. */}
      <div role="status" className="mt-result">
        {playing ? <p className="mt-winner">{say("Counting the cells")}</p> : (
          <>
            <h1 className="mt-winner">{winnerText(ending, say)}</h1>
            {decidedText(ending, say) && <p>{decidedText(ending, say)}</p>}
            {countNotes(ending, say).map((line) => <p key={line} className="mt-rule">{line}</p>)}
          </>
        )}
      </div>
      <div className="mt-stage">
        <MapPicture board={board} owners={shown?.owners} auto={auto} label={playing ? say("The board fills again in the order it was planted.") : boardText(board, say)} />
        <div className="mt-side">
          {/* While it plays the teams stay in their own order, so nobody reads the winner off the list before the count. */}
          <TeamFigures teams={playing ? board.land.teams : bestFirst(board.land.teams)} count={shown?.count} winners={playing ? undefined : ending.winners} />
          {total > 0 && (playing ? <button type="button" className="gl-quiet" onClick={() => setStartedAt(null)}>{say("Skip the replay")}</button>
            : <button type="button" className="gl-quiet" onClick={() => { setElapsed(0); setStartedAt(performance.now()); }}>{say("Play the replay")}</button>)}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the phone

/** A little longer than the count itself, for a class screen that began it late. */
const COUNT_MS = 1_500;
/** How long a tap waits for the game server before it may be tried again. */
const ANSWER_MS = 4_000;

/** The garden: the board as a scrolling grid with one tab stop, and the same cells as a numbered list. */
export function Garden({ phone, more, onPlant }: { phone: MapPhone; more: boolean; onPlant: (cell: number) => void }) {
  const say = useSay();
  const id = useId();
  const board = phone.board as MapBoard;
  const { cells } = useMemo(() => plantable(phone), [phone]);
  const open = useMemo(() => new Set(cells), [cells]);
  const rows = useMemo(() => rowsOfCells(board), [board.layout]); // eslint-disable-line react-hooks/exhaustive-deps
  const [active, setActive] = useState(0);
  const [late, setLate] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const last = useRef<"grid" | "list" | null>(null);
  const sent = useRef<number | null>(null);
  const afford = canAfford(phone.tiles);
  const home = board.homes[phone.team - 1] ?? 0;
  const current = nearestCell(active || home, board, cells);
  const teams = board.land.teams;

  // An answer has come: the next tap may go, and whatever was said here about waiting is over.
  useEffect(() => {
    if (sent.current !== null) window.clearTimeout(sent.current);
    sent.current = null;
    setLate(false);
  }, [phone.note]);
  useEffect(() => () => { if (sent.current !== null) window.clearTimeout(sent.current); }, []);
  // The student's own land comes into view first: a big board opens on their side of it, not on a far corner.
  useEffect(() => {
    // The dialog around it is shown in the next frame, asked for just before this one; nothing scrolls before that.
    const id = requestAnimationFrame(() => {
      panel.current?.querySelector('[data-grid-cell="' + current + '"]')?.scrollIntoView({ block: "nearest", inline: "center" });
    });
    return () => cancelAnimationFrame(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // A planted cell is no longer a button, and the focus was on it: it moves to the nearest cell that can be planted.
  useEffect(() => {
    const box = panel.current;
    if (!box || !last.current || current < 1) return;
    const at = document.activeElement;
    if (at && at !== document.body && box.contains(at)) return;
    box.querySelector<HTMLElement>("[data-" + last.current + '-cell="' + current + '"]')?.focus({ preventScroll: last.current === "list" });
  }, [current, cells]);

  function plant(cell: number, from: "grid" | "list") {
    last.current = from;
    setActive(cell);
    // One tap at a time: a double tap must not come back as "your own team got there first".
    if (sent.current !== null) return;
    sent.current = window.setTimeout(() => { sent.current = null; setLate(true); }, ANSWER_MS);
    setLate(false);
    onPlant(cell);
  }

  function keyed(e: KeyboardEvent<HTMLDivElement>) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    // From the cell that has the focus, not from what was last drawn: two quick presses must not start from the same place.
    const from = Number((e.target as HTMLElement).dataset?.gridCell);
    const next = from ? nextCell(from, e.key, board, cells) : null;
    // Nothing to plant that way: the key is left alone, so it scrolls the board as it would anywhere.
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    const button = panel.current?.querySelector<HTMLElement>('[data-grid-cell="' + next + '"]');
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  const note = late ? say("The game has not answered yet. Check your connection, then tap the cell again.") : plantText(phone, say);
  return (
    <div className="mt-garden" ref={panel}>
      <div className="mt-bar">
        <span className="mt-pill">{say("Tiles: {n}", { n: phone.tiles.tiles })}</span>
        {cells.length > 0 && <span className="mt-pill">{say("Next cell")} · {priceText(phone.tiles, say)}</span>}
      </div>
      <p>{gardenText(phone, more, say)}</p>
      <p className={"mt-said" + (note && (late || !phone.note?.ok) ? " is-warn" : "")} role="status">{note}</p>
      <div className="mt-scroll" role="region" tabIndex={0} aria-label={say("The board. It scrolls when it is wider than the screen.")}>
        <div className="mt-board" style={boardStyle(board, { minWidth: boardMinWidth(board) })} role="grid" aria-label={boardText(board, say)}
             aria-rowcount={board.rows} aria-colcount={board.cols} onKeyDown={keyed}>
          {rows.map((row, r) => (
            <div key={r} className="mt-row" role="row">
              {row.map((n) => {
                const { x, y } = placeOf(board, n);
                const team = board.land.owners[n - 1] ?? 0;
                return (
                  <div key={n} role="gridcell" aria-label={open.has(n) ? undefined : heldLabel(n, board, say)} style={{ "--x": x, "--y": y } as CSSProperties}
                       className={"mt-cell" + teamClass(team) + (board.homes.includes(n) ? " is-home" : "") + (open.has(n) ? " is-open" : "")}>
                    {open.has(n) ? (
                      <button type="button" className="mt-hex" data-grid-cell={n} tabIndex={n === current ? 0 : -1} aria-disabled={afford ? undefined : true}
                              aria-label={cellLabel(n, board, say) + ". " + priceText(phone.tiles, say)} onFocus={() => setActive(n)} onClick={() => plant(n, "grid")}>
                        <span className="mt-no">{n}</span>
                        <span className="mt-price"><i className="mt-tile" />{phone.tiles.price}</span>
                      </button>
                    ) : <span className="mt-hex" aria-hidden="true">{team > 0 ? <b>{teamMark(teams, team)}</b> : null}</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <ul className="mt-key" aria-label={say("The teams")}>
        {teams.map((t) => <li key={t.team}><Mark teams={teams} team={t.team} /><span dir="auto">{t.name}</span> <b>{t.cells}</b></li>)}
      </ul>
      {cells.length > 0 && (
        <section aria-labelledby={id + "list"} className="mt-garden">
          <h2 id={id + "list"}>{say("Or choose a cell by its number")}</h2>
          <ul className="mt-list">
            {cells.map((n) => (
              <li key={n}>
                <button type="button" className="mt-item" data-list-cell={n} aria-disabled={afford ? undefined : true} onClick={() => plant(n, "list")}>
                  <span>{cellLabel(n, board, say)}</span> <span className="mt-needs">{priceText(phone.tiles, say)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/**
 * The phone's tiles while the questions run: what the student holds, what the last answer earned, and the way to the
 * garden, which opens in a dialog over the question so that the student's place is kept.
 * {@code stage}: "result" while the last answer's result shows, "done" once this student has been through every question
 * (the garden is then simply shown for as long as it is open), "closed" once their time is up.
 */
export function MapPhoneBar({ phone, stage, onPlant }: { phone: MapPhone; stage: "question" | "result" | "done" | "closed"; onPlant: (cell: number) => void }) {
  const say = useSay();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);
  if (!phone.board) return null;
  if (stage === "closed") return <div className="mt"><div className="mt-bar"><span className="mt-pill">{say("Tiles: {n}", { n: phone.tiles.tiles })}</span></div><p className="mt-said" role="status">{closedText(phone, say)}</p></div>;
  if (stage === "done") return <div className="mt gl-card mt-inline"><h2>{say("Your garden")}</h2><Garden phone={phone} more={false} onPlant={onPlant} /></div>;
  const gained = stage === "result" ? gainedText(phone.gained, say) : "";
  const nudge = nudgeText(phone, say);
  const ready = canAfford(phone.tiles) && plantable(phone).cells.length > 0;
  return (
    <div className="mt">
      <div className="mt-bar">
        <span className="mt-pill">{say("Tiles: {n}", { n: phone.tiles.tiles })}</span>
        {/* Always there, so that what an answer earned is read out as it is filled in. */}
        <span className="mt-gain" role="status">{gained}</span>
        <button type="button" className={(ready ? "gl-btn" : "gl-quiet") + " mt-go"}
                onClick={() => { setOpen(true); requestAnimationFrame(() => ref.current?.showModal()); }}>
          {ready ? say("Go and plant") : say("See the garden")}
        </button>
      </div>
      {nudge && <p className="mt-nudge">{nudge}</p>}
      <dialog ref={ref} className="dialog mt-dialog" aria-labelledby={titleId} onClose={() => setOpen(false)}>
        {open && (
          <div className="dialog-body">
            <div className="mt-dialog-top">
              <h1 id={titleId}>{say("Your garden")}</h1>
              <form method="dialog"><button className="btn btn-light" autoFocus>{say("Back to the questions")}</button></form>
            </div>
            <p>{say("The clock keeps running while you are here.")}</p>
            <Garden phone={phone} more onPlant={onPlant} />
          </div>
        )}
      </dialog>
    </div>
  );
}

/** A student's own ending: how their team did, and their own part. No place among students, and no losing screen. */
export function MapFinal({ ending, mine, team, counted = false }: { ending: MapEnding | null; mine: MapMine | null; team: number; counted?: boolean }) {
  const say = useSay();
  const [told, setTold] = useState(counted);
  const count = ending ? replayMs(ending) : 0;
  useEffect(() => {
    const id = window.setTimeout(() => setTold(true), count > 0 ? count + COUNT_MS : 0);
    return () => window.clearTimeout(id);
  }, [count]);
  const land = ending?.board.land;
  const own = land?.teams.find((t) => t.team === team);
  return (
    <>
      {/* The class screen counts the board first: a phone that said who won at once would spoil it. */}
      {ending && <p className="gl-big" role="status">{told ? myTeamText(ending, team, say) : say("Look up at the class screen for the count.")}</p>}
      {own && <div className="gl-sub"><TeamBadge team={own.team} name={own.name} /></div>}
      {mine && <div className="gl-card mt-mine">{myPartLines(mine, say).map((line) => <p key={line}>{line}</p>)}</div>}
      {ending && told && <div className="mt mt-final"><MapPicture board={ending.board} label={boardText(ending.board, say)} /></div>}
    </>
  );
}

// ---------------------------------------------------------------- the report

/** The report's board: how it ended, each team's figures and each student's, with automatic planting always shown as such. */
export function MapReportView({ report }: { report: MapReport }) {
  const say = useSay();
  const { ending } = report;
  const auto = useMemo(() => new Set(ending.order.filter((c) => c.auto).map((c) => c.cell)), [ending]);
  const teams = ending.board.land.teams;
  return (
    <section className="mt-report" aria-labelledby="report-map">
      <h2 id="report-map">{say("Map teams")}</h2>
      <p><b>{winnerText(ending, say)}</b> {decidedText(ending, say)}</p>
      {countNotes(ending, say).map((line) => <p key={line}>{line}</p>)}
      <div className="mt"><MapPicture board={ending.board} auto={auto} label={boardText(ending.board, say)} /></div>
      <ul className="mt-key">
        {teams.map((t) => <li key={t.team}><Mark teams={teams} team={t.team} /><span dir="auto">{t.name}</span></li>)}
        {auto.size > 0 && <li><span className="mt-mark is-auto" aria-hidden="true"><b>+</b></span>{say("A dashed ring: planted at the end with tiles that were not spent")}</li>}
      </ul>
      <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="report-map-teams">
        <table>
          <caption id="report-map-teams">{say("What each team grew")}</caption>
          <thead>
            <tr>
              <th scope="col">{say("Team")}</th><th scope="col" className="num">{say("Cells")}</th><th scope="col" className="num">{say("Cells for each player")}</th>
              <th scope="col" className="num">{say("Players")}</th><th scope="col" className="num">{say("Students who planted")}</th>
              <th scope="col" className="num">{say("Tiles earned")}</th><th scope="col" className="num">{say("Tiles left over")}</th>
            </tr>
          </thead>
          <tbody>
            {report.teams.map((t) => (
              <tr key={t.team}>
                <th scope="row"><TeamBadge team={t.team} name={t.name} /></th>
                <td className="num">{t.cells}</td><td className="num">{t.members > 0 ? t.each : "–"}</td><td className="num">{t.members}</td><td className="num">{t.planters}</td>
                <td className="num">{t.earned}</td><td className="num">{t.left}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">{say("Tiles left over is the useful line: these are the tiles students had earned and not spent when the round ended. A student with many of them knew the answers and did not go to the garden.")}</p>
      <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="report-map-students">
        <table>
          <caption id="report-map-students">{say("What each student earned and planted")}</caption>
          <thead>
            <tr>
              <th scope="col">{say("Student")}</th><th scope="col">{say("Team")}</th><th scope="col" className="num">{say("Tiles earned")}</th>
              <th scope="col" className="num">{say("Cells planted")}</th><th scope="col" className="num">{say("Tiles left over")}</th>
              <th scope="col" className="num">{say("Planted for them at the end")}</th>
            </tr>
          </thead>
          <tbody>
            {report.students.map((s, i) => (
              <tr key={i}>
                <th scope="row" dir="auto">{s.name}</th>
                <td>{s.team > 0 ? <TeamBadge team={s.team} name={teams.find((t) => t.team === s.team)?.name} /> : "–"}</td>
                <td className="num">{s.tiles}</td><td className="num">{s.cells}</td><td className="num">{s.tilesLeft}</td><td className="num">{s.cellsAtEnd}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">{say("Cells and tiles are part of the game, not a mark: they never reach the gradebook.")}</p>
    </section>
  );
}
