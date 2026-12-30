"use client";

import { GradeChip } from "@/components/GradeChip";
import { type CSSProperties, type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import { PictureField } from "@/components/PictureField";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { useNow } from "@/components/live/OwnPace";
import { PICTURE_REMOVED } from "@/lib/media";
import { clock, type OwnHost } from "@/lib/ownPace";
import {
  ARROWS, type Award, awardFigures, awardLabel, awardText, canAfford, canPaintText, canvasMinWidth, type Canvas, costText, coveredPieces, earnText,
  DEFAULT_END_QUESTION, estimate, estimateLines, gainedText, type HostCanvas, type HostVote, MAX_END_QUESTION, MAX_PICTURES, MAX_SOURCE, MAX_TITLE,
  needsLabel, needsText, nextPiece, outcomeText, paintNoteText, type PicturePhone, PIECE_SIZES, pieceLabel, piecesText, replayLifted, type Reveal,
  type RevealPicture, type RevealReport, type RevealSetup, setupProblem, voteLine,
} from "@/lib/pictureReveal";
import { useSay } from "@/lib/say";
import "@/theme/picture-reveal.css";

/*
 * Picture reveal: the covered picture on the class screen, and the phone's brushes, canvas and piece list. The game
 * server decides every brush, piece and award; these only draw what it says (lib/pictureReveal.ts). The class screen
 * never gets a name or a question. Nothing here is only a colour: a covered piece has its number and a hatched cover,
 * a piece that cannot be afforded is dashed and says "Needs 3 brushes", and every count is a number.
 */

const ratioOf = (p: RevealPicture, cols: number, rows: number) => (p.width && p.height ? p.width / p.height : cols / rows);

const canvasStyle = (p: RevealPicture, cols: number, rows: number, more: CSSProperties = {}) => {
  const ratio = ratioOf(p, cols, rows);
  return { "--cols": cols, "--rows": rows, "--ar": String(ratio), "--ar-n": ratio, ...more } as CSSProperties;
};

/** The picture itself, under the pieces. A link that no longer loads (the picture was removed) leaves its words instead. */
function Under({ picture, gone, onGone, alt }: { picture: RevealPicture; gone: boolean; onGone: () => void; alt: string }) {
  const say = useSay();
  if (gone) {
    return (
      <span className="pr-gone">
        <span>{say.known(PICTURE_REMOVED)}</span>
        {picture.alt && <span>{picture.alt}</span>}
      </span>
    );
  }
  // A signed same-origin address the API serves with its own caching: next/image would only re-process it.
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="pr-img" src={picture.url} alt={alt} decoding="async" draggable={false} onError={onGone} />;
}

/**
 * The picture with its covered pieces, to look at (the class screen, the ending, the report). {@code named}: the
 * picture's own description may be said, which is only once it is shown; while it is covered a screen reader hears how
 * much is painted, not what the picture is.
 */
export function PaintedPicture({ picture, cols, rows, open, named = false, className = "" }: {
  picture: RevealPicture; cols: number; rows: number; open: number[]; named?: boolean; className?: string;
}) {
  const say = useSay();
  const [broken, setBroken] = useState(false);
  const gone = picture.removed || broken;
  const lifted = useMemo(() => new Set(open), [open]);
  const pieces = cols * rows;
  const label = gone ? say.known(PICTURE_REMOVED) + (picture.alt ? ": " + picture.alt : "")
    : named ? picture.alt : say("The covered picture: {n} of {m} pieces painted", { n: lifted.size, m: pieces });
  return (
    <>
      <div className={"pr-canvas " + className} style={canvasStyle(picture, cols, rows)} role="img" aria-label={label}>
        <Under picture={picture} gone={gone} onGone={() => setBroken(true)} alt="" />
        <div className="pr-grid" aria-hidden="true">
          {Array.from({ length: pieces }, (_, i) => i + 1).map((n) => (
            <span key={n} className={"pr-piece" + (lifted.has(n) ? " is-open" : "")}>{n}</span>
          ))}
        </div>
      </div>
      {gone && <p className="pr-note">{say.known(PICTURE_REMOVED)}{picture.alt ? ": " + picture.alt : ""}</p>}
    </>
  );
}

// ---------------------------------------------------------------- teacher setup (Host a live game)

/**
 * The picture reveal's part of the Own-pace card: the switch, one to four pictures (the same chooser a question's
 * picture uses), the optional lines, the piece count and the estimate the teacher reads before hosting.
 */
export function PictureSetup({ value, onChange, minutes }: { value: RevealSetup; onChange: (next: RevealSetup) => void; minutes: number }) {
  const say = useSay();
  const id = useId();
  const set = (part: Partial<RevealSetup>) => onChange({ ...value, ...part });
  const problem = setupProblem(value, say);
  const lines = estimateLines(value.students, minutes, value.pieces, say);
  const fits = estimate(value.students, minutes, value.pieces).finishes;
  return (
    <div className="pr-setup">
      <label className="check">
        <input type="checkbox" checked={value.on} onChange={(e) => set({ on: e.target.checked })} />
        <span>{say("Make it a picture reveal")}{" "}
          <span className="muted">{say("(right answers earn brushes, and the class paints a covered picture together)")}</span>{" "}<GradeChip game="PICTURE" /></span>
      </label>
      {value.on && (
        <>
          <p className="muted">{say("Nobody is ranked: there is no podium and there are no places. Every student ends with one line about their own part.")}</p>
          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
            <legend style={{ fontWeight: 600, marginBottom: 4 }}>{say("The picture")}</legend>
            <span className="muted">{say("One picture, or up to 4 for the class to vote on. Each needs a short description.")}</span>
            {value.pictures.map((p, i) => (
              <PictureField key={p.mediaId + i} label={say("reveal choice {n}", { n: i + 1 })} value={p}
                            onChange={(next) => set({ pictures: next ? value.pictures.map((x, at) => (at === i ? next : x)) : value.pictures.filter((_, at) => at !== i) })} />
            ))}
            {value.pictures.length < MAX_PICTURES && (
              <PictureField key={"new" + value.pictures.length} label={say("reveal choice {n}", { n: value.pictures.length + 1 })} value={null}
                            onChange={(next) => next && set({ pictures: [...value.pictures, next] })} />
            )}
          </fieldset>
          <label htmlFor={id + "title"} style={{ fontWeight: 600 }}>{say("What the picture is")} <span className="muted">{say("(optional, shown at the end)")}</span></label>
          <input id={id + "title"} type="text" value={value.title} maxLength={MAX_TITLE} onChange={(e) => set({ title: e.target.value })} />
          <label htmlFor={id + "source"} style={{ fontWeight: 600 }}>{say("Where the picture is from")} <span className="muted">{say("(optional, shown at the end)")}</span></label>
          <input id={id + "source"} type="text" value={value.source} maxLength={MAX_SOURCE} onChange={(e) => set({ source: e.target.value })} />
          <label htmlFor={id + "end"} style={{ fontWeight: 600 }}>{say("The question to end with")} <span className="muted">{say("(optional)")}</span></label>
          <input id={id + "end"} type="text" value={value.endQuestion} maxLength={MAX_END_QUESTION} placeholder={say.known(DEFAULT_END_QUESTION)}
                 onChange={(e) => set({ endQuestion: e.target.value })} />
          <label htmlFor={id + "students"} style={{ fontWeight: 600 }}>{say("About how many students will play")}</label>
          <input id={id + "students"} type="number" inputMode="numeric" min={1} max={500} value={value.students} style={{ maxWidth: 120 }}
                 aria-describedby={id + "students-hint"}
                 onChange={(e) => set({ students: Math.max(1, Math.min(500, Math.floor(Number(e.target.value)) || 1)) })} />
          <span id={id + "students-hint"} className="muted">{say("Only for the estimate below. The canvas is sized for the students who are there when you press Start.")}</span>
          <div className="pr-sizes" role="radiogroup" aria-label={say("How many pieces the picture has")}>
            <button type="button" role="radio" aria-checked={value.pieces === null} className={value.pieces === null ? "btn" : "btn btn-light"}
                    onClick={() => set({ pieces: null })}>{say("Fit the class")}</button>
            {PIECE_SIZES.map((n) => (
              <button key={n} type="button" role="radio" aria-checked={value.pieces === n} className={value.pieces === n ? "btn" : "btn btn-light"}
                      onClick={() => set({ pieces: n })}>{say("{n} pieces", { n })}</button>
            ))}
          </div>
          <div className={"pr-estimate" + (fits ? "" : " is-short")} role="status">
            {lines.map((line) => <span key={line}>{line}</span>)}
          </div>
          {problem && <span className="muted pr-problem">{problem.message}</span>}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the vote

/** A corner of a picture: enough to choose by, not enough to give it away. */
function Corner({ picture, n }: { picture: RevealPicture; n: number }) {
  const say = useSay();
  const [broken, setBroken] = useState(false);
  return (
    <span className="pr-corner">
      {picture.removed || broken ? <span>{say.known(PICTURE_REMOVED)}</span>
        // eslint-disable-next-line @next/next/no-img-element
        : <img src={picture.url} alt="" decoding="async" draggable={false} onError={() => setBroken(true)} data-picture={n} />}
    </span>
  );
}

function votesText(n: number, say: ReturnType<typeof useSay>) {
  return n === 1 ? say("1 vote") : say("{n} votes", { n });
}

/** The class screen while the class votes: a corner of each picture and a count, never who chose what. */
export function PictureVoteHost({ vote, chosen, serverNow, onSkip }: { vote: HostVote; chosen: number | null; serverNow: () => number; onSkip: () => void }) {
  const say = useSay();
  const now = useNow(serverNow);
  const left = Math.max(0, Math.ceil((vote.endsAt - now) / 1000));
  return (
    <div className="pr">
      <h1 className="gl-title">{say("Vote for the picture")}</h1>
      <p className="pr-note" role="status">
        {chosen !== null ? say("The class chose picture {n}.", { n: chosen + 1 })
          : say("Choose on your phone. The vote closes in {n} seconds.", { n: left })}
      </p>
      <ol className="pr-vote">
        {vote.pictures.map((p, i) => (
          <li key={i}>
            <div className={"pr-pick" + (chosen === i ? " is-chosen" : "")}>
              <Corner picture={p} n={i + 1} />
              <span>{say("Picture {n}", { n: i + 1 })}{chosen === i ? " ✓" : ""}</span>
              <span className="pr-pill">{votesText(vote.votes[i] ?? 0, say)}</span>
            </div>
          </li>
        ))}
      </ol>
      <p className="pr-note">{say("{n} of {m} students have voted", { n: vote.voted, m: vote.players })}</p>
      {chosen === null && <button type="button" className="gl-quiet" onClick={onSkip}>{say("Skip the vote")}</button>}
    </div>
  );
}

/** The phone's vote: one tap on a picture. Everyone has one vote, so the pictures stop taking taps once it is given. */
export function PictureVotePhone({ vote, note, serverNow, onVote }: {
  vote: NonNullable<PicturePhone["vote"]>; note: string | null; serverNow: () => number; onVote: (picture: number) => void;
}) {
  const say = useSay();
  const now = useNow(serverNow);
  const left = Math.max(0, Math.ceil((vote.endsAt - now) / 1000));
  const closed = vote.chosen !== null || vote.mine !== null;
  return (
    <div className="pr gl-in">
      <h1 className="gl-sub">{say("Which picture should the class paint?")}</h1>
      <ol className="pr-vote">
        {vote.pictures.map((p, i) => (
          <li key={i}>
            <button type="button" className={"pr-pick" + (vote.chosen === i ? " is-chosen" : "")} aria-pressed={vote.mine === i}
                    aria-disabled={closed || undefined} onClick={() => { if (!closed) onVote(i); }}>
              <Corner picture={p} n={i + 1} />
              <span>{say("Picture {n}", { n: i + 1 })}{vote.mine === i ? " ✓" : ""}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="pr-note" role="status">
        {vote.chosen !== null ? say("The class chose picture {n}.", { n: vote.chosen + 1 })
          : vote.mine !== null ? say("You voted for picture {n}. Everyone has one vote.", { n: vote.mine + 1 })
          : say("Tap a picture to vote. The vote closes in {n} seconds.", { n: left })}
      </p>
      {note && <p className="pr-note is-warn" role="alert">{note}</p>}
    </div>
  );
}

// ---------------------------------------------------------------- the class screen

/**
 * The class screen while the picture is painted: the canvas, the clock and the class's totals. It shows no name and no
 * question. Finish the picture stops the questions and leaves the canvas open, so nobody is cut off holding brushes.
 */
export function PictureHost({ canvas, own, serverNow, onFinish, onEnd }: {
  canvas: HostCanvas; own: OwnHost | null; serverNow: () => number; onFinish: () => void; onEnd: () => void;
}) {
  const say = useSay();
  const now = useNow(serverNow);
  const [confirm, confirmDialog] = useConfirm();
  if (own && now < own.startsAt) {
    const n = Math.max(1, Math.ceil((own.startsAt - now) / 1000));
    return (
      <div className="pr pr-count" role="status" aria-label={say("Starting in {n}", { n })}>
        <b aria-hidden="true">{n}</b>
      </div>
    );
  }
  const left = own ? own.endsAt - now : 0;
  const painted = canvas.open.length;
  async function finish() {
    const ok = await confirm({
      title: say("Stop the questions and finish the picture?"),
      message: say("No more questions are asked. Students keep the brushes they hold and have up to 2 minutes to paint with them. This cannot be undone."),
      confirmLabel: say("Finish the picture"), cancelLabel: say("Keep playing"),
    });
    if (ok) onFinish();
  }
  return (
    <div className="pr">
      <ul className="pr-strip" aria-label={say("The class")}>
        {!canvas.finishing && own && (
          <li className="pr-chip">{left > 0 ? say("Time left") : say("Time is up")} <b role="timer" aria-label={clock(left)}>{clock(left)}</b></li>
        )}
        {canvas.finishing && (
          <li className="pr-chip">{say("Canvas closes in")} <b role="timer" aria-label={clock(canvas.finishEndsAt - now)}>{clock(canvas.finishEndsAt - now)}</b></li>
        )}
        <li className="pr-chip">{piecesText(painted, canvas.pieces, say)}</li>
        <li className="pr-chip">{say("Brushes earned")} <b>{canvas.brushesEarned}</b></li>
      </ul>
      <PaintedPicture picture={canvas.picture} cols={canvas.cols} rows={canvas.rows} open={canvas.open} />
      <p className="pr-note" role="status">
        {canvas.finishing ? say("The questions have stopped. Students are spending the brushes they hold.") + " " + canPaintText(canvas.canPaint, say)
          : canPaintText(canvas.canPaint, say)}
      </p>
      <div className="gl-row center">
        {!canvas.finishing && !canvas.questionsOver && (
          <button type="button" className="gl-btn" onClick={() => void finish()}>{say("Finish the picture")}</button>
        )}
        <button type="button" className="gl-quiet" onClick={onEnd}>{say("End now")}</button>
      </div>
      {confirmDialog}
    </div>
  );
}

/**
 * The ending on the class screen: the replay of the pieces lifting in the order they were painted, then the picture,
 * what it is and the question to talk about. It names nobody. The replay starts by itself only for people who have not
 * asked for less motion and not in Quiet mode; it can always be skipped, and played again. Without it the picture is
 * simply there, as painted.
 */
export function PictureRevealEnd({ reveal, quiet = false }: { reveal: Reveal; quiet?: boolean }) {
  const say = useSay();
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [whole, setWhole] = useState(false);
  const canReplay = reveal.replay.length > 0;
  useEffect(() => {
    // The replay is 20 seconds of movement: it plays by itself only when nobody asked for stillness.
    if (canReplay && !quiet && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) setStartedAt(performance.now());
  }, [canReplay, quiet]);
  useEffect(() => {
    if (startedAt === null) return;
    const id = window.setInterval(() => {
      const t = performance.now() - startedAt;
      if (t >= reveal.replayMs + 700) setStartedAt(null);
      else setElapsed(t);
    }, 100);
    return () => window.clearInterval(id);
  }, [startedAt, reveal.replayMs]);
  const playing = startedAt !== null;
  const all = Array.from({ length: reveal.pieces }, (_, i) => i + 1);
  const open = playing ? replayLifted(reveal, elapsed) : whole ? all : reveal.replay.map((s) => s.piece);
  return (
    <div className="pr">
      <PaintedPicture picture={reveal.picture} cols={reveal.cols} rows={reveal.rows} open={open} named={!playing} />
      <div className="gl-row center">
        {playing && <button type="button" className="gl-quiet" onClick={() => setStartedAt(null)}>{say("Skip the replay")}</button>}
        {!playing && canReplay && (
          <button type="button" className="gl-quiet" onClick={() => { setElapsed(0); setWhole(false); setStartedAt(performance.now()); }}>
            {say("Play the replay")}
          </button>
        )}
        {!playing && !reveal.complete && (
          <button type="button" className="gl-quiet" aria-pressed={whole} onClick={() => setWhole(!whole)}>{say("Show the whole picture")}</button>
        )}
      </div>
      {!playing && (
        <>
          <p className="pr-note" role="status">{outcomeText(reveal, say)}</p>
          {(reveal.title || reveal.source) && (
            <p className="pr-about">
              {reveal.title && <b>{reveal.title}</b>}
              {reveal.source && <span>{reveal.source}</span>}
            </p>
          )}
          <p className="pr-end-q">{reveal.endQuestion === DEFAULT_END_QUESTION ? say.known(DEFAULT_END_QUESTION) : reveal.endQuestion}</p>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the phone

/**
 * The canvas a student paints on, and the same pieces as a numbered list. Both are first-class: the grid is one tab stop
 * moved through with the arrow keys, and the list ("Piece 37, top left") is what a keyboard, a switch or read-aloud
 * uses without hunting for a square. No piece is ever smaller than 44 px: a canvas wider than the phone scrolls inside
 * its own box. A piece that cannot be afforded stays focusable and says what it needs.
 */
export function PaintPanel({ phone, serverNow, onPaint }: { phone: PicturePhone; serverNow: () => number; onPaint: (piece: number) => void }) {
  const say = useSay();
  const now = useNow(serverNow, 1000);
  const id = useId();
  const canvas = phone.canvas as Canvas;
  const brushes = phone.brushes;
  const covered = useMemo(() => coveredPieces(canvas), [canvas]);
  const lifted = useMemo(() => new Set(canvas.open), [canvas]);
  const [broken, setBroken] = useState(false);
  const [active, setActive] = useState(0);
  const [local, setLocal] = useState<string | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const last = useRef<"grid" | "list" | null>(null);
  const afford = canAfford(brushes);
  const current = lifted.has(active) || active < 1 ? covered.find((n) => n > active) ?? covered[0] ?? 0 : active;

  // What the game server said last replaces anything said here.
  useEffect(() => setLocal(null), [phone.note]);
  // A painted piece is gone, and with it the button that had the focus: move the focus to the next covered piece.
  useEffect(() => {
    const box = panel.current;
    if (!box || !last.current || current < 1) return;
    const at = document.activeElement;
    if (at && at !== document.body && box.contains(at)) return;
    box.querySelector<HTMLElement>("[data-" + last.current + '-piece="' + current + '"]')?.focus({ preventScroll: last.current === "list" });
  }, [current, covered.length]);

  function paint(piece: number, from: "grid" | "list") {
    last.current = from;
    setActive(piece);
    if (!afford) {
      setLocal(needsText(brushes, say, canvas.finishing));
      return;
    }
    setLocal(null);
    onPaint(piece);
  }

  function keyed(e: KeyboardEvent<HTMLDivElement>) {
    if (!(ARROWS as readonly string[]).includes(e.key)) return;
    // From the piece that has the focus, not from what was last drawn: two quick presses must not start from the same place.
    const from = Number((e.target as HTMLElement).dataset?.gridPiece) || current;
    const next = nextPiece(from, e.key, canvas);
    // Nothing covered that way: the key is left alone, so it scrolls the canvas as it would anywhere.
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    const button = panel.current?.querySelector<HTMLElement>('[data-grid-piece="' + next + '"]');
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  const gone = canvas.picture.removed || broken;
  const note = local ?? (phone.note ? paintNoteText(phone.note, brushes, say, canvas.finishing) : null);
  const rows = Array.from({ length: canvas.rows }, (_, r) => Array.from({ length: canvas.cols }, (_, c) => r * canvas.cols + c + 1));
  const pieceName = (n: number) => pieceLabel(n, canvas.cols, canvas.rows, say) + (afford ? "" : ". " + needsLabel(brushes.cost, say));
  return (
    <div className="pr-paint" ref={panel}>
      <div className="pr-bar">
        <span className="pr-pill">{say("Brushes: {n}", { n: brushes.balance })}</span>
        <span className="pr-pill">{piecesText(canvas.open.length, canvas.pieces, say)}</span>
      </div>
      <p>{costText(brushes, say)}{" "}{covered.length === 0 ? say("The picture is finished.") : afford ? say("Tap a covered piece to paint it.") : earnText(say, canvas.finishing)}</p>
      {canvas.finishing && (
        <p className="pr-note">{say("The questions have stopped. Spend your brushes: the canvas closes in {time}.", { time: clock(canvas.finishEndsAt - now) })}</p>
      )}
      <p className={"pr-note" + (note && !phone.note?.ok ? " is-warn" : "")} role="status">{note}</p>
      {gone && <p className="pr-note">{say.known(PICTURE_REMOVED)}{canvas.picture.alt ? ": " + canvas.picture.alt : ""}</p>}
      <div className="pr-scroll" role="region" tabIndex={0} aria-label={say("The canvas. It scrolls when it is wider than the screen.")}>
        <div className="pr-canvas" style={canvasStyle(canvas.picture, canvas.cols, canvas.rows, {
          minWidth: canvasMinWidth(canvas.cols, canvas.rows, canvas.picture.width, canvas.picture.height) })}>
          <Under picture={canvas.picture} gone={gone} onGone={() => setBroken(true)} alt="" />
          <div className="pr-grid" role="grid" aria-label={say("The covered picture: {n} of {m} pieces painted", { n: canvas.open.length, m: canvas.pieces })}
               aria-rowcount={canvas.rows} aria-colcount={canvas.cols} onKeyDown={keyed}>
            {rows.map((row, r) => (
              <div key={r} className="pr-row" role="row">
                {row.map((n) => (
                  <div key={n} className="pr-cell" role="gridcell" aria-label={lifted.has(n) ? say("Piece {n}, painted", { n }) : undefined}>
                    {lifted.has(n) ? <span className="pr-piece is-open" aria-hidden="true">{n}</span> : (
                      <button type="button" className="pr-piece" data-grid-piece={n} tabIndex={n === current ? 0 : -1} aria-label={pieceName(n)}
                              aria-disabled={afford ? undefined : true} onFocus={() => setActive(n)} onClick={() => paint(n, "grid")}>{n}</button>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      {covered.length > 0 && (
        <section aria-labelledby={id + "list"} className="pr-paint">
          <h2 id={id + "list"}>{say("Or choose a piece by its number")}</h2>
          <ul className="pr-list">
            {covered.map((n) => (
              <li key={n}>
                <button type="button" className="pr-item" data-list-piece={n} aria-disabled={afford ? undefined : true} onClick={() => paint(n, "list")}>
                  <span>{pieceLabel(n, canvas.cols, canvas.rows, say)}</span>
                  {!afford && <span className="pr-needs">{needsLabel(brushes.cost, say)}</span>}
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
 * The phone's brushes while the questions run: what the student holds, what the last answer earned, and the way to the
 * canvas. The canvas opens in a dialog over the question, so going to paint never loses the student's place.
 * {@code inline}: there is no question to cover (the round is over for this student), so the canvas is simply shown.
 */
export function PicturePhoneBar({ phone, serverNow, onPaint, inline = false }: {
  phone: PicturePhone; serverNow: () => number; onPaint: (piece: number) => void; inline?: boolean;
}) {
  const say = useSay();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [open, setOpen] = useState(false);
  if (!phone.canvas) return null;
  if (inline) return <div className="pr gl-card"><PaintPanel phone={phone} serverNow={serverNow} onPaint={onPaint} /></div>;
  const gained = gainedText(phone.brushes, say);
  const ready = canAfford(phone.brushes);
  return (
    <div className="pr">
      <div className="pr-bar">
        <span className="pr-pill">{say("Brushes: {n}", { n: phone.brushes.balance })}</span>
        {gained && <span className="pr-gain" role="status">{gained}</span>}
        <button type="button" className={(ready ? "gl-btn" : "gl-quiet") + " pr-go"}
                onClick={() => { setOpen(true); requestAnimationFrame(() => ref.current?.showModal()); }}>
          {ready ? say("Go and paint") : say("See the picture")}
        </button>
      </div>
      <dialog ref={ref} className="dialog pr-dialog" aria-labelledby={titleId} onClose={() => setOpen(false)}>
        {open && (
          <div className="dialog-body">
            <div className="pr-dialog-top">
              <h1 id={titleId}>{say("Paint the picture")}</h1>
              <form method="dialog"><button className="btn btn-light" autoFocus>{say("Back to the questions")}</button></form>
            </div>
            <PaintPanel phone={phone} serverNow={serverNow} onPaint={onPaint} />
          </div>
        )}
      </dialog>
    </div>
  );
}

/** A student's own ending: their one award, their own figures and the picture the class painted. No place, no points. */
export function PictureAward({ award, reveal }: { award: Award | null; reveal: Reveal | null }) {
  const say = useSay();
  return (
    <div className="pr">
      {award && (
        <div className="gl-card pr-award">
          <p className="pr-award-line" role="status">{awardText(award, say)}</p>
          {awardFigures(award, say).map((line) => <p key={line}>{line}</p>)}
        </div>
      )}
      {reveal && (
        <>
          <PaintedPicture picture={reveal.picture} cols={reveal.cols} rows={reveal.rows} open={reveal.replay.map((s) => s.piece)} named className="pr-phone-canvas" />
          <p className="pr-note">{outcomeText(reveal, say)}</p>
          {reveal.title && <p className="pr-about"><b>{reveal.title}</b>{reveal.source && <span>{reveal.source}</span>}</p>}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the report

/** The picture's part of the teacher's report: the painted picture, the vote, and who placed what with each student's award. */
export function PictureReport({ report }: { report: RevealReport }) {
  const say = useSay();
  const id = useId();
  return (
    <section className="stack con-stack-sm pr-report" aria-labelledby={id}>
      <h2 id={id}>{say("The picture")}</h2>
      <PaintedPicture picture={report.picture} cols={report.cols} rows={report.rows} open={report.placed.map((p) => p.piece)} named />
      {(report.title || report.source) && <p className="muted" style={{ margin: 0 }}>{[report.title, report.source].filter(Boolean).join(" · ")}</p>}
      <div className="con-stats" role="group" aria-label={say("How the picture went")}>
        <div className="con-stat"><span className="con-stat-label">{say("Pieces painted")}</span>
          <strong className="con-stat-value">{say("{n} of {m}", { n: report.painted, m: report.pieces })}</strong></div>
        <div className="con-stat"><span className="con-stat-label">{say("A piece cost")}</span>
          <strong className="con-stat-value">{report.brushesPerPiece === 1 ? say("1 brush") : say("{n} brushes", { n: report.brushesPerPiece })}</strong></div>
        <div className="con-stat"><span className="con-stat-label">{say("Brushes earned")}</span><strong className="con-stat-value">{report.brushesEarned}</strong></div>
        <div className="con-stat"><span className="con-stat-label">{say("Brushes spent")}</span><strong className="con-stat-value">{report.brushesSpent}</strong></div>
      </div>
      <p className="muted" style={{ margin: 0 }}>
        {outcomeText(report, say)}
        {report.finishedAfterClock && <>{" "}{say("Some pieces were painted after the questions stopped.")}</>}
        {" "}{say("The class ended on: {question}", { question: report.endQuestion === DEFAULT_END_QUESTION ? say.known(DEFAULT_END_QUESTION) : report.endQuestion })}
      </p>
      {report.vote && <p className="muted" style={{ margin: 0 }}>{voteLine(report.vote, say)}</p>}
      <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby={id + "cap"}>
        <table>
          <caption id={id + "cap"} className="sr-only">{say("Who painted which pieces, and each student's award")}</caption>
          <thead>
            <tr>
              <th scope="col">{say("Name")}</th><th scope="col" className="num">{say("Brushes earned")}</th>
              <th scope="col" className="num">{say("Pieces painted")}</th><th scope="col">{say("Which pieces, in order")}</th><th scope="col">{say("Award")}</th>
            </tr>
          </thead>
          <tbody>
            {report.students.map((s) => (
              <tr key={s.id}>
                <th scope="row">{s.name}</th>
                <td className="num">{s.brushes}</td>
                <td className="num">{s.pieces}</td>
                <td className="pr-numbers">{s.placed.length > 0 ? s.placed.join(", ") : "–"}</td>
                <td>{awardLabel(s.award, say)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
