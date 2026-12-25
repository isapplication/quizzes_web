/*
 * Picture reveal (picture-reveal-design.md): a payoff on the Own-pace round, not a mode. Right answers earn brushes, a
 * student spends brushes to open a numbered piece of one covered picture for the whole class, and nobody is ranked.
 * The game server decides every brush, every piece and every award (libs/scoring/Picture.java,
 * services/game/.../PictureReveal.java); this file only reads what it sends, words it, and repeats the setup estimate.
 * Nothing here judges an answer or pays a brush.
 */
import type { Say } from "@/lib/say";
import { type MediaRef, PICTURE } from "./media";

// ---------------------------------------------------------------- numbers the game server owns (pinned in sharedConstants.test.ts)

/** Picture.SIZES: the piece counts a canvas can have. */
export const PIECE_SIZES = [24, 60, 120] as const;
/** Picture.SECONDS_A_QUESTION: the estimate's guess at how long a question takes. */
export const SECONDS_A_QUESTION = 20;
/** Picture.FIRST_TIME_RIGHT: the estimate's guess at how often a first answer is fully right. */
export const FIRST_TIME_RIGHT = 0.65;
/** Picture.HEADROOM: the share of the expected brushes a canvas is sized for. */
export const HEADROOM = 0.8;
/** Picture.BRUSHES_FIRST: brushes for a fully right answer on a question's first showing. */
export const BRUSHES_FIRST = 2;
/** Picture.BRUSHES_RETURN: brushes for a fully right answer on a return. */
export const BRUSHES_RETURN = 1;
/** Picture.MAX_PICTURES: with two or more the class votes. */
export const MAX_PICTURES = 4;
/** Picture.VOTE_MS: how long the vote between pictures stays open. */
export const VOTE_MS = 15_000;
/** Picture.FINISH_WINDOW_MS: how long the canvas stays open once the questions stop. */
export const FINISH_WINDOW_MS = 120_000;
/** Picture.REPLAY_MS: how long the replay at the end lasts. */
export const REPLAY_MS = 20_000;
/** Picture.DEFAULT_END_QUESTION: what the class screen ends on when the teacher types nothing. */
export const DEFAULT_END_QUESTION = "What do you notice?";
/** Picture.MAX_TITLE, Picture.MAX_SOURCE and Picture.MAX_END_QUESTION: the longest each line may be. */
export const MAX_TITLE = 120;
export const MAX_SOURCE = 120;
export const MAX_END_QUESTION = 160;
/** A piece on a phone is never smaller than this, in CSS pixels: the canvas scrolls before a piece shrinks. */
export const MIN_PIECE_PX = 44;

/** The payoff's name on the wire (Payoff.PICTURE). */
export const PICTURE_PAYOFF = "PICTURE";

/** Picture.AWARD_KEYS, then the two everyone else gets (Picture.PAINTED, Picture.TOOK_PART). */
export const AWARD_KEYS = ["FIRST_PIECE", "LAST_PIECE", "MOST_PIECES", "SECOND_TIME", "MOST_REACHED", "BEST_FIRST_TIME", "MOST_PARTS",
  "KEPT_GOING", "PAINTED", "TOOK_PART"] as const;
export type AwardKey = (typeof AWARD_KEYS)[number];

// ---------------------------------------------------------------- the setup estimate (Picture.estimate, mirrored)

/** Picture.expectedBrushes: the brushes a class should earn, rounded down. */
export function expectedBrushes(students: number, minutes: number): number {
  return Math.floor(Math.max(0, students) * Math.max(0, minutes) * (60 / SECONDS_A_QUESTION) * FIRST_TIME_RIGHT * BRUSHES_FIRST + 1e-9);
}

/** Picture.costPerPiece: the expected brushes less the headroom, shared over the pieces and rounded down; never less than 1. */
export function costPerPiece(expected: number, pieces: number): number {
  return Math.max(1, Math.floor((expected * HEADROOM) / Math.max(1, pieces) + 1e-9));
}

export const validSize = (pieces: number | null | undefined): pieces is 24 | 60 | 120 => (PIECE_SIZES as readonly number[]).includes(pieces as number);

/** Picture.pieces: the largest canvas on which a piece costs 2 brushes or more, and the smallest when there is none. */
export function fitPieces(students: number, minutes: number): number {
  const expected = expectedBrushes(students, minutes);
  let fit: number = PIECE_SIZES[0];
  for (const size of PIECE_SIZES) if (costPerPiece(expected, size) >= 2) fit = Math.max(fit, size);
  return fit;
}

/** Picture.Estimate. */
export interface Estimate {
  expectedBrushes: number;
  pieces: number;
  brushesPerPiece: number;
  brushesNeeded: number;
  finishes: boolean;
  piecesLikely: number;
}

/** Picture.estimate: {@code wanted} 24, 60 or 120, or anything else for the size that fits the class. */
export function estimate(students: number, minutes: number, wanted: number | null): Estimate {
  const expected = expectedBrushes(students, minutes);
  const size = validSize(wanted) ? wanted : fitPieces(students, minutes);
  const cost = costPerPiece(expected, size);
  const needed = size * cost;
  return { expectedBrushes: expected, pieces: size, brushesPerPiece: cost, brushesNeeded: needed, finishes: expected >= needed,
    piecesLikely: Math.min(size, Math.floor(expected / cost)) };
}

/** The estimate in plain words, one sentence each. The last line says whether the class is expected to finish, and what to do when not. */
export function estimateLines(students: number, minutes: number, wanted: number | null, say: Say): string[] {
  const e = estimate(students, minutes, wanted);
  const lines = [
    say(students === 1 ? "1 student in {min} minutes should earn about {n} brushes." : "{students} students in {min} minutes should earn about {n} brushes.",
      { students, min: minutes, n: e.expectedBrushes }),
    say(e.brushesPerPiece === 1 ? "{pieces} pieces at 1 brush each needs {n}." : "{pieces} pieces at {cost} brushes each needs {n}.",
      { pieces: e.pieces, cost: e.brushesPerPiece, n: e.brushesNeeded }),
  ];
  if (e.finishes) lines.push(say("Your class should finish the picture."));
  else if (e.pieces === PIECE_SIZES[0]) {
    lines.push(say("A class this small is not expected to finish the picture in this time: it will probably paint about {n} of {pieces} pieces. Choose more minutes, or leave it and press Finish the picture at the end.",
      { n: e.piecesLikely, pieces: e.pieces }));
  } else {
    lines.push(say("At this size the class will probably paint about {n} of {pieces} pieces. Choose fewer pieces or more minutes.", { n: e.piecesLikely, pieces: e.pieces }));
  }
  return lines;
}

// ---------------------------------------------------------------- teacher setup

/** What the teacher has chosen on the Own-pace card. {@code pieces} null: fit the class. */
export interface RevealSetup {
  on: boolean;
  pictures: MediaRef[];
  title: string;
  source: string;
  endQuestion: string;
  pieces: number | null;
  /** About how many students will play: for the estimate only. The game server sizes the canvas for who is there at Start. */
  students: number;
}

export const NEW_SETUP: RevealSetup = { on: false, pictures: [], title: "", source: "", endQuestion: "", pieces: null, students: 25 };

/** Where a problem is, so the page can move focus there: a picture (by its place) or one of the text lines. */
export interface SetupProblem {
  field: "pictures" | "picture" | "title" | "source" | "endQuestion" | "pieces";
  /** The picture's place (from 0), for {@code field: "picture"}. */
  index?: number;
  /** The server's refusal this prevents (LiveService.revealPicture). */
  code: string;
  message: string;
}

/**
 * Why this setup cannot be hosted yet, in words that say what is wrong and what to do; null when it can. Every refusal
 * the Quiz API makes of a picture reveal's own fields is caught here first, so a teacher reads it beside the field and
 * not as a failed request. A picture another school owns, or one removed a moment ago, only the API can know: its own
 * message is shown then.
 */
export function setupProblem(s: RevealSetup, say: Say): SetupProblem | null {
  if (!s.on) return null;
  if (s.pictures.length === 0) {
    return { field: "pictures", code: "reveal_picture_missing", message: say("A picture reveal needs a picture to paint. Press “+ Add a picture” and choose a JPEG or PNG.") };
  }
  if (s.pictures.length > MAX_PICTURES) {
    return { field: "pictures", code: "reveal_too_many_pictures",
      message: say("A picture reveal takes up to 4 pictures to vote on, and you chose {n}. Take {m} out.", { n: s.pictures.length, m: s.pictures.length - MAX_PICTURES }) };
  }
  const seen = new Set<string>();
  for (let i = 0; i < s.pictures.length; i++) {
    const p = s.pictures[i];
    const n = i + 1;
    if (p.removed) {
      return { field: "picture", index: i, code: "reveal_picture_removed",
        message: say("Picture {n} was removed from your school's pictures, so it cannot be shown. Replace it, or take it out.", { n }) };
    }
    const alt = p.alt.trim();
    if (!alt) {
      return { field: "picture", index: i, code: "reveal_alt_missing",
        message: say("Describe picture {n} in a few words. Screen readers and read-aloud say it, and it shows if the picture is ever removed.", { n }) };
    }
    if (alt.length > PICTURE.maxAlt) {
      return { field: "picture", index: i, code: "reveal_alt_too_long",
        message: say("Picture {n}'s description has {m} characters. Keep it to 120 or fewer.", { n, m: alt.length }) };
    }
    if (seen.has(p.mediaId)) {
      return { field: "picture", index: i, code: "reveal_picture_twice", message: say("The same picture is in the vote twice. Take one out, or choose a different picture.") };
    }
    seen.add(p.mediaId);
  }
  if (s.pieces !== null && !validSize(s.pieces)) {
    return { field: "pieces", code: "invalid_reveal_pieces", message: say("A canvas has 24, 60 or 120 pieces. Choose one of those, or Fit the class.") };
  }
  if (s.title.trim().length > MAX_TITLE) {
    return { field: "title", code: "reveal_text_too_long",
      message: say("The line about what the picture is has {n} characters. Keep it to {m} or fewer.", { n: s.title.trim().length, m: MAX_TITLE }) };
  }
  if (s.source.trim().length > MAX_SOURCE) {
    return { field: "source", code: "reveal_text_too_long",
      message: say("The line about where the picture is from has {n} characters. Keep it to {m} or fewer.", { n: s.source.trim().length, m: MAX_SOURCE }) };
  }
  if (s.endQuestion.trim().length > MAX_END_QUESTION) {
    return { field: "endQuestion", code: "reveal_text_too_long",
      message: say("The question to end with has {n} characters. Keep it to {m} or fewer.", { n: s.endQuestion.trim().length, m: MAX_END_QUESTION }) };
  }
  return null;
}

/** The two fields a picture reveal adds to the host request (LiveController.HostRequest), or both null without one. */
export function revealRequest(s: RevealSetup, ownPace: boolean): {
  payoff: string | null;
  picture: { pictures: { mediaId: string; alt: string }[]; title: string | null; source: string | null; endQuestion: string | null; pieces: number | null } | null;
} {
  if (!ownPace || !s.on) return { payoff: null, picture: null };
  const text = (t: string) => t.trim() || null;
  return {
    payoff: PICTURE_PAYOFF,
    picture: {
      pictures: s.pictures.map((p) => ({ mediaId: p.mediaId, alt: p.alt.trim() })),
      title: text(s.title), source: text(s.source), endQuestion: text(s.endQuestion), pieces: validSize(s.pieces) ? s.pieces : null,
    },
  };
}

// ---------------------------------------------------------------- what the game server sends

const num = (v: unknown, fallback = 0) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
const text = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

/** A picture as a screen is sent it. {@code url} is empty when the picture was removed: screens then show its words. */
export interface RevealPicture {
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
  removed: boolean;
}

export function parsePicture(raw: unknown): RevealPicture | null {
  const m = obj(raw);
  if (!m) return null;
  const url = text(m.url) ?? "";
  const size = (v: unknown) => (typeof v === "number" && v > 0 ? v : null);
  return { url: m.removed === true ? "" : url, alt: text(m.alt) ?? "", width: size(m.width), height: size(m.height), removed: m.removed === true || !url };
}

/** The canvas as every screen draws it. Pieces are numbered from 1, left to right, top row first; the grid is the server's. */
export interface Canvas {
  picture: RevealPicture;
  pieces: number;
  cols: number;
  rows: number;
  cost: number;
  /** The numbers of the pieces already painted. */
  open: number[];
  finishing: boolean;
  finishEndsAt: number;
}

const pieceList = (v: unknown, pieces: number): number[] =>
  (Array.isArray(v) ? [...new Set(v.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= pieces))] : []);

export function parseCanvas(raw: unknown): Canvas | null {
  const m = obj(raw);
  const picture = parsePicture(m?.picture);
  if (!m || !picture) return null;
  const pieces = num(m.pieces), cols = num(m.cols), rows = num(m.rows);
  if (pieces < 1 || cols < 1 || rows < 1 || cols * rows !== pieces) return null;
  return { picture, pieces, cols, rows, cost: Math.max(1, num(m.cost, 1)), open: pieceList(m.open, pieces), finishing: m.finishing === true,
    finishEndsAt: num(m.finishEndsAt) };
}

/** The class screen's canvas: the same, with the class's totals. Never a name, a student or a question. */
export interface HostCanvas extends Canvas {
  brushesEarned: number;
  brushesSpent: number;
  /** How many connected students hold enough brushes for a piece right now. */
  canPaint: number;
  questionsOver: boolean;
}

export function parseHostCanvas(raw: unknown): HostCanvas | null {
  const c = parseCanvas(raw);
  const m = obj(raw);
  if (!c || !m) return null;
  return { ...c, brushesEarned: num(m.brushesEarned), brushesSpent: num(m.brushesSpent), canPaint: num(m.canPaint), questionsOver: m.questionsOver === true };
}

/** The vote between pictures as the class screen sees it: a count for each picture, never who chose what. */
export interface HostVote {
  pictures: RevealPicture[];
  endsAt: number;
  votes: number[];
  voted: number;
  players: number;
}

const pictures = (v: unknown): RevealPicture[] => (Array.isArray(v) ? v.flatMap((p) => { const x = parsePicture(p); return x ? [x] : []; }) : []);

export function parseHostVote(raw: unknown, before?: HostVote | null): HostVote | null {
  const m = obj(raw);
  if (!m) return null;
  const shown = pictures(m.pictures);
  const list = shown.length > 0 ? shown : before?.pictures ?? [];
  if (list.length < 2) return null;
  const counts = Array.isArray(m.votes) ? m.votes.map((n) => num(n)) : before?.votes ?? [];
  return { pictures: list, endsAt: num(m.endsAt, before?.endsAt ?? 0), votes: list.map((_, i) => counts[i] ?? 0), voted: num(m.voted, before?.voted ?? 0),
    players: num(m.players, before?.players ?? 0) };
}

/** A student's brushes: what they hold, what a piece costs, and what they have earned and painted so far. */
export interface Brushes {
  balance: number;
  cost: number;
  earned: number;
  painted: number;
  /** What the last answer earned (0 for anything but a fully right answer). */
  gained: number;
}

export const NO_BRUSHES: Brushes = { balance: 0, cost: 1, earned: 0, painted: 0, gained: 0 };

export function parseBrushes(raw: unknown, before: Brushes = NO_BRUSHES): Brushes {
  const m = obj(raw);
  if (!m) return before;
  return { balance: Math.max(0, num(m.balance, before.balance)), cost: Math.max(1, num(m.cost, before.cost)), earned: num(m.earned, before.earned),
    painted: num(m.painted, before.painted), gained: num(m.gained) };
}

export const canAfford = (b: Brushes): boolean => b.cost > 0 && b.balance >= b.cost;

export const REFUSALS = ["taken", "brushes", "piece", "closed"] as const;
export type Refusal = (typeof REFUSALS)[number];

/** What the phone says under the canvas after a tap: the piece it opened, or why it did not. */
export interface PaintNote {
  ok: boolean;
  piece: number;
  reason: Refusal | null;
  /** The game server's own sentence, when it sent one. */
  message: string | null;
}

/** One phone's part of a picture reveal: the vote, the canvas, its own brushes and the last thing it was told. */
export interface PicturePhone {
  vote: { pictures: RevealPicture[]; endsAt: number; mine: number | null; chosen: number | null } | null;
  canvas: Canvas | null;
  brushes: Brushes;
  note: PaintNote | null;
}

export const NEW_PHONE: PicturePhone = { vote: null, canvas: null, brushes: NO_BRUSHES, note: null };

const withOpen = (c: Canvas, more: number[]): Canvas => {
  const fresh = more.filter((n) => Number.isInteger(n) && n >= 1 && n <= c.pieces && !c.open.includes(n));
  return fresh.length === 0 ? c : { ...c, open: [...c.open, ...fresh] };
};

/**
 * A phone's picture state after one message from the game server. Messages that are not the picture's leave it as it
 * was (the same object), so a caller can tell nothing changed. A phone in a game with no picture reveal stays null.
 */
export function phoneAfter(state: PicturePhone | null, m: Record<string, unknown>): PicturePhone | null {
  const s = state ?? NEW_PHONE;
  switch (m.type) {
    case "joined": {
      // A join or a rejoin: the vote and this student's own pick, or the canvas and this student's own brushes.
      const p = obj(m.picture);
      if (!p) return m.payoff === PICTURE_PAYOFF ? s : state;
      if (p.state === "vote") {
        const shown = pictures(p.pictures);
        return { ...NEW_PHONE, vote: { pictures: shown, endsAt: num(p.endsAt), mine: typeof p.voted === "number" ? p.voted : null, chosen: null } };
      }
      const canvas = parseCanvas(p);
      return canvas ? { vote: null, canvas, brushes: parseBrushes(p.brushes, { ...NO_BRUSHES, cost: canvas.cost }), note: null } : s;
    }
    case "pictureVote":
      return { ...NEW_PHONE, vote: { pictures: pictures(m.pictures), endsAt: num(m.endsAt), mine: null, chosen: null } };
    case "pictureVoted":
      return s.vote ? { ...s, vote: { ...s.vote, mine: num(m.picture) }, note: null } : state;
    case "pictureChosen":
      return s.vote ? { ...s, vote: { ...s.vote, chosen: num(m.picture) } } : state;
    case "pictureRefused":
      return { ...s, note: { ok: false, piece: 0, reason: null, message: text(m.message) } };
    case "pictureStart": {
      const canvas = parseCanvas(m);
      return canvas ? { vote: null, canvas, brushes: { ...s.brushes, cost: canvas.cost }, note: null } : state;
    }
    case "pieces":
      return s.canvas && Array.isArray(m.opened) ? { ...s, canvas: withOpen(s.canvas, m.opened as number[]) } : state;
    case "pictureFinishing":
      return s.canvas ? { ...s, canvas: { ...s.canvas, finishing: true, finishEndsAt: num(m.endsAt) } } : state;
    case "ownResult":
      return m.brushes && state ? { ...s, brushes: parseBrushes(m.brushes, s.brushes) } : state;
    case "ownQuestion":
      // The next question: what the last answer earned has been said.
      return state && s.brushes.gained > 0 ? { ...s, brushes: { ...s.brushes, gained: 0 } } : state;
    case "painted": {
      if (!s.canvas) return state;
      const piece = num(m.piece);
      const ok = m.ok === true;
      const reason = (REFUSALS as readonly string[]).includes(m.reason as string) ? (m.reason as Refusal) : null;
      // A piece someone else just took is open all the same, so it stops being offered on this phone at once.
      const canvas = ok || reason === "taken" ? withOpen(s.canvas, [piece]) : s.canvas;
      return { ...s, canvas, brushes: { ...parseBrushes(m, s.brushes), gained: s.brushes.gained }, note: { ok, piece, reason, message: ok ? null : text(m.message) } };
    }
    default:
      return state;
  }
}

// ---------------------------------------------------------------- the grid

/** Picture.region: which of nine parts of the canvas (0 top left to 8 bottom right) a piece lies in. */
export function regionOf(piece: number, cols: number, rows: number): number {
  const at = Math.max(0, Math.min(cols * rows - 1, piece - 1));
  return Math.floor((Math.floor(at / cols) * 3) / rows) * 3 + Math.floor(((at % cols) * 3) / cols);
}

/** "Piece 37, top left": how a piece is named in the list, by read-aloud and by a screen reader. Never by a colour. */
export function pieceLabel(piece: number, cols: number, rows: number, say: Say): string {
  const n = piece;
  switch (regionOf(piece, cols, rows)) {
    case 0: return say("Piece {n}, top left", { n });
    case 1: return say("Piece {n}, top middle", { n });
    case 2: return say("Piece {n}, top right", { n });
    case 3: return say("Piece {n}, middle left", { n });
    case 4: return say("Piece {n}, centre", { n });
    case 5: return say("Piece {n}, middle right", { n });
    case 6: return say("Piece {n}, bottom left", { n });
    case 7: return say("Piece {n}, bottom middle", { n });
    default: return say("Piece {n}, bottom right", { n });
  }
}

/** The pieces still covered, in number order. */
export function coveredPieces(c: { pieces: number; open: number[] }): number[] {
  const open = new Set(c.open);
  return Array.from({ length: c.pieces }, (_, i) => i + 1).filter((n) => !open.has(n));
}

/**
 * How wide the phone's canvas must be so that no piece is smaller than {@link MIN_PIECE_PX} either way. A canvas wider
 * than the phone scrolls inside its own box: 120 pieces do not fit 375 px at 44 px each, and a piece is never shrunk.
 */
export function canvasMinWidth(cols: number, rows: number, width: number | null, height: number | null): number {
  const ratio = width && height ? width / height : cols / rows;
  return Math.ceil(Math.max(cols * MIN_PIECE_PX, rows * MIN_PIECE_PX * ratio));
}

export const ARROWS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"] as const;

/**
 * The covered piece an arrow key moves to from {@code piece}: the nearest one in that direction along the same row or
 * column, over any open pieces between. Null when there is none, and the key is then left to scroll the canvas.
 */
export function nextPiece(piece: number, key: string, c: { cols: number; rows: number; open: number[] }): number | null {
  const step = key === "ArrowLeft" ? -1 : key === "ArrowRight" ? 1 : key === "ArrowUp" ? -c.cols : key === "ArrowDown" ? c.cols : 0;
  if (step === 0) return null;
  const open = new Set(c.open);
  const row = Math.floor((piece - 1) / c.cols);
  for (let n = piece + step; n >= 1 && n <= c.cols * c.rows; n += step) {
    if (Math.abs(step) === 1 && Math.floor((n - 1) / c.cols) !== row) return null;
    if (!open.has(n)) return n;
  }
  return null;
}

// ---------------------------------------------------------------- the end: the reveal, the replay and the awards

/** The ending every screen gets. It names nobody. */
export interface Reveal {
  picture: RevealPicture;
  title: string | null;
  source: string | null;
  endQuestion: string;
  pieces: number;
  cols: number;
  rows: number;
  painted: number;
  complete: boolean;
  /** Every painted piece in the order it was painted, with how long into the replay it lifts. */
  replay: { piece: number; atMs: number }[];
  replayMs: number;
}

export function parseReveal(raw: unknown): Reveal | null {
  const m = obj(raw);
  const picture = parsePicture(m?.picture);
  if (!m || !picture) return null;
  const pieces = num(m.pieces), cols = num(m.cols), rows = num(m.rows);
  if (pieces < 1 || cols < 1 || rows < 1 || cols * rows !== pieces) return null;
  const seen = new Set<number>();
  const replay = (Array.isArray(m.replay) ? m.replay : []).flatMap((s) => {
    const step = obj(s);
    const piece = num(step?.piece);
    if (!step || !Number.isInteger(piece) || piece < 1 || piece > pieces || seen.has(piece)) return [];
    seen.add(piece);
    return [{ piece, atMs: Math.max(0, num(step.atMs)) }];
  });
  return { picture, title: text(m.title), source: text(m.source), endQuestion: text(m.endQuestion) ?? DEFAULT_END_QUESTION, pieces, cols, rows,
    painted: num(m.painted, replay.length), complete: m.complete === true, replay, replayMs: Math.max(1, num(m.replayMs, REPLAY_MS)) };
}

/** The pieces lifted {@code elapsedMs} into the replay, in the order they were painted. The order never depends on motion. */
export function replayLifted(reveal: Pick<Reveal, "replay">, elapsedMs: number): number[] {
  return reveal.replay.filter((s) => s.atMs <= elapsedMs).map((s) => s.piece);
}

/** One student's own ending: their one award and their own figures. No place and no points are in it. */
export interface Award {
  key: AwardKey;
  pieces: number;
  firstRight: number;
  returnRight: number;
  reached: number;
  brushes: number;
}

export function parseAward(raw: unknown): Award | null {
  const m = obj(raw);
  if (!m) return null;
  const pieces = num(m.pieces);
  const key = (AWARD_KEYS as readonly string[]).includes(m.key as string) ? (m.key as AwardKey) : pieces > 0 ? "PAINTED" : "TOOK_PART";
  return { key, pieces, firstRight: num(m.firstRight), returnRight: num(m.returnRight), reached: num(m.reached), brushes: num(m.brushes) };
}

const paintedText = (n: number, say: Say) => (n === 1 ? say("You painted 1 piece.") : say("You painted {n} pieces.", { n }));
const tookPart = (say: Say) => say("You were part of this picture.");

/**
 * A student's award in words. The game server sends the key; the words are ours. A student who painted nothing is
 * never told a count of zero: they were part of the picture, which is true.
 */
export function awardText(a: Award, say: Say): string {
  // An award whose own figure came as zero is not worded with a zero: the student hears what is true and kind.
  const plain = () => (a.pieces > 0 ? paintedText(a.pieces, say) : tookPart(say));
  switch (a.key) {
    case "FIRST_PIECE": return say("First brush: you painted the very first piece.");
    case "LAST_PIECE": return say("Finishing touch: you painted the last piece.");
    case "MOST_PIECES": return a.pieces < 1 ? plain() : a.pieces === 1 ? say("Busy brush: you painted 1 piece.") : say("Busy brush: you painted {n} pieces.", { n: a.pieces });
    case "SECOND_TIME": return a.returnRight < 1 ? plain() : a.returnRight === 1 ? say("Got it the second time: 1 question came back and you got it right.")
      : say("Got it the second time: {n} questions came back and you got them right.", { n: a.returnRight });
    case "MOST_REACHED": return a.reached < 1 ? plain() : a.reached === 1 ? say("Explorer: you reached 1 question.") : say("Explorer: you reached {n} questions.", { n: a.reached });
    case "BEST_FIRST_TIME": return a.firstRight < 1 ? plain()
      : say("Sharp eye: {n} of your {m} answers were right the first time.", { n: a.firstRight, m: Math.max(a.reached, a.firstRight) });
    case "MOST_PARTS": return say("All around the canvas: you painted in many parts of the picture.");
    case "KEPT_GOING": return say("Kept going: you painted after the questions stopped.");
    default: return plain();
  }
}

/** The two plain lines under the award, each left out when it would repeat the award or count zero. */
export function awardFigures(a: Award, say: Say): string[] {
  const lines: string[] = [];
  if (a.pieces > 0 && a.key !== "PAINTED" && a.key !== "MOST_PIECES") lines.push(paintedText(a.pieces, say));
  if (a.firstRight > 0 && a.key !== "BEST_FIRST_TIME") {
    lines.push(a.firstRight === 1 ? say("You got 1 right the first time.") : say("You got {n} right the first time.", { n: a.firstRight }));
  }
  return lines;
}

/** An award's short name in the teacher's report. */
export function awardLabel(key: string, say: Say): string {
  switch (key) {
    case "FIRST_PIECE": return say("First piece");
    case "LAST_PIECE": return say("Last piece");
    case "MOST_PIECES": return say("Most pieces");
    case "SECOND_TIME": return say("Right the second time");
    case "MOST_REACHED": return say("Most questions reached");
    case "BEST_FIRST_TIME": return say("Best first-time rate");
    case "MOST_PARTS": return say("Most parts of the canvas");
    case "KEPT_GOING": return say("Kept going after the clock");
    case "PAINTED": return say("Painted");
    default: return say("Took part");
  }
}

// ---------------------------------------------------------------- words for the screens

/** What a phone says after a tap on the canvas: the piece it opened, or what stopped it and what to do next. */
export function paintNoteText(note: PaintNote, brushes: Brushes, say: Say, stopped = false): string {
  if (note.ok) return say("You opened piece {n}.", { n: note.piece });
  // Each reason is worded here, from the game server's own numbers, so it reads in the student's language; a refusal
  // with no reason this app knows (the vote's, or a newer server's) is the server's own sentence.
  switch (note.reason) {
    case "taken": return say("Someone just took that one. Your brushes are safe: pick another piece.");
    case "brushes": return needsText(brushes, say, stopped);
    case "piece": return say("That piece is not on this canvas. Pick a piece from the list.");
    case "closed": return say("The canvas opens when the round starts. Wait for the countdown.");
    default: return note.message ? say.known(note.message) : say("That did not go through. Try it once more.");
  }
}

/** "A piece costs 3 brushes. You have 7." */
export function costText(b: Brushes, say: Say): string {
  return (b.cost === 1 ? say("A piece costs 1 brush.") : say("A piece costs {n} brushes.", { n: b.cost })) + " " + say("You have {n}.", { n: b.balance });
}

/** What a student who cannot afford a piece should do: earn more, or (once the questions have stopped) watch. */
export function earnText(say: Say, stopped = false): string {
  return stopped ? say("The questions have stopped, so no more brushes can be earned. Watch the class finish the picture.")
    : say("Get more answers right to earn brushes, then paint.");
}

/** Why a piece cannot be painted yet, and what to do. */
export function needsText(b: Brushes, say: Say, stopped = false): string {
  return (b.cost === 1 ? say("A piece costs 1 brush and you have {n}.", { n: b.balance }) : say("A piece costs {m} brushes and you have {n}.", { m: b.cost, n: b.balance }))
    + " " + earnText(say, stopped);
}

/** The label beside a piece that cannot be afforded: dimmed, and said in words too. */
export function needsLabel(cost: number, say: Say): string {
  return cost === 1 ? say("Needs 1 brush") : say("Needs {n} brushes", { n: cost });
}

/** What an answer earned, on the result card. Nothing is said for an answer that earned nothing: a miss costs nothing. */
export function gainedText(b: Brushes, say: Say): string | null {
  if (b.gained <= 0) return null;
  return b.gained === 1 ? say("+1 brush") : say("+{n} brushes", { n: b.gained });
}

export function piecesText(painted: number, pieces: number, say: Say): string {
  return say("Pieces: {n} of {m}", { n: painted, m: pieces });
}

export function canPaintText(n: number, say: Say): string {
  return n === 1 ? say("1 student can paint a piece now") : say("{n} students can paint a piece now", { n });
}

/** How the picture came out, for the ending and the report. */
export function outcomeText(r: { painted: number; pieces: number; complete: boolean }, say: Say): string {
  return r.complete ? say("The class painted the whole picture: all {n} pieces.", { n: r.pieces })
    : say("The class painted {n} of {m} pieces.", { n: r.painted, m: r.pieces });
}

// ---------------------------------------------------------------- the report (LIVE_GAME.ROUND_RESULT, GameReports.roundResult)

export interface RevealReport {
  picture: RevealPicture;
  title: string | null;
  source: string | null;
  endQuestion: string;
  pieces: number;
  cols: number;
  rows: number;
  brushesPerPiece: number;
  painted: number;
  complete: boolean;
  brushesEarned: number;
  brushesSpent: number;
  finishedAfterClock: boolean;
  /** Every piece in the order it was painted, and who painted it. Only the teacher's report has this. */
  placed: { piece: number; playerId: string; atMs: number }[];
  /** The vote between pictures, when there was one: a count for each picture and the one the class chose (from 0). */
  vote: { votes: number[]; chosen: number } | null;
  students: { id: string; name: string; brushes: number; pieces: number; award: string; placed: number[] }[];
}

/** The picture's part of an Own-pace round's report; null for a round with no picture reveal, or one that ended before a picture was chosen. */
export function parseRevealReport(round: unknown): RevealReport | null {
  const r = obj(round);
  const m = obj(r?.picture);
  const picture = parsePicture(m?.picture);
  if (!r || !m || !picture) return null;
  const pieces = num(m.pieces), cols = num(m.cols), rows = num(m.rows);
  if (pieces < 1 || cols < 1 || rows < 1 || cols * rows !== pieces) return null;
  const rowsOf = (v: unknown) => (Array.isArray(v) ? v.flatMap((x) => { const o = obj(x); return o ? [o] : []; }) : []);
  const placed = rowsOf(m.placed).flatMap((p) => (typeof p.playerId === "string" && num(p.piece) >= 1 && num(p.piece) <= pieces
    ? [{ piece: num(p.piece), playerId: p.playerId, atMs: num(p.atMs) }] : []));
  const awards = new Map(rowsOf(m.awards).flatMap((a) => (typeof a.playerId === "string" && typeof a.key === "string" ? [[a.playerId, a.key] as const] : [])));
  const vote = obj(m.vote);
  const students = rowsOf(r.students).flatMap((s) => {
    if (typeof s.id !== "string") return [];
    const mine = placed.filter((p) => p.playerId === s.id).map((p) => p.piece);
    const award = typeof s.award === "string" ? s.award : awards.get(s.id) ?? (mine.length > 0 ? "PAINTED" : "TOOK_PART");
    return [{ id: s.id, name: String(s.name ?? ""), brushes: num(s.brushes), pieces: num(s.pieces, mine.length), award, placed: mine }];
  });
  return {
    picture, title: text(m.title), source: text(m.source), endQuestion: text(m.endQuestion) ?? DEFAULT_END_QUESTION, pieces, cols, rows,
    brushesPerPiece: Math.max(1, num(m.brushesPerPiece, 1)), painted: num(m.painted, placed.length), complete: m.complete === true,
    brushesEarned: num(m.brushesEarned), brushesSpent: num(m.brushesSpent), finishedAfterClock: m.finishedAfterClock === true, placed,
    vote: vote && Array.isArray(vote.votes) ? { votes: vote.votes.map((n) => num(n)), chosen: num(vote.chosen) } : null, students,
  };
}

/** The vote's result in one line: which picture the class chose, and how the votes fell. */
export function voteLine(vote: { votes: number[]; chosen: number }, say: Say): string {
  return say("The class voted between {n} pictures and chose picture {m}.", { n: vote.votes.length, m: vote.chosen + 1 })
    + " " + say("Votes: {votes}.", { votes: vote.votes.join(", ") });
}
