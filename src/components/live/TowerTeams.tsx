"use client";

import { GradeChip } from "@/components/GradeChip";
import { type CSSProperties, type KeyboardEvent, memo, type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { BeadMark, BeadShape } from "@/components/live/CubeLines";
import { useNow } from "@/components/live/OwnPace";
import { useOneTapAtATime, useReplay } from "@/components/live/payoffHooks";
import { PiecePhoneBar, type PieceStage } from "@/components/live/PiecePhoneBar";
import { Stage3D } from "@/components/live/Stage3D";
import { TeamBadge } from "@/components/Stage";
import { nextPeg, pegRows } from "@/lib/cubeLines";
import { clock, type OwnHost, stuckText } from "@/lib/ownPace";
import { useSay } from "@/lib/say";
import {
  blocksBroughtText, floorHeight, floorsUpAt, foldsAcross, foldText, type HostTowers, kindName, lastBlockText, matchingKind, matchText, myBlocksLines, myTowerText, openFloorOf, placedText,
  placeLabel, placeName, riseMs, shownFloors, tallestFirst, type TeamTower, towerAdvice, type TowerBoard, towerClosedText, towerDecidedText, type TowerEnding, towerHintsShown, TOWER_KINDS,
  towerMarks, type TowerMine, towerNews, towerNowText, towerOf, type TowerPhone, towerProblem, type TowerReport, type TowerSetupValue, towersText, towersUpTo, TOWER_TEAM_COUNTS, towerText,
  type TowerView, towerWinnerText,
} from "@/lib/towerTeams";
import "@/theme/own-pace.css";
import "@/theme/cube-lines.css";
import "@/theme/tower-teams.css";

/*
 * Tower teams: the setup on the Own-pace card, the towers on the class screen, the open floor on the phone, the end and the
 * report. The game server decides every block and height; these only draw what it says (lib/towerTeams.ts). The bar, the
 * chips and the lists are Cube Lines' own (cu-), so the two games of the same family look alike; the towers are tw-.
 * Nothing here is only a colour: a kind is drawn differently, a team has its shape and letter, a matching floor has a band
 * and a diamond, and every count is a number. The flat picture, the towers from the front, is the whole game; the 3D one
 * (lib/stage3d/towerScene.ts) is laid over it where the device can draw it.
 */

/** three.js comes with it, so it is fetched only when a tower is on the screen. */
const loadTowers3D = () => import("@/lib/stage3d/towerScene").then((m) => m.openTowers3D);

// ---------------------------------------------------------------- blocks

/** A place is one unit wide. How high a floor stands, and a matching one twice that. */
const FLOOR = 0.66;
const DECK = 0.1;

/** A block from the front, one unit wide and {@code high} up from 0, 0: courses of stone, a window, or a garden. */
function KindFace({ kind, high }: { kind: number; high: number }) {
  const courses = Math.max(2, Math.round(high / 0.33));
  const course = high / courses;
  if (kind === 1) {
    return (
      <g className="tw-stone">
        <rect className="tw-wall" x={0} y={-high} width={1} height={high} />
        {Array.from({ length: courses }, (_, i) => (
          <path key={i} className="tw-joint" d={`M0 ${-i * course}H1M${i % 2 ? 0.3 : 0.62} ${-i * course}v${-course}`} />
        ))}
      </g>
    );
  }
  if (kind === 2) {
    return (
      <g className="tw-window">
        <rect className="tw-wall" x={0} y={-high} width={1} height={high} />
        <path className="tw-pane" d={`M.2 -.1V${-(high - 0.32)}a.3 .22 0 0 1 .6 0V-.1z`} />
        <path className="tw-bar" d={`M.5 -.1V${-(high - 0.1)}M.2 ${-high * 0.46}H.8`} />
      </g>
    );
  }
  const leaves = high - 0.2;
  return (
    <g className="tw-garden">
      <rect className="tw-wall" x={0} y={-high} width={1} height={high} />
      {[0.24, 0.5, 0.76].map((x, i) => {
        const top = i === 1 ? leaves : leaves * 0.72;
        return <path key={x} className="tw-leaf" d={`M${x} -.2C${x - 0.24} ${-0.2 - top * 0.45} ${x - 0.1} ${-top} ${x} ${-0.08 - top}C${x + 0.1} ${-top} ${x + 0.24} ${-0.2 - top * 0.45} ${x} -.2z`} />;
      })}
      <rect className="tw-box" x={0.06} y={-0.26} width={0.88} height={0.2} rx={0.04} />
    </g>
  );
}

const teamClass = (team: number) => "team-" + team;

/** A kind as a small picture, in the student's own team colour. */
function KindMark({ kind }: { kind: number }) {
  return <svg className="tw-kind-mark" viewBox="-.04 -.88 1.08 .92" aria-hidden="true"><KindFace kind={kind} high={0.84} /></svg>;
}

// ---------------------------------------------------------------- the flat picture

/** One tower from the front, its foot at 0, 0 and its middle over it. Kept by its few values, so a block redraws one tower. */
const Elevation = memo(function Elevation({ size, tower, mark, close, roofed, chosen, kind }: {
  size: number; tower: TeamTower; mark: string; close: boolean; roofed: boolean; chosen: number; kind: number;
}) {
  const half = size / 2;
  /** The near row: what one sees from the front. */
  const near = (kinds: number[]) => kinds.slice(-size);
  let up = 0;
  const floors = shownFloors(tower, close).map(({ floor, is }) => {
    const at = up;
    const high = floorHeight(is) * FLOOR;
    up += high;
    return { floor, is, at, high };
  });
  const front = size * (size - 1);
  return (
    <g className={teamClass(tower.team)}>
      <rect className="tw-foot" x={-half - 0.3} y={0} width={size + 0.6} height={0.22} rx={0.06} />
      {/* From the top down, so that the diamond on a cornice lies over the floor above it. */}
      {[...floors].reverse().map(({ floor, is, at, high }) => (
        <g key={floor} className={"tw-floor" + (is.matching ? " is-matching" : "")} transform={`translate(${-half} ${-at})`}>
          <g className="tw-rise">
            {near(is.kinds).map((k, i) => <g key={i} transform={`translate(${i} 0)`}><KindFace kind={k} high={high - DECK} /></g>)}
            <rect className="tw-ledge" x={-0.08} y={-high} width={size + 0.16} height={DECK} />
            {is.matching && (
              <>
                <path className="tw-band" d={`M-.08 0V${-high}M${size + 0.08} 0V${-high}`} />
                <path className="tw-diamond" d={`M${half} ${-high - 0.17}l.22 .22 -.22 .22 -.22 -.22z`} />
              </>
            )}
          </g>
        </g>
      ))}
      <g transform={`translate(${-half} ${-up})`}>
        {near(tower.open).map((k, i) => {
          const isChosen = chosen === front + i + 1;
          return (
            <g key={i} transform={`translate(${i} 0)`}>
              {k > 0 ? <g className="tw-new"><KindFace kind={k} high={FLOOR - DECK} /></g>
                : <rect className={"tw-free" + (isChosen ? " is-chosen" : "")} x={0.06} y={-(FLOOR - DECK)} width={0.88} height={FLOOR - DECK - 0.03} />}
              {k === 0 && isChosen && kind > 0 && <g className="tw-ghost"><KindFace kind={kind} high={FLOOR - DECK} /></g>}
            </g>
          );
        })}
        {roofed && <path className="tw-roof" d={`M-.2 ${-FLOOR}H${size + 0.2}L${half} ${-FLOOR - 0.8}z`} />}
        <path className="tw-pole" d={`M${size} 0V${-FLOOR - (roofed ? 0.95 : 0.55)}`} />
        <g transform={`translate(${size} ${-FLOOR - (roofed ? 1.3 : 0.9)}) scale(.95)`}><BeadShape team={tower.team} mark={mark} /></g>
      </g>
    </g>
  );
});

/** The open floor from above, with its fold line. */
function FloorPlan({ size, tower }: { size: number; tower: TeamTower }) {
  const middle = size / 2;
  return (
    <svg className={"tw-plan " + teamClass(tower.team)} viewBox={`-.15 -.15 ${size + 0.3} ${size + 0.3}`} aria-hidden="true">
      <rect className="tw-deck" x={-0.08} y={-0.08} width={size + 0.16} height={size + 0.16} rx={0.12} />
      {tower.open.map((kind, i) => (
        <g key={i} transform={`translate(${(i % size) + 0.07} ${Math.floor(i / size) + 0.93}) scale(.86)`}>
          {kind > 0 ? <KindFace kind={kind} high={1} /> : <rect className="tw-free" x={0.04} y={-0.96} width={0.92} height={0.92} />}
        </g>
      ))}
      <path className="tw-fold" d={foldsAcross(openFloorOf(tower)) ? `M${middle} -.15V${size + 0.15}` : `M-.15 ${middle}H${size + 0.15}`} />
    </svg>
  );
}

/** Heights a ruler has room for: every one while the towers are low, then every second, then every fifth. */
const rulerStep = (top: number) => (top <= 6 ? 1 : top <= 14 ? 2 : 5);

/** The towers from the front on one ground, with a ruler, and each open floor from above. {@code label} says it in words. */
export function FlatTowers({ size, towers, marks = towerMarks(towers), close = false, chosen = 0, kind = 0, roofed, label }: TowerView & { label: string }) {
  const plot = size + 1.5;
  const tops = towers.map((t) => shownFloors(t, close).reduce((sum, { is }) => sum + floorHeight(is), 0));
  const top = Math.max(close ? 2 : 4, ...tops);
  const high = (top + 1) * FLOOR + (roofed?.length ? 1.95 : 1.6);
  const ruler = close ? 0 : 0.9;
  const wide = plot * towers.length + ruler;
  const step = rulerStep(top);
  return (
    <div className="tw-flat" role="img" aria-label={label} style={{ "--teams": towers.length, "--ruler": (100 * ruler) / wide + "%" } as CSSProperties}>
      <svg className="tw-front" viewBox={`${-ruler} ${-high} ${wide} ${high + 0.4}`} aria-hidden="true">
        {!close && Array.from({ length: Math.floor(top / step) }, (_, i) => (i + 1) * step).map((n) => (
          <g key={n}><path className="tw-rule" d={`M0 ${-n * FLOOR}H${wide - ruler}`} /><text className="tw-rule-n" x={-0.12} y={-n * FLOOR + 0.14}>{n}</text></g>
        ))}
        <path className="tw-ground" d={`M${-ruler} .22H${wide}`} />
        {towers.map((t, i) => (
          <g key={t.team} transform={`translate(${plot * (i + 0.5)} 0)`}>
            <Elevation size={size} tower={t} mark={marks[t.team] ?? ""} close={close} roofed={roofed?.includes(t.team) === true} chosen={chosen} kind={kind} />
          </g>
        ))}
      </svg>
      {!close && <div className="tw-plans">{towers.map((t) => <FloorPlan key={t.team} size={size} tower={t} />)}</div>}
    </div>
  );
}

/** Each team's figures: its height, which decides, and what it is made of. */
function TowerFigures({ towers, winners }: { towers: TeamTower[]; winners?: number[] }) {
  const say = useSay();
  const marks = towerMarks(towers);
  return (
    <ul className="cu-teams" aria-label={say("Teams")}>
      {towers.map((t) => (
        <li key={t.team} className={"gl-card cu-team" + (winners?.includes(t.team) ? " is-winner" : "")}>
          <BeadMark team={t.team} mark={marks[t.team]} />
          <span className="cu-name" dir="auto">{t.name}{winners?.includes(t.team) && <span aria-hidden="true"> 🏆</span>}</span>
          <span className="cu-figure"><b>{say("{n} high", { n: t.height })}</b></span>
          <span className="cu-figure is-small">{t.members === 0 && t.blocks === 0 ? say("no players yet") : say("Floors: {n}. Matching: {m}.", { n: t.floors.length, m: t.floors.filter((f) => f.matching).length })}</span>
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------- setup

/** Tower teams on the Own-pace card: one switch, and its choices once it is on. {@code names}: the team names fields. */
export function TowerSetup({ value, onChange, minutes, look, teamNames, names, note }: {
  value: TowerSetupValue; onChange: (next: TowerSetupValue) => void; minutes: number; look: number; teamNames: string[]; names: ReactNode; note: string | null;
}) {
  const say = useSay();
  const id = useId();
  const set = (part: Partial<TowerSetupValue>) => onChange({ ...value, ...part });
  const problem = towerProblem(value, teamNames, minutes, say);
  return (
    <div className="cu-setup">
      <label className="check">
        <input type="checkbox" checked={value.on} onChange={(e) => set({ on: e.target.checked })} />
        <span>{say("Make it Tower teams")}{" "}
          <span className="muted">{say("(each team builds its own tower: right answers earn blocks, and a floor that is the same on both sides of its fold line stands twice as tall)")}</span>{" "}<GradeChip game="TOWER" /></span>
      </label>
      {/* What the switch changed elsewhere on this card, said where the teacher is looking. */}
      <p className="muted" role="status">{note}</p>
      {value.on && (
        <>
          <p className="muted">{say("Every student needs their own device, and the class screen should be where everyone can see it.")}</p>
          <label htmlFor={id + "teams"} className="cu-label">{say("Teams")}</label>
          <select id={id + "teams"} value={value.teams} onChange={(e) => set({ teams: Number(e.target.value) })} aria-describedby={id + "teams-hint"}>
            {TOWER_TEAM_COUNTS.map((n) => <option key={n} value={n}>{say("{n} teams", { n })}</option>)}
          </select>
          <span id={id + "teams-hint"} className="muted">{say("Players are put in even teams as they join; you can move them in the lobby. A shorter team earns its blocks a little faster.")}</span>
          {names}
          <label className="check">
            <input type="checkbox" checked={towerHintsShown(value, look)} onChange={(e) => set({ hints: e.target.checked })} />
            <span>{say("Show hints on the phones")}{" "}<span className="muted">{say("(a free place shows which block matches the other side)")}</span></span>
          </label>
          <label htmlFor={id + "students"} className="cu-label">{say("About how many students will play")}</label>
          <input id={id + "students"} type="number" inputMode="numeric" min={1} max={500} value={value.students} aria-describedby={id + "hint"}
                 onChange={(e) => set({ students: Math.max(1, Math.min(500, Math.floor(Number(e.target.value)) || 1)) })} />
          <span id={id + "hint"} className="muted">{say("Only for the line below. The floors are set for the students who are there when you press Start.")}</span>
          <p className={"cu-estimate" + (problem ? " is-short" : "")} role="status">{problem ? problem.message : towerAdvice(value, minutes, say)}</p>
          <p className="muted">{say("The tallest tower wins. A block that is placed is safe: nothing falls and no team can touch another's tower. Students get no places.")}</p>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the class screen

/**
 * The class screen while the round runs: the 3-2-1, then the towers going up, each team's figures and the clock. The only
 * student named is whoever placed the last block; {@code nameOf} gives the name this screen may show.
 */
export function TowerHost({ tower, own, serverNow, nameOf, onEnd }: {
  tower: HostTowers; own: OwnHost | null; serverNow: () => number; nameOf: (id: string, name: string) => string; onEnd: () => void;
}) {
  const say = useSay();
  const now = useNow(serverNow, 500);
  const { board, last } = tower;
  if (own && now < own.startsAt) {
    const n = Math.max(1, Math.ceil((own.startsAt - now) / 1000));
    return <div className="cu-count" role="status" aria-label={say("Starting in {n}", { n })}><b aria-hidden="true">{n}</b></div>;
  }
  if (!board) return null;
  const left = own ? own.endsAt - now : 0;
  const news = own ? towerNews(left, own.moving, say) : "";
  const label = towersText(board, say);
  return (
    <div className="cu">
      <ul className="cu-strip" aria-label={say("The class")}>
        <li className="cu-chip">{left <= 0 ? say("Time is up") : <>{say("Time left")} <b role="timer">{clock(left)}</b></>}</li>
        <li className="cu-chip">{say("Right answers")} <b>{own?.right ?? 0}</b></li>
        <li className="cu-chip">{say("Holding a block")} <b>{tower.canPlace}</b></li>
        {own && own.offline > 0 && <li className="cu-chip">{say("Offline")} <b>{own.offline}</b></li>}
      </ul>
      <p className={"cu-news" + (news ? "" : " is-empty")} role="status">{news}</p>
      <div className="cu-stage">
        <div className="cu-picture">
          <Stage3D flat={<FlatTowers {...board} label={label} />} load={loadTowers3D} state={board} label={label} flatOnly={tower.flatOnly} idle />
          <p className={"cu-last" + (last?.finishedFloor ? " is-line" : "")} dir="auto">
            {last && <BeadMark team={last.team} mark={towerMarks(board.towers)[last.team] ?? ""} />}
            {lastBlockText(tower, last ? nameOf(last.id, last.name) : "", say)}
          </p>
        </div>
        <div className="cu-side">
          <TowerFigures towers={board.towers} />
          <p className="cu-rule">{say("A full floor is 1 high. A floor that matches across its fold line is 2 high. The tallest tower wins.")}</p>
          {own && own.stuck > 0 && <p className="cu-rule">{stuckText(own.stuck, say)}</p>}
          {own && left <= 0 && own.extraTime && <p className="cu-rule">{say("Some students have extra time and are still playing.")}</p>}
          <button type="button" className="gl-quiet" onClick={onEnd}>{say("End now")}</button>
        </div>
      </div>
    </div>
  );
}

/**
 * The end: every tower goes up again floor by floor, all of them together, then the winner gets its roof. The result is
 * there at once for anyone who asked for less motion, with the replay one press away. {@code onFloor}: a floor went up.
 */
export function TowerEnd({ ending, quiet = false, cheer, onFloor }: { ending: TowerEnding; quiet?: boolean; cheer?: ReactNode; onFloor?: () => void }) {
  const say = useSay();
  const total = riseMs(ending);
  const { playing, elapsed, play, skip } = useReplay(total, quiet);
  const floorsUp = playing ? floorsUpAt(ending, elapsed) : 0;
  const wentUp = useRef(onFloor);
  wentUp.current = onFloor;
  useEffect(() => {
    if (floorsUp > 0) wentUp.current?.();
  }, [floorsUp]);
  const view = useMemo((): TowerView => (floorsUp > 0 ? { size: ending.size, towers: towersUpTo(ending, floorsUp) } : { size: ending.size, towers: ending.towers, roofed: ending.winners }), [ending, floorsUp]);
  const label = playing ? say("The towers go up floor by floor.") : towersText(ending, say);
  return (
    <div className="cu">
      {!playing && ending.winners.length > 0 && cheer}
      {/* The result is said once, when the towers stand: the numbers that run up are for the eye. */}
      <div role="status" className="cu-result">
        {playing ? <p className="cu-winner">{say("The towers go up")}</p> : (
          <>
            <h1 className="cu-winner">{towerWinnerText(ending, say)}</h1>
            {towerDecidedText(ending, say) && <p>{towerDecidedText(ending, say)}</p>}
          </>
        )}
      </div>
      <div className="cu-stage">
        <div className="cu-picture">
          <Stage3D flat={<FlatTowers {...view} label={label} />} load={loadTowers3D} state={view} label={label} flatOnly={ending.flatOnly} />
        </div>
        <div className="cu-side">
          {/* While they go up the teams stay in their own order, so nobody reads the winner off the list before the end. */}
          <TowerFigures towers={playing ? view.towers : tallestFirst(ending.towers)} winners={playing ? undefined : ending.winners} />
          {total > 0 && (playing ? <button type="button" className="gl-quiet" onClick={skip}>{say("Skip to the result")}</button>
            : <button type="button" className="gl-quiet" onClick={play}>{say("Watch again")}</button>)}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the phone

/** A little longer than the replay itself, for a class screen that began it late. */
const END_LATE_MS = 1_500;

/** The open floor as buttons: one tab stop, the arrow keys move between the places, and each says what is on it. */
function Places({ board, tower, hints, turns, chosen, onChoose }: { board: TowerBoard; tower: TeamTower; hints: boolean; turns: number; chosen: number; onChoose: (place: number) => void }) {
  const say = useSay();
  const grid = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const { size } = board;
  const rows = pegRows(size, turns);
  const current = active || chosen || rows[0][0];
  // Walking round the tower a quarter turns the fold line with it.
  const foldsDown = foldsAcross(openFloorOf(tower)) === (turns % 2 === 0);

  function keyed(e: KeyboardEvent<HTMLDivElement>) {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const from = Number((e.target as HTMLElement).dataset?.place);
    const next = from ? nextPeg(from, e.key, rows) : null;
    // No place that way: the key is left alone, so it scrolls the page as it would anywhere.
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    const button = grid.current?.querySelector<HTMLElement>('[data-place="' + next + '"]');
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  return (
    <div ref={grid} className={"tw-places " + teamClass(tower.team) + (foldsDown ? " folds-down" : " folds-over")} style={{ "--n": size } as CSSProperties} role="grid"
         aria-label={say("The open floor from above")} aria-rowcount={size} aria-colcount={size} onKeyDown={keyed}>
      {rows.map((row, r) => (
        <div key={r} className="tw-row" role="row">
          {row.map((place) => {
            const kind = tower.open[place - 1];
            const match = hints ? matchingKind(tower, place, size) : 0;
            return (
              <div key={place} role="gridcell" className="cu-cell">
                <button type="button" className={"tw-place" + (kind > 0 ? " is-taken" : match > 0 ? " is-hint" : "")} data-place={place} tabIndex={place === current ? 0 : -1} aria-pressed={place === chosen}
                        aria-disabled={kind > 0 || undefined} aria-label={placeLabel(place, tower, size, hints, say)} onFocus={() => setActive(place)} onClick={() => onChoose(place)}>
                  {kind > 0 ? <KindMark kind={kind} /> : match > 0 ? <span className="tw-match" aria-hidden="true"><KindMark kind={match} />?</span> : null}
                  <span className="tw-place-name">{placeName(place, size)}</span>
                </button>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** What the block will be: three real radio buttons, each with its picture and its name. */
function KindChoice({ team, kind, onChoose }: { team: number; kind: number; onChoose: (kind: number) => void }) {
  const say = useSay();
  const name = useId();
  return (
    <fieldset className={"tw-kinds " + teamClass(team)}>
      <legend>{say("Your block")}</legend>
      {TOWER_KINDS.map((k) => (
        <label key={k} className="tw-kind">
          <input type="radio" name={name} value={k} checked={kind === k} onChange={() => onChoose(k)} />
          <KindMark kind={k} />
          <span>{kindName(k, say)}</span>
        </label>
      ))}
    </fieldset>
  );
}

/**
 * The team's tower on a phone: its picture, the open floor as buttons, and the block to place. A tap on a place and one on a
 * kind only choose, and only "Place the block" builds, so a slip never costs a block.
 */
export function PlacePanel({ phone, more, onPlace }: { phone: TowerPhone; more: boolean; onPlace: (floor: number, place: number, kind: number) => void }) {
  const say = useSay();
  const board = phone.board as TowerBoard;
  const tower = towerOf(board, phone.team);
  const floor = tower ? openFloorOf(tower) : 0;
  /** A choice belongs to the floor it was made on: when a teammate fills that floor, it is made again. */
  const [picked, setPicked] = useState({ floor: 0, place: 0 });
  const [kind, setKind] = useState(0);
  /** Quarters walked round the tower: the picture and the places turn together, so "in front" is the same on both. */
  const [turns, setTurns] = useState(0);
  const chosen = picked.floor === floor ? picked.place : 0;
  const { size } = board;
  const view = useMemo((): TowerView => ({ size, towers: tower ? [tower] : [], marks: towerMarks(board.towers), close: true, chosen, kind }), [size, tower, board.towers, chosen, kind]);
  const { late, sendOnce } = useOneTapAtATime(phone.note);
  const said = useRef<HTMLParagraphElement>(null);

  // The block stands: the next one starts with a place of its own.
  useEffect(() => {
    if (!phone.note) return;
    if (phone.note.ok) setPicked({ floor: 0, place: 0 });
    said.current?.scrollIntoView({ block: "nearest" });
  }, [phone.note]);

  if (!tower) return null;
  const choose = (place: number) => setPicked({ floor, place });
  const ready = phone.blocks > 0 && chosen > 0 && tower.open[chosen - 1] === 0 && kind > 0;
  const note = late ? say("The game has not answered yet. Check your connection, then place the block again.") : placedText(phone, say);
  const label = towerText(tower, size, say);
  return (
    <div className="cu-panel">
      <div className="cu-bar">
        <span className="cu-pill">{say("Blocks: {n}", { n: phone.blocks })}</span>
        <span className="cu-pill">{say("{n} high", { n: tower.height })}</span>
        <span className="cu-pill">{say("Floor {n}", { n: floor })}</span>
      </div>
      <div className="cu-both">
        <Stage3D flat={<FlatTowers {...view} label={label} />} load={loadTowers3D} state={view} label={label} flatOnly={phone.flatOnly} turns={turns} onTurns={setTurns} onTap={choose} />
        <div className="tw-build">
          <p className="tw-fold-text">{foldText(floor, size, say)}</p>
          <Places board={board} tower={tower} hints={phone.hints} turns={turns} chosen={chosen} onChoose={choose} />
          <p className="tw-match-text" role="status">{matchText(tower, size, say)}</p>
          <KindChoice team={tower.team} kind={kind} onChoose={setKind} />
        </div>
      </div>
      <div className="cu-drop">
        <p className={"cu-said" + (note && (late || !phone.note?.ok) ? " is-warn" : "")} role="status" ref={said}>{note}</p>
        <p className="cu-now" role="status">{towerNowText(phone, chosen, kind, more, say)}</p>
        <button type="button" className="gl-btn" aria-disabled={ready ? undefined : true} onClick={() => { if (ready) sendOnce(() => onPlace(floor, chosen, kind)); }}>{say("Place the block")}</button>
      </div>
      {board.towers.length > 1 && (
        <ul className="cu-key" aria-label={say("The teams")}>
          {board.towers.map((t) => (
            <li key={t.team}><BeadMark team={t.team} mark={towerMarks(board.towers)[t.team]} /><span dir="auto">{t.name}</span> <b>{say("{n} high", { n: t.height })}</b></li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The phone's blocks while the questions run: what the student holds, how far the next one is, and the way to the tower. */
export function TowerPhoneBar({ phone, stage, onPlace }: { phone: TowerPhone; stage: PieceStage; onPlace: (floor: number, place: number, kind: number) => void }) {
  const say = useSay();
  if (!phone.board) return null;
  return (
    <PiecePhoneBar stage={stage} held={say("Blocks: {n}", { n: phone.blocks })} percent={phone.percent} next={say("Next block")} brought={blocksBroughtText(phone, say)}
                   closed={towerClosedText(phone, say)} title={say("Your team's tower")} open={phone.blocks > 0 ? say("Place a block") : say("See the tower")} ready={phone.blocks > 0}>
      {(more) => <PlacePanel phone={phone} more={more} onPlace={onPlace} />}
    </PiecePhoneBar>
  );
}

/** A student's own ending: how their team did, and their own part. No place among students, and no losing screen. */
export function TowerFinal({ ending, mine, team, shown = false }: { ending: TowerEnding | null; mine: TowerMine | null; team: number; shown?: boolean }) {
  const say = useSay();
  const [told, setTold] = useState(shown);
  const rise = ending ? riseMs(ending) : 0;
  useEffect(() => {
    const id = window.setTimeout(() => setTold(true), rise > 0 ? rise + END_LATE_MS : 0);
    return () => window.clearTimeout(id);
  }, [rise]);
  const own = towerOf(ending, team);
  return (
    <>
      {/* The class screen shows the towers first: a phone that said who won at once would spoil it. */}
      {ending && <p className="gl-big" role="status">{told ? myTowerText(ending, team, say) : say("Look up at the class screen for the towers.")}</p>}
      {own && <div className="gl-sub"><TeamBadge team={own.team} name={own.name} /></div>}
      {mine && <div className="gl-card cu-mine">{myBlocksLines(mine, say).map((line) => <p key={line}>{line}</p>)}</div>}
    </>
  );
}

// ---------------------------------------------------------------- the report

/** The report's towers: how each one ended, each team's figures and each student's blocks. */
export function TowerReportView({ report }: { report: TowerReport }) {
  const say = useSay();
  const { ending } = report;
  return (
    <section className="cu-report" aria-labelledby="report-tower">
      <h2 id="report-tower">{say("Tower teams")}</h2>
      <p><b>{towerWinnerText(ending, say)}</b> {towerDecidedText(ending, say)}</p>
      <div className="cu"><FlatTowers size={ending.size} towers={ending.towers} roofed={ending.winners} label={towersText(ending, say)} /></div>
      <p className="muted">{say("The towers from the front, with each open floor from above. A floor with a heavy band and a diamond matches across its fold line and is 2 high.")}</p>
      <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="report-tower-teams">
        <table>
          <caption id="report-tower-teams">{say("What each team built")}</caption>
          <thead>
            <tr>
              <th scope="col">{say("Team")}</th><th scope="col" className="num">{say("Height")}</th><th scope="col" className="num">{say("Floors")}</th><th scope="col" className="num">{say("Matching floors")}</th>
              <th scope="col" className="num">{say("Players")}</th><th scope="col" className="num">{say("Blocks earned")}</th><th scope="col" className="num">{say("Blocks placed")}</th><th scope="col" className="num">{say("Blocks left over")}</th>
            </tr>
          </thead>
          <tbody>
            {report.teams.map((t) => (
              <tr key={t.team}>
                <th scope="row"><TeamBadge team={t.team} name={t.name} /></th>
                <td className="num">{t.height}</td><td className="num">{t.floors.length}</td><td className="num">{t.floors.filter((f) => f.matching).length}</td>
                <td className="num">{t.members}</td><td className="num">{t.earned}</td><td className="num">{t.blocks}</td><td className="num">{t.left}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">{say("Blocks left over is the useful line: a student with some of them knew the answers and did not go to the tower.")}</p>
      <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="report-tower-students">
        <table>
          <caption id="report-tower-students">{say("What each student earned and placed")}</caption>
          <thead>
            <tr>
              <th scope="col">{say("Student")}</th><th scope="col">{say("Team")}</th><th scope="col" className="num">{say("Blocks earned")}</th>
              <th scope="col" className="num">{say("Blocks placed")}</th><th scope="col" className="num">{say("Blocks left over")}</th>
            </tr>
          </thead>
          <tbody>
            {report.students.map((s, i) => (
              <tr key={i}>
                <th scope="row" dir="auto">{s.name}</th>
                <td>{s.team > 0 ? <TeamBadge team={s.team} name={towerOf(ending, s.team)?.name} /> : "–"}</td>
                <td className="num">{s.earned}</td><td className="num">{s.placed}</td><td className="num">{s.left}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">{say("Heights and blocks are part of the game, not a mark: they never reach the gradebook.")}</p>
    </section>
  );
}
