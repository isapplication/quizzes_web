"use client";

import { Check, LockKeyhole, Minus, Plus, X } from "lucide-react";
import Link from "next/link";
import { type CSSProperties, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { GAME_MODES, GameTile } from "@/components/Stage";
import { HowToPlay } from "@/components/HowToPlay";
import { HotTextPassage } from "@/components/HotText";
import { MathText } from "@/components/MathText";
import { QuestionSound } from "@/components/AudioField";
import { ClassAnswerPanel } from "@/components/live/ClassAnswer";
import { HostQuestionPicture, HostResults, type HostClosed, type HostQuestion } from "@/components/live/HostQuestion";
import { Confetti } from "@/components/live/LookArt";
import { PassageView } from "@/components/live/SlideExtras";
import { QuestionSolid } from "@/components/live/Solid";
import type { Band } from "@/lib/gameLook";
import type { GameSoundName } from "@/lib/gameSound";
import { NEXT_KEY_HINT } from "@/lib/hostKeys";
import { demoScenes, HOW_TO_PLAY } from "@/lib/howToPlay";
import { useNumberKeys } from "@/lib/numberKeys";
import { pageTag } from "@/lib/pageTag";
import { keyText, pickOf } from "@/lib/questionTypes";
import { questionSpeech, ReadAloudButton } from "@/lib/readAloud";
import { useSay } from "@/lib/say";
import { ADJUST, columns, outcome, places, playedLabel, resultLine, teamInitial, teamName, type Tiles, winLine } from "@/lib/tileBoard";
import "@/theme/tile-board.css";

export type TileView = "lobby" | "tiles" | "question" | "results" | "podium";

/** What the server last said: the board, and the tile's question with its result. */
interface Shown {
  view: TileView;
  tiles: Tiles;
  question: TileQuestion | null;
  closed: HostClosed | null;
}
type TileQuestion = HostQuestion & { visual?: string | null };

/** A team, told apart by colour, pattern and letter together. Its name is always written beside it. */
function TeamMark({ team, name }: { team: number; name: string }) {
  return <span className={"tb-mark tb-t" + team} aria-hidden="true"><b>{teamInitial(name)}</b></span>;
}

const tileOf = (root: HTMLElement | null, tile: number | undefined) => root?.querySelector<HTMLElement>(`[data-tile="${tile}"]`) ?? null;

/**
 * The screen follows the server. Between the board and a question it does so through a view transition: the chosen tile
 * and the question it opens share one name, so the browser grows one into the other. Whatever arrives meanwhile is
 * drawn with it, so nothing is ever shown out of order.
 */
function useShown(live: Shown, still: boolean, root: React.RefObject<HTMLElement | null>): Shown {
  const [shown, setShown] = useState(live);
  const latest = useRef(live);
  latest.current = live;
  const moving = useRef(false);
  const { view, tiles, question, closed } = live;
  useLayoutEffect(() => {
    if (moving.current) return;
    const now = latest.current;
    const opens = shown.view === "tiles" && now.view === "question";
    const closes = shown.view === "results" && now.view === "tiles" || shown.view === "question" && now.view === "tiles";
    if (!(opens || closes) || still || !document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(now);
      return;
    }
    moving.current = true;
    const tile = (opens ? now.question : shown.question)?.index;
    const chosen = opens ? tileOf(root.current, tile) : null;
    if (chosen) chosen.style.viewTransitionName = "tb-opened";
    const change = document.startViewTransition(() => {
      moving.current = false;
      flushSync(() => setShown(latest.current));
      const back = closes ? tileOf(root.current, tile) : null;
      if (back) back.style.viewTransitionName = "tb-opened";
    });
    change.ready.catch(() => {});   // skipped, as in a hidden tab: the screen still changed
    change.finished.finally(() => {
      const el = tileOf(root.current, tile);
      if (el) el.style.viewTransitionName = "";
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, tiles, question, closed]);
  return shown;
}

/**
 * The classroom screen of a Tile Board game, from its lobby to its podium. Teams choose a tile in turn, the question
 * behind it opens, and somebody taps the team's answer here: no student has a device. Every rule is the server's.
 */
export function TileBoard({ view, tiles: board, question: asked, closed: result, ranked, band, quiet, locale, reportHref, send, sound }: {
  view: TileView;
  tiles: Tiles;
  question: TileQuestion | null;
  closed: HostClosed | null;
  /** False when this game shows no places (Kindergarten to Grade 2, or the teacher's choice): the end celebrates everyone. */
  ranked: boolean;
  band: Band;
  quiet: boolean;
  locale: string;
  reportHref: string | null;
  send: (type: string, extra?: Record<string, unknown>) => void;
  sound: (name: GameSoundName) => void;
}) {
  const say = useSay();
  const root = useRef<HTMLDivElement>(null);
  const { view: at, tiles, question, closed } = useShown({ view, tiles: board, question: asked, closed: result }, quiet, root);
  const open = tiles.open;
  const play = at === "results" && closed ? tiles.plays.find((p) => p.tile === closed.index) : undefined;
  const pick = question ? question.pick ?? pickOf(question.qtype) : null;
  const answering = at === "question" && !!open && !open.offered;

  // One name for each moment of the game: a new one moves the focus and plays its sound.
  const moment = at === "question" ? `ask ${question?.index} ${open?.offered ? "offer" : open?.stealing ? "steal" : ""}`
    : at === "tiles" ? "board " + tiles.plays.map((p) => p.tile).join() : at === "results" ? "after " + closed?.index : at;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const el = root.current?.querySelector<HTMLElement>("[data-tb-focus]") ?? root.current?.querySelector<HTMLElement>("h1");
    el?.focus({ preventScroll: true });
    if (!el?.hasAttribute("data-tb-focus")) root.current?.closest(".gl-main")?.scrollTo(0, 0);
    else el.scrollIntoView({ block: "nearest" });
    if (at === "question") sound(open?.offered ? "wrong" : "tap");
    if (play) sound(outcome(play).how === "missed" ? "wrong" : "correct");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moment]);

  const choose = (choice: number) => question && send("classAnswer", { index: question.index, answer: { choice } });
  useNumberKeys((n) => {
    if (!answering || pick !== "one" || !question || n < 1 || n > question.choices.length || open.tried.includes(n - 1)) return false;
    choose(n - 1);
    return true;
  });
  const canGoBack = at === "question" && !!open && !open.answered;
  useEffect(() => {
    if (!canGoBack) return;
    const on = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("dialog[open]")) send("closeTile"); };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canGoBack]);

  return (
    <div className="tb" ref={root}>
      {at === "lobby" && <Lobby tiles={tiles} onStart={() => send("start")} />}
      {at === "tiles" && <Board tiles={tiles} send={send} />}
      {(at === "question" || at === "results") && question && (
        <>
          {open && at === "question" && (
            <Turn team={open.stealing ? open.stealer : open.team} tiles={tiles}
                  text={open.stealing
                    ? say("{team} may steal, for {n} points", { team: teamName(tiles, open.stealer), n: open.stealWorth })
                    : say("{team}, for {n} points", { team: teamName(tiles, open.team), n: open.worth })}>
              {canGoBack && <button type="button" className="gl-quiet" onClick={() => send("closeTile")}>{say("Back to tiles")}</button>}
            </Turn>
          )}
          {play && <Turn team={outcome(play).team} tiles={tiles} text={teamName(tiles, outcome(play).team)} />}
          <div className="gl-card tb-ask">
            <p className="tb-which">{say("Tile {n}", { n: question.index + 1 })}</p>
            <h1 tabIndex={-1}>
              {question.visual && <span className="gl-visual" aria-hidden="true">{question.visual}</span>}<MathText text={question.text} />
            </h1>
            {at === "question" && <ReadAloudButton text={questionSpeech(question.text, question.choices, question.choiceImages)} locale={locale} />}
          </div>
          {pick !== "point" && pick !== "label" && <HostQuestionPicture question={question} />}
          <QuestionSound audio={question.audio} />
          <PassageView passage={question.passage} />
          <QuestionSolid key={"solid" + question.index} solid={question.solid} host />
          {at === "question" && open && (
            <div className="tb-answers" inert={open.offered}>
              {pick === "one"
                ? <Choices question={question} tried={open.tried} onChoose={open.offered ? undefined : choose} />
                : <ClassAnswerPanel key={question.index + (open.stealing ? "s" : "")} question={question} note={say("Enter the team's answer, then Reveal")}
                                    onAnswer={(answer) => send("classAnswer", { index: question.index, answer })} />}
            </div>
          )}
          {answering && (
            <p className="tb-hint">{pick === "one"
              ? say("Talk it over, then tap your answer or press 1 to {n}. There is no timer.", { n: question.choices.length })
              : say("Talk it over together. There is no timer.")}</p>
          )}
          {at === "question" && open?.offered && (
            <div className="gl-card tb-after">
              <p role="status"><strong>{say("Not this time, {team}", { team: teamName(tiles, open.team) })}</strong>{" "}
                {say("{team} may try for {n} points.", { team: teamName(tiles, open.stealer), n: open.stealWorth })}</p>
              <div className="tb-buttons">
                <button type="button" className="gl-btn" data-tb-focus="" onClick={() => send("stealTile")}>{say("{team} will try", { team: teamName(tiles, open.stealer) })}</button>
                <button type="button" className="gl-quiet" onClick={() => send("showTile")}>{say("Show the answer")}</button>
              </div>
            </div>
          )}
          {at === "results" && closed && (
            <>
              <div className="tb-answers"><RightAnswer question={question} closed={closed} /></div>
              <div className="gl-card tb-after">
                <p role="status">{play && <strong>{resultLine(tiles, play, say)}</strong>}{" "}{closed.explanation && <MathText text={closed.explanation} />}</p>
                <div className="tb-buttons">
                  <button type="button" className="gl-btn" data-tb-focus="" data-host-next aria-keyshortcuts="N ArrowRight" title={say.known(NEXT_KEY_HINT)}
                          onClick={() => send("next")}>
                    {tiles.turn ? say("Next: {team}", { team: teamName(tiles, tiles.turn.team) }) : say("Back to the board")}
                  </button>
                </div>
              </div>
            </>
          )}
        </>
      )}
      {at === "podium" && <Podium tiles={tiles} ranked={ranked} band={band} quiet={quiet} reportHref={reportHref} />}
    </div>
  );
}

function Turn({ team, tiles, text, children }: { team: number; tiles: Tiles; text: string; children?: React.ReactNode }) {
  return (
    <div className="tb-turn">
      <TeamMark team={team} name={teamName(tiles, team)} />
      <p className="tb-title">{text}</p>
      {children}
    </div>
  );
}

function Lobby({ tiles, onStart }: { tiles: Tiles; onStart: () => void }) {
  const say = useSay();
  return (
    <>
      <div className="tb-turn">
        <div className="tb-grow">
          <h1 className="tb-title" tabIndex={-1}>{say("Tile Board")}</h1>
          <p className="tb-sub">{say("Teams take turns to choose a tile on this screen. Nobody joins with a PIN.")}</p>
        </div>
        <button type="button" className="gl-btn gl-btn-big" onClick={onStart}>{say("Start game")}</button>
      </div>
      <ul className="tb-teams tb-teams-wide" aria-label={say("Teams")}>
        {tiles.teams.map((t) => (
          <li key={t.team} className="gl-card tb-team"><TeamMark team={t.team} name={t.name} /><div className="tb-name">{t.name}</div></li>
        ))}
      </ul>
      <p className="tb-sub">{say(tiles.each === 1 ? "{count} tiles: {n} turn for each team." : "{count} tiles: {n} turns for each team.", { count: tiles.count, n: tiles.each })}</p>
      <HowToPlay game={GAME_MODES.find((g) => g.value === "TILE_BOARD")!.label} how={HOW_TO_PLAY.TILE_BOARD} scenes={demoScenes("TILE_BOARD")} folded />
    </>
  );
}

function Board({ tiles, send }: { tiles: Tiles; send: (type: string, extra?: Record<string, unknown>) => void }) {
  const say = useSay();
  const { turn } = tiles;
  const [undoing, setUndoing] = useState<number | null>(null);
  const undone = tiles.plays.find((p) => p.tile === undoing);
  const [said, setSaid] = useState("");
  const adjust = (team: number, name: string, more: boolean) => {
    send("teamPoints", { team, more });
    setSaid(say(more ? "{n} points given to {team}" : "{n} points taken from {team}", { n: ADJUST, team: name }));
  };
  return (
    <>
      <div className="tb-turn">
        {turn && <TeamMark team={turn.team} name={teamName(tiles, turn.team)} />}
        <div className="tb-grow">
          <h1 className="tb-title" tabIndex={-1}>{turn ? say("{team}, choose a tile", { team: teamName(tiles, turn.team) }) : say("Every tile is open")}</h1>
          <p className="tb-sub">{turn ? say("Round {n} of {m}: {points} points", { n: turn.round, m: tiles.each, points: turn.worth }) : say("Ready to see who won?")}</p>
        </div>
        {!turn && <button type="button" className="gl-btn gl-btn-big" data-host-next aria-keyshortcuts="N ArrowRight" title={say.known(NEXT_KEY_HINT)}
                          onClick={() => send("next")}>{say("Show the winners")}</button>}
      </div>
      <div className="tb-play">
        <ul className="tb-tiles" style={{ "--cols": columns(tiles.count), "--cols-s": tiles.count <= 4 ? 2 : 3 } as CSSProperties}>
          {Array.from({ length: tiles.count }, (_, i) => {
            const p = tiles.plays.find((x) => x.tile === i);
            if (!p) {
              return (
                <li key={i}>
                  <button type="button" className="gl-tile tb-tile" data-tile={i} aria-label={say("Tile {n}", { n: i + 1 })} onClick={() => send("openTile", { tile: i })}>
                    <span className="tb-num">{i + 1}</span>
                  </button>
                </li>
              );
            }
            const { team, how } = outcome(p);
            return (
              <li key={i}>
                <button type="button" className={"gl-tile tb-tile is-played tb-t" + team} data-tile={i} aria-label={playedLabel(tiles, p, say)} onClick={() => setUndoing(i)}>
                  <span className="tb-who">{how === "missed" ? <X aria-hidden="true" /> : <Check aria-hidden="true" />}<span className="tb-name">{teamName(tiles, team)}</span></span>
                  <span className="tb-undo">{say("Undo it")}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <ul className={"tb-teams" + (tiles.teams.length > 4 ? " tb-many" : "")} aria-label={say("Scores")}>
          {tiles.teams.map((t) => (
            <li key={t.team} className={"gl-card tb-team" + (turn?.team === t.team ? " is-now" : "")}>
              <TeamMark team={t.team} name={t.name} />
              <div className="tb-who-has">
                <div className="tb-name">{t.name}</div>
                {t.score === null
                  ? <div className="tb-covered"><LockKeyhole aria-hidden="true" />{say("Covered")}</div>
                  : <div className="tb-score">{t.score.toLocaleString(pageTag())}</div>}
              </div>
              <div className="tb-adjust">
                <button type="button" aria-label={say("Take {n} from {team}", { n: ADJUST, team: t.name })} onClick={() => adjust(t.team, t.name, false)}><Minus aria-hidden="true" /></button>
                <button type="button" aria-label={say("Give {n} to {team}", { n: ADJUST, team: t.name })} onClick={() => adjust(t.team, t.name, true)}><Plus aria-hidden="true" /></button>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <p className="sr-only" role="status">{said}</p>
      {undone && (
        <UndoDialog tile={undone.tile} team={teamName(tiles, undone.team)} onClose={() => setUndoing(null)}
                    onUndo={() => { send("undoTile", { tile: undone.tile }); setSaid(say("Tile {n} is closed again", { n: undone.tile + 1 })); }} />
      )}
    </>
  );
}

function UndoDialog({ tile, team, onUndo, onClose }: { tile: number; team: string; onUndo: () => void; onClose: () => void }) {
  const say = useSay();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className="dialog" aria-labelledby={titleId} onClose={onClose}>
      <div className="dialog-body">
        <h1 id={titleId}>{say("Undo tile {n}?", { n: tile + 1 })}</h1>
        <p>{say("The tile closes, its points are taken back, and {team} get that turn again.", { team })}</p>
      </div>
      <div className="dialog-actions">
        <button type="button" className="btn btn-light" onClick={() => ref.current?.close()}>{say("Keep playing")}</button>
        <button type="button" className="btn btn-primary" onClick={() => { onUndo(); ref.current?.close(); }}>{say("Undo it")}</button>
      </div>
    </dialog>
  );
}

/** The answers as tiles. {@code correct}: after the answer shows, the right ones; until then a tap answers at once. */
function Choices({ question, tried, correct, onChoose }: {
  question: HostQuestion; tried: number[]; correct?: number[]; onChoose?: (choice: number) => void;
}) {
  const say = useSay();
  return (
    <ul className="gl-tiles tb-choices" data-count={question.choices.length}>
      {question.choices.map((c, i) => {
        const wrong = tried.includes(i) && !correct?.includes(i);
        return (
          <li key={i}>
            <GameTile index={i} text={c} picture={question.choiceImages?.[i]} keyNumber={correct || wrong ? undefined : i + 1}
                      state={correct?.includes(i) ? "correct" : correct || wrong ? "dim" : undefined}
                      onClick={onChoose && !wrong ? () => onChoose(i) : undefined} />
            {wrong && <span className="tb-tried"><X aria-hidden="true" />{say("Not this one")}</span>}
          </li>
        );
      })}
    </ul>
  );
}

/** The right answer, in the form its question was asked. */
function RightAnswer({ question, closed }: { question: HostQuestion; closed: HostClosed }) {
  const say = useSay();
  const qtype = closed.qtype ?? question.qtype ?? "QUIZ";
  const pick = pickOf(qtype);
  const correct = closed.correctIndexes ?? (closed.correctIndex >= 0 ? [closed.correctIndex] : []);
  if (pick === "one" || pick === "many") {
    const tried = (closed.counts ?? []).flatMap((n, i) => (n > 0 ? [i] : []));
    return <Choices question={question} tried={tried} correct={correct} />;
  }
  if (pick === "hot") return <div className="gl-card gl-host-panel"><HotTextPassage text={question.text} words={question.choices} picked={correct} /></div>;
  if (pick === "point" || pick === "label") return <HostResults question={question} closed={closed} />;
  return (
    <div className="gl-card gl-host-panel">
      <div>{say("Right answer")}</div>
      <div className="gl-host-panel-big"><MathText text={keyText(qtype, closed.key, question.choices, correct, question.slider?.step, say) ?? "–"} /></div>
    </div>
  );
}

function Podium({ tiles, ranked, band, quiet, reportHref }: { tiles: Tiles; ranked: boolean; band: Band; quiet: boolean; reportHref: string | null }) {
  const say = useSay();
  const all = places(tiles);
  const top = ranked ? all.slice(0, 3) : [];
  const order = top.length === 3 ? [top[1], top[0], top[2]] : [...top].reverse();
  const rest = ranked ? all.slice(3) : tiles.teams.map((t) => ({ ...t, rank: 0, score: t.score ?? 0 }));
  const words = [say("First place"), say("Second place"), say("Third place")];
  return (
    <>
      {!quiet && <Confetti band={band} />}
      <div className="tb-turn">
        <div className="tb-grow">
          <h1 className="tb-title" tabIndex={-1}>{ranked ? winLine(tiles, say) : say("Well played, everyone!")}</h1>
          {ranked && <p className="tb-sub">{say("Well played, everyone!")}</p>}
        </div>
        {reportHref && <Link className="gl-btn" href={reportHref}>{say("See the full report")}</Link>}
      </div>
      {ranked && <ol className="tb-podium" style={{ "--n": order.length } as CSSProperties}>
        {order.map((t) => (
          <li key={t.team} className={"tb-p" + t.rank}>
            <TeamMark team={t.team} name={t.name} />
            <span className="tb-name">{t.name}</span>
            <div className="tb-block"><b><span className="sr-only">{words[t.rank - 1]}: </span><span aria-hidden="true">{t.rank}</span></b>
              <span>{say("{n} points", { n: t.score.toLocaleString(pageTag()) })}</span></div>
          </li>
        ))}
      </ol>}
      {rest.length > 0 && (
        <ul className="tb-teams tb-teams-wide" aria-label={say("Teams")}>
          {rest.map((t) => (
            <li key={t.team} className="gl-card tb-team"><TeamMark team={t.team} name={t.name} />
              <div className="tb-who-has"><div className="tb-name">{ranked && t.rank + ". "}{t.name}</div><div className="tb-score">{t.score.toLocaleString(pageTag())}</div></div></li>
          ))}
        </ul>
      )}
      <section className="gl-card tb-missed">
        <h2>{tiles.missed.length > 0 ? say("Worth another look ({n})", { n: tiles.missed.length })
          : tiles.plays.length > 0 ? say("Every question was answered right first time") : say("No tile was played")}</h2>
        {tiles.missed.length > 0 && (
          <ul>
            {tiles.missed.map((q) => (
              <li key={q.tile}><b><MathText text={q.text} /></b><br />
                {keyText(q.qtype, q.key, q.choices, q.correctIndexes, undefined, say) && <><MathText text={keyText(q.qtype, q.key, q.choices, q.correctIndexes, undefined, say)!} />. </>}
                {q.explanation && <MathText text={q.explanation} />}</li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
