import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  PaintedPicture, PaintPanel, PictureAward, PictureHost, PicturePhoneBar, PictureReport, PictureRevealEnd, PictureSetup, PictureVoteHost, PictureVotePhone,
} from "../../components/live/PictureReveal";
import { demoScenesOfGame, howToPlayGame, PICTURE_REVEAL_HELP, PICTURE_REVEAL_HOW, pictureRevealScenes } from "../../lib/howToPlay";
import {
  AWARD_KEYS, type Award, awardFigures, awardLabel, awardText, canAfford, canPaintText, canvasMinWidth, costPerPiece, costText, coveredPieces, estimate,
  estimateLines, expectedBrushes, fitPieces, gainedText, MIN_PIECE_PX, needsLabel, NEW_SETUP, nextPiece, outcomeText, paintNoteText, parseAward, parseBrushes,
  parseCanvas, parseHostCanvas, parseHostVote, parsePicture, parseReveal, parseRevealReport, phoneAfter, type PicturePhone, pieceLabel, piecesText, REFUSALS,
  regionOf, replayLifted, revealRequest, type RevealSetup, setupProblem, voteLine,
} from "../../lib/pictureReveal";
import { english as say } from "../../lib/say";

/*
 * Picture reveal's web side: it reads what the game server sends, words it, and repeats the setup estimate. The server
 * decides every brush, piece and award (PictureTest, PictureRevealGameTest); these check that the messages are read
 * safely, that the estimate matches the server's arithmetic, that every award and refusal has true words, and that the
 * canvas can be painted without a finger and without motion.
 */

const ALT = "A red kite over green hills";
const PIC = { url: "/media/kite.jpg?sig=1", alt: ALT, width: 1200, height: 900 };
const count = (html: string, part: string) => html.split(part).length - 1;

/** A canvas message as PictureReveal.canvas builds it. */
const canvasMsg = (more: Record<string, unknown> = {}) => ({
  picture: PIC, pieces: 24, cols: 6, rows: 4, cost: 2, open: [1, 2, 9], painted: 3, finishing: false, finishEndsAt: 0, serverTime: 1000, ...more,
});

describe("setup's estimate (Picture.estimate)", () => {
  it("expects three questions a minute, 65% right the first time, two brushes each, rounded down", () => {
    expect(expectedBrushes(25, 5)).toBe(487);
    expect(expectedBrushes(8, 5)).toBe(156);
    expect(expectedBrushes(2, 5)).toBe(39);
    expect(expectedBrushes(0, 5)).toBe(0);
  });

  it("shares four fifths of that over the pieces, rounded down and never under one", () => {
    expect(costPerPiece(487, 120)).toBe(3);
    expect(costPerPiece(156, 60)).toBe(2);
    expect(costPerPiece(39, 24)).toBe(1);
    expect(costPerPiece(0, 24)).toBe(1);
  });

  it("fits the largest canvas on which a piece costs two brushes or more, and the smallest when none does", () => {
    expect(fitPieces(25, 5)).toBe(120);
    expect(fitPieces(8, 5)).toBe(60);
    expect(fitPieces(2, 5)).toBe(24);
    expect(fitPieces(1, 2)).toBe(24);
  });

  it("works the three classes of the design, and takes the teacher's own size when it is one of the three", () => {
    expect(estimate(25, 5, null)).toEqual({ expectedBrushes: 487, pieces: 120, brushesPerPiece: 3, brushesNeeded: 360, finishes: true, piecesLikely: 120 });
    expect(estimate(8, 5, null)).toEqual({ expectedBrushes: 156, pieces: 60, brushesPerPiece: 2, brushesNeeded: 120, finishes: true, piecesLikely: 60 });
    expect(estimate(2, 5, null)).toEqual({ expectedBrushes: 39, pieces: 24, brushesPerPiece: 1, brushesNeeded: 24, finishes: true, piecesLikely: 24 });
    expect(estimate(4, 2, 120).pieces).toBe(120);
    expect(estimate(4, 2, 120).finishes).toBe(false);
    expect(estimate(8, 5, 50).pieces).toBe(60);
  });

  it("knows the three small classes that are not expected to finish", () => {
    for (const [students, minutes] of [[2, 2], [2, 3], [3, 2]]) {
      const e = estimate(students, minutes, null);
      expect(e.pieces).toBe(24);
      expect(e.finishes).toBe(false);
      expect(e.piecesLikely).toBeLessThan(24);
    }
    expect(estimate(3, 3, null).finishes).toBe(true);
  });

  it("says the estimate in plain words", () => {
    expect(estimateLines(25, 5, null, say)).toEqual(["25 students in 5 minutes should earn about 487 brushes.", "120 pieces at 3 brushes each needs 360.",
      "Your class should finish the picture."]);
    expect(estimateLines(1, 5, null, say)[0]).toBe("1 student in 5 minutes should earn about 19 brushes.");
  });

  it("tells a small class, in plain words, that it is not expected to finish and what to do", () => {
    expect(estimateLines(2, 2, null, say)).toEqual(["2 students in 2 minutes should earn about 15 brushes.", "24 pieces at 1 brush each needs 24.",
      "A class this small is not expected to finish the picture in this time: it will probably paint about 15 of 24 pieces. Choose more minutes, or leave it and press Finish the picture at the end."]);
    expect(estimateLines(2, 3, null, say)[2]).toContain("not expected to finish");
    expect(estimateLines(3, 2, null, say)[2]).toContain("not expected to finish");
    expect(estimateLines(4, 2, 120, say)[2]).toBe("At this size the class will probably paint about 31 of 120 pieces. Choose fewer pieces or more minutes.");
  });
});

describe("the setup card", () => {
  const on: RevealSetup = { ...NEW_SETUP, on: true, pictures: [{ mediaId: "m1", alt: ALT, url: PIC.url }] };

  it("asks for nothing while the picture reveal is off", () => {
    expect(setupProblem(NEW_SETUP, say)).toBeNull();
    expect(revealRequest(NEW_SETUP, true)).toEqual({ payoff: null, picture: null });
    expect(revealRequest(on, false)).toEqual({ payoff: null, picture: null });
  });

  it("sends the payoff and its pictures the way the Quiz API reads them", () => {
    const setup = { ...on, title: "  Kite day ", endQuestion: "", pieces: 60 };
    expect(setupProblem(setup, say)).toBeNull();
    expect(revealRequest(setup, true)).toEqual({ payoff: "PICTURE",
      picture: { pictures: [{ mediaId: "m1", alt: ALT }], title: "Kite day", source: null, endQuestion: null, pieces: 60 } });
    expect(revealRequest(on, true).picture?.pieces).toBeNull();
  });

  it("catches every refusal of the picture's own fields before the request, and says what to do", () => {
    const five = Array.from({ length: 5 }, (_, i) => ({ mediaId: "m" + i, alt: ALT }));
    const cases: [RevealSetup, string, RegExp][] = [
      [{ ...on, pictures: [] }, "reveal_picture_missing", /needs a picture to paint\. Press/],
      [{ ...on, pictures: five }, "reveal_too_many_pictures", /up to 4 pictures to vote on, and you chose 5\. Take 1 out/],
      [{ ...on, pictures: [{ mediaId: "m1", alt: "  " }] }, "reveal_alt_missing", /Describe picture 1 in a few words/],
      [{ ...on, pictures: [{ mediaId: "m1", alt: "x".repeat(121) }] }, "reveal_alt_too_long", /has 121 characters\. Keep it to 120/],
      [{ ...on, pictures: [{ mediaId: "m1", alt: ALT }, { mediaId: "m1", alt: ALT }] }, "reveal_picture_twice", /in the vote twice\. Take one out/],
      [{ ...on, pictures: [{ mediaId: "m1", alt: ALT, removed: true }] }, "reveal_picture_removed", /Picture 1 was removed .* Replace it/],
      [{ ...on, pieces: 50 }, "invalid_reveal_pieces", /24, 60 or 120 pieces\. Choose one/],
      [{ ...on, title: "x".repeat(121) }, "reveal_text_too_long", /what the picture is has 121 characters\. Keep it to 120/],
      [{ ...on, source: "x".repeat(121) }, "reveal_text_too_long", /where the picture is from has 121 characters/],
      [{ ...on, endQuestion: "x".repeat(161) }, "reveal_text_too_long", /question to end with has 161 characters\. Keep it to 160/],
    ];
    for (const [setup, code, words] of cases) {
      const problem = setupProblem(setup, say);
      expect(problem?.code).toBe(code);
      expect(problem?.message).toMatch(words);
    }
    expect(setupProblem({ ...on, pictures: [{ mediaId: "m1", alt: ALT }, { mediaId: "m2", alt: "" }] }, say)?.index).toBe(1);
  });

  it("is one switch until it is on, then the pictures, the lines, the sizes and the estimate", () => {
    const off = renderToStaticMarkup(createElement(PictureSetup, { value: NEW_SETUP, onChange: () => {}, minutes: 5 }));
    expect(off).toContain("Make it a picture reveal");
    expect(off).not.toContain("Fit the class");
    const html = renderToStaticMarkup(createElement(PictureSetup, { value: { ...on, students: 2 }, onChange: () => {}, minutes: 2 }));
    expect(count(html, 'role="radio"')).toBe(4);
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain('maxLength="160"');
    expect(html).toContain("not expected to finish the picture");
    expect(html).toContain("pr-estimate is-short");
    // The picture is chosen with the question-picture chooser, not a second one.
    expect(readFileSync("src/components/live/PictureReveal.tsx", "utf8")).toContain('import { PictureField } from "@/components/PictureField"');
    expect(html).toContain("no podium and there are no places");
  });
});

describe("what the game server sends", () => {
  it("reads a picture, and takes one with no address as removed", () => {
    expect(parsePicture(PIC)).toEqual({ ...PIC, removed: false });
    expect(parsePicture({ alt: ALT, removed: true, url: "/x" })).toEqual({ url: "", alt: ALT, width: null, height: null, removed: true });
    expect(parsePicture({ alt: ALT })?.removed).toBe(true);
    expect(parsePicture(null)).toBeNull();
  });

  it("reads a canvas, and refuses one whose grid does not hold its pieces", () => {
    const c = parseCanvas(canvasMsg({ open: [1, 2, 9, 9, 99, "x"] }));
    expect(c?.open).toEqual([1, 2, 9]);
    expect([c?.pieces, c?.cols, c?.rows, c?.cost]).toEqual([24, 6, 4, 2]);
    expect(parseCanvas(canvasMsg({ cols: 5 }))).toBeNull();
    expect(parseCanvas({})).toBeNull();
    expect(parseCanvas("canvas")).toBeNull();
  });

  it("reads the class screen's totals, which name nobody", () => {
    const h = parseHostCanvas(canvasMsg({ state: "paint", brushesEarned: 40, brushesSpent: 6, canPaint: 3, questionsOver: true }));
    expect([h?.brushesEarned, h?.brushesSpent, h?.canPaint, h?.questionsOver]).toEqual([40, 6, 3, true]);
    expect(parseHostCanvas(null)).toBeNull();
  });

  it("reads the vote, and keeps the pictures when only the counts come again", () => {
    const first = parseHostVote({ pictures: [PIC, PIC, PIC], endsAt: 16000, votes: [0, 0, 0], voted: 0, players: 5 });
    expect(first?.pictures).toHaveLength(3);
    const next = parseHostVote({ endsAt: 16000, votes: [2, 0, 1], voted: 3, players: 5 }, first);
    expect(next?.pictures).toHaveLength(3);
    expect([next?.votes, next?.voted, next?.players]).toEqual([[2, 0, 1], 3, 5]);
    expect(parseHostVote({ pictures: [PIC] })).toBeNull();
  });

  it("reads a student's brushes, never below zero", () => {
    expect(parseBrushes({ balance: 5, cost: 2, earned: 9, painted: 2, gained: 2 })).toEqual({ balance: 5, cost: 2, earned: 9, painted: 2, gained: 2 });
    expect(parseBrushes({ balance: -3, cost: 0 }).balance).toBe(0);
    expect(parseBrushes({ balance: -3, cost: 0 }).cost).toBe(1);
    expect(canAfford({ balance: 2, cost: 2, earned: 2, painted: 0, gained: 0 })).toBe(true);
    expect(canAfford({ balance: 1, cost: 2, earned: 1, painted: 0, gained: 0 })).toBe(false);
  });
});

describe("a phone's part, message by message", () => {
  const start = () => phoneAfter(null, { type: "pictureStart", ...canvasMsg() }) as PicturePhone;

  it("stays out of a game with no picture reveal", () => {
    expect(phoneAfter(null, { type: "joined", payoff: "NONE" })).toBeNull();
    expect(phoneAfter(null, { type: "ownResult", correct: true })).toBeNull();
    expect(phoneAfter(null, { type: "pieces", opened: [1] })).toBeNull();
    expect(phoneAfter(null, { type: "question" })).toBeNull();
  });

  it("shows the vote, marks this student's own pick, then the class's choice", () => {
    let p = phoneAfter(null, { type: "pictureVote", pictures: [PIC, PIC], endsAt: 16000, serverTime: 1000 });
    expect([p?.vote?.pictures.length, p?.vote?.mine, p?.vote?.chosen]).toEqual([2, null, null]);
    p = phoneAfter(p, { type: "pictureVoted", picture: 1 });
    expect(p?.vote?.mine).toBe(1);
    p = phoneAfter(p, { type: "pictureChosen", picture: 0, votes: [3, 1] });
    expect(p?.vote?.chosen).toBe(0);
    p = phoneAfter(p, { type: "pictureStart", ...canvasMsg() });
    expect(p?.vote).toBeNull();
    expect(p?.canvas?.open).toEqual([1, 2, 9]);
    expect(p?.brushes.cost).toBe(2);
  });

  it("restores the vote and this student's pick on a rejoin", () => {
    const p = phoneAfter(null, { type: "joined", payoff: "PICTURE", picture: { state: "vote", pictures: [PIC, PIC, PIC], endsAt: 16000, voted: 2, serverTime: 9000 } });
    expect([p?.vote?.pictures.length, p?.vote?.mine, p?.canvas]).toEqual([3, 2, null]);
    const fresh = phoneAfter(null, { type: "joined", payoff: "PICTURE", picture: { state: "vote", pictures: [PIC, PIC], endsAt: 16000, voted: null } });
    expect(fresh?.vote?.mine).toBeNull();
  });

  it("restores the canvas and this student's own brushes on a rejoin", () => {
    const p = phoneAfter(null, { type: "joined", payoff: "PICTURE",
      picture: { state: "paint", ...canvasMsg({ finishing: true, finishEndsAt: 99000 }), brushes: { balance: 4, cost: 2, earned: 8, painted: 2, gained: 0 } } });
    expect(p?.canvas?.open).toEqual([1, 2, 9]);
    expect([p?.canvas?.finishing, p?.canvas?.finishEndsAt]).toEqual([true, 99000]);
    expect(p?.brushes).toEqual({ balance: 4, cost: 2, earned: 8, painted: 2, gained: 0 });
  });

  it("takes the brushes an answer earned, and stops saying so at the next question", () => {
    let p = phoneAfter(start(), { type: "ownResult", correct: true, brushes: { balance: 2, cost: 2, earned: 2, painted: 0, gained: 2 } });
    expect([p?.brushes.balance, p?.brushes.gained]).toEqual([2, 2]);
    p = phoneAfter(p, { type: "ownQuestion", index: 3 });
    expect([p?.brushes.balance, p?.brushes.gained]).toEqual([2, 0]);
  });

  it("opens the pieces the class painted, once each", () => {
    const p = phoneAfter(start(), { type: "pieces", opened: [3, 9, 4], painted: 5, pieces: 24 });
    expect(p?.canvas?.open).toEqual([1, 2, 9, 3, 4]);
    expect(phoneAfter(start(), { type: "pictureFinishing", endsAt: 121000 })?.canvas?.finishing).toBe(true);
  });

  it("opens the piece this student painted and takes the new balance", () => {
    const p = phoneAfter(start(), { type: "painted", ok: true, piece: 7, balance: 0, cost: 2, earned: 2, painted: 1, open: 4, pieces: 24 });
    expect(p?.canvas?.open).toContain(7);
    expect([p?.brushes.balance, p?.brushes.painted]).toEqual([0, 1]);
    expect(p?.note).toEqual({ ok: true, piece: 7, reason: null, message: null });
  });

  it("keeps every refusal's reason, and opens a piece someone else just took", () => {
    expect(REFUSALS).toEqual(["taken", "brushes", "piece", "closed"]);
    for (const reason of REFUSALS) {
      const p = phoneAfter(start(), { type: "painted", ok: false, piece: 7, reason, message: "server words", balance: 1, cost: 2, earned: 3, painted: 1 });
      expect(p?.note?.ok).toBe(false);
      expect(p?.note?.reason).toBe(reason);
      expect(p?.brushes.balance).toBe(1);
      expect(p?.canvas?.open.includes(7)).toBe(reason === "taken");
    }
  });
});

describe("every refusal says what happened and what to do", () => {
  const brushes = { balance: 1, cost: 3, earned: 1, painted: 0, gained: 0 };
  const note = (reason: (typeof REFUSALS)[number] | null, message: string | null = null) => ({ ok: false, piece: 7, reason, message });

  it("words each reason from the game server's own numbers", () => {
    expect(paintNoteText(note("taken"), brushes, say)).toBe("Someone just took that one. Your brushes are safe: pick another piece.");
    expect(paintNoteText(note("brushes"), brushes, say)).toBe("A piece costs 3 brushes and you have 1. Get more answers right to earn brushes, then paint.");
    expect(paintNoteText(note("brushes"), { ...brushes, cost: 1, balance: 0 }, say)).toBe("A piece costs 1 brush and you have 0. Get more answers right to earn brushes, then paint.");
    expect(paintNoteText(note("brushes"), { ...brushes, cost: 1, balance: 0 }, say, true))
      .toBe("A piece costs 1 brush and you have 0. The questions have stopped, so no more brushes can be earned. Watch the class finish the picture.");
    expect(paintNoteText(note("piece"), brushes, say)).toBe("That piece is not on this canvas. Pick a piece from the list.");
    expect(paintNoteText(note("closed"), brushes, say)).toBe("The canvas opens when the round starts. Wait for the countdown.");
  });

  it("passes on the game server's own sentence for a refusal it has no reason for, such as a second vote", () => {
    expect(paintNoteText(note(null, "You have already voted. Everyone has one vote."), brushes, say)).toBe("You have already voted. Everyone has one vote.");
    expect(paintNoteText(note(null, "There is no vote open right now."), brushes, say)).toBe("There is no vote open right now.");
    expect(paintNoteText(note(null), brushes, say)).toBe("That did not go through. Try it once more.");
  });

  it("says which piece a tap opened, and what a piece costs", () => {
    expect(paintNoteText({ ok: true, piece: 7, reason: null, message: null }, brushes, say)).toBe("You opened piece 7.");
    expect(costText(brushes, say)).toBe("A piece costs 3 brushes. You have 1.");
    expect(costText({ ...brushes, cost: 1 }, say)).toBe("A piece costs 1 brush. You have 1.");
    expect(needsLabel(3, say)).toBe("Needs 3 brushes");
    expect(needsLabel(1, say)).toBe("Needs 1 brush");
    expect(gainedText({ ...brushes, gained: 2 }, say)).toBe("+2 brushes");
    expect(gainedText({ ...brushes, gained: 1 }, say)).toBe("+1 brush");
    expect(gainedText(brushes, say)).toBeNull();
  });
});

describe("the grid", () => {
  it("names nine parts of the canvas the way Picture.region counts them", () => {
    expect([1, 3, 6, 7, 15, 13, 19, 21, 24].map((n) => regionOf(n, 6, 4))).toEqual([0, 1, 2, 0, 4, 3, 6, 7, 8]);
    expect(regionOf(37, 12, 10)).toBe(0);
    expect(regionOf(120, 12, 10)).toBe(8);
    expect(regionOf(999, 6, 4)).toBe(8);
    expect(pieceLabel(37, 12, 10, say)).toBe("Piece 37, top left");
    expect(pieceLabel(66, 12, 10, say)).toBe("Piece 66, centre");
    expect(pieceLabel(120, 12, 10, say)).toBe("Piece 120, bottom right");
  });

  it("never makes a piece smaller than 44 px: a canvas of 120 is wider than a phone and scrolls", () => {
    expect(MIN_PIECE_PX).toBe(44);
    expect(canvasMinWidth(12, 10, 1200, 900)).toBe(587);
    expect(canvasMinWidth(12, 10, 1200, 900)).toBeGreaterThan(375);
    expect(canvasMinWidth(6, 4, 1200, 900)).toBe(264);
    // A tall picture: 10 columns of 12 rows; the height sets the width.
    expect(canvasMinWidth(10, 12, 900, 1200)).toBe(440);
    for (const [cols, rows, w, h] of [[12, 10, 1200, 900], [10, 12, 900, 1200], [10, 6, 1600, 900], [6, 4, 0, 0]]) {
      const width = canvasMinWidth(cols, rows, w || null, h || null);
      const height = width / (w && h ? w / h : cols / rows);
      expect(width / cols).toBeGreaterThanOrEqual(44);
      expect(height / rows).toBeGreaterThanOrEqual(43.9);
    }
  });

  it("moves an arrow key to the nearest covered piece that way, and leaves the key alone when there is none", () => {
    const c = { cols: 6, rows: 4, open: [2, 3, 14] };
    expect(nextPiece(1, "ArrowRight", c)).toBe(4);
    expect(nextPiece(4, "ArrowLeft", c)).toBe(1);
    expect(nextPiece(6, "ArrowRight", c)).toBeNull();
    expect(nextPiece(7, "ArrowLeft", c)).toBeNull();
    expect(nextPiece(8, "ArrowDown", c)).toBe(20);
    expect(nextPiece(20, "ArrowUp", c)).toBe(8);
    expect(nextPiece(1, "ArrowUp", c)).toBeNull();
    expect(nextPiece(1, "Enter", c)).toBeNull();
    expect(coveredPieces({ pieces: 6, open: [2, 5] })).toEqual([1, 3, 4, 6]);
  });
});

describe("the canvas on a phone", () => {
  const big = () => phoneAfter(null, { type: "pictureStart", ...canvasMsg({ pieces: 120, cols: 12, rows: 10, cost: 3, open: [1, 2] }) }) as PicturePhone;
  const rich = (p: PicturePhone): PicturePhone => ({ ...p, brushes: { balance: 7, cost: 3, earned: 7, painted: 0, gained: 0 } });
  const panel = (phone: PicturePhone) => renderToStaticMarkup(createElement(PaintPanel, { phone, serverNow: () => 5000, onPaint: () => {} }));

  it("is a scrolling grid with one tab stop, every covered piece a button with its number and place", () => {
    const html = panel(rich(big()));
    expect(html).toContain('role="region"');
    expect(html).toContain('role="grid"');
    expect(count(html, 'role="row"')).toBe(10);
    expect(count(html, 'role="gridcell"')).toBe(120);
    expect(count(html, "data-grid-piece=")).toBe(118);
    // Roving tabindex: the scrolling box and one piece take the Tab key, and the arrow keys do the rest.
    expect(count(html, 'tabindex="0"')).toBe(2);
    expect(count(html, 'tabindex="-1"')).toBe(117);
    expect(html).toContain("min-width:587px");
    expect(html).toContain('aria-label="Piece 37, top left"');
    expect(html).toContain('aria-label="Piece 1, painted"');
    expect(html).not.toContain("aria-disabled");
    expect(html).not.toContain(ALT);
  });

  it("offers the same pieces as a numbered list, so no square has to be found by eye or finger", () => {
    const html = panel(rich(big()));
    expect(html).toContain("Or choose a piece by its number");
    expect(count(html, "data-list-piece=")).toBe(118);
    expect(html).toContain("<span>Piece 120, bottom right</span>");
    expect(html).not.toContain('data-list-piece="1"');
    expect(html).toContain("A piece costs 3 brushes. You have 7. Tap a covered piece to paint it.");
  });

  it("keeps a piece that cannot be afforded focusable, dashed and said in words", () => {
    const html = panel(big());
    expect(count(html, 'aria-disabled="true"')).toBe(236);
    expect(html).toContain('aria-label="Piece 37, top left. Needs 3 brushes"');
    expect(html).toContain('<span class="pr-needs">Needs 3 brushes</span>');
    expect(html).toContain("Get more answers right to earn brushes, then paint.");
    expect(html).not.toContain(" disabled");
  });

  it("says the last thing the game server told this student, in a status line", () => {
    const refused = phoneAfter(rich(big()), { type: "painted", ok: false, piece: 9, reason: "taken", message: "x", balance: 7, cost: 3, earned: 7, painted: 0 }) as PicturePhone;
    expect(panel(refused)).toContain('<p class="pr-note is-warn" role="status">Someone just took that one. Your brushes are safe: pick another piece.</p>');
    const done = phoneAfter(rich(big()), { type: "painted", ok: true, piece: 9, balance: 4, cost: 3, earned: 7, painted: 1 }) as PicturePhone;
    expect(panel(done)).toContain('<p class="pr-note" role="status">You opened piece 9.</p>');
  });

  it("counts the finishing window down, and falls back to words when the picture was removed", () => {
    const closing = phoneAfter(rich(big()), { type: "pictureFinishing", endsAt: 95000 }) as PicturePhone;
    expect(panel(closing)).toContain("The questions have stopped. Spend your brushes: the canvas closes in 1:30.");
    const gone = phoneAfter(null, { type: "pictureStart", ...canvasMsg({ picture: { alt: ALT, removed: true } }) }) as PicturePhone;
    expect(panel(gone)).toContain("Picture removed: " + ALT);
    expect(panel(gone)).not.toContain("<img");
  });

  it("shows the brushes over a question and opens the canvas in a native dialog", () => {
    const earned = phoneAfter(big(), { type: "ownResult", brushes: { balance: 4, cost: 3, earned: 4, painted: 0, gained: 2 } }) as PicturePhone;
    const html = renderToStaticMarkup(createElement(PicturePhoneBar, { phone: earned, serverNow: () => 5000, onPaint: () => {} }));
    expect(html).toContain('<span class="pr-pill">Brushes: 4</span>');
    expect(html).toContain("+2 brushes");
    expect(html).toContain("Go and paint");
    expect(html).toMatch(/<dialog class="dialog pr-dialog" aria-labelledby="[^"]+"><\/dialog>/);
    const poor = renderToStaticMarkup(createElement(PicturePhoneBar, { phone: big(), serverNow: () => 5000, onPaint: () => {} }));
    expect(poor).toContain("See the picture");
    const src = readFileSync("src/components/live/PictureReveal.tsx", "utf8");
    // The browser's own modal: no role, no focus trap and no Esc handler of ours, and the way back has the focus first.
    expect(src).not.toMatch(/role="dialog"|aria-modal/);
    expect(src).toContain('<form method="dialog"><button className="btn btn-light" autoFocus>');
    expect(renderToStaticMarkup(createElement(PicturePhoneBar, { phone: { ...big(), canvas: null }, serverNow: () => 0, onPaint: () => {} }))).toBe("");
    const inline = renderToStaticMarkup(createElement(PicturePhoneBar, { phone: big(), serverNow: () => 0, onPaint: () => {}, inline: true }));
    expect(inline).toContain('role="grid"');
    expect(inline).not.toContain("<dialog");
  });
});

describe("the vote", () => {
  const vote = { pictures: [PIC, PIC, PIC].map((p) => parsePicture(p)!), endsAt: 16000, mine: null as number | null, chosen: null as number | null };

  it("lets a phone choose by a corner of each picture, once", () => {
    const html = renderToStaticMarkup(createElement(PictureVotePhone, { vote, note: null, serverNow: () => 6000, onVote: () => {} }));
    expect(count(html, 'aria-pressed="false"')).toBe(3);
    expect(html).toContain("Tap a picture to vote. The vote closes in 10 seconds.");
    expect(html).not.toContain(ALT);
    const voted = renderToStaticMarkup(createElement(PictureVotePhone, { vote: { ...vote, mine: 1 }, note: null, serverNow: () => 6000, onVote: () => {} }));
    expect(count(voted, 'aria-pressed="true"')).toBe(1);
    expect(count(voted, 'aria-disabled="true"')).toBe(3);
    expect(voted).toContain("You voted for picture 2. Everyone has one vote.");
    const chosen = renderToStaticMarkup(createElement(PictureVotePhone, { vote: { ...vote, mine: 1, chosen: 0 }, note: null, serverNow: () => 6000, onVote: () => {} }));
    expect(chosen).toContain("The class chose picture 1.");
  });

  it("shows the class screen a count for each picture, never who chose what, and a way to skip", () => {
    const v = parseHostVote({ pictures: [PIC, PIC], endsAt: 16000, votes: [1, 3], voted: 4, players: 6 })!;
    const html = renderToStaticMarkup(createElement(PictureVoteHost, { vote: v, chosen: null, serverNow: () => 6000, onSkip: () => {} }));
    expect(html).toContain("Vote for the picture");
    expect(html).toContain('<span class="pr-pill">1 vote</span>');
    expect(html).toContain('<span class="pr-pill">3 votes</span>');
    expect(html).toContain("4 of 6 students have voted");
    expect(html).toContain("Skip the vote");
    const done = renderToStaticMarkup(createElement(PictureVoteHost, { vote: v, chosen: 1, serverNow: () => 6000, onSkip: () => {} }));
    expect(done).toContain("The class chose picture 2.");
    expect(done).not.toContain("Skip the vote");
  });
});

describe("the class screen", () => {
  const host = (more: Record<string, unknown> = {}) => parseHostCanvas(canvasMsg({ brushesEarned: 40, brushesSpent: 6, canPaint: 3, questionsOver: false, ...more }))!;
  const own = { startsAt: 1000, endsAt: 301000, serverTime: 61000, questions: 12, right: 9, moving: 5, finished: 0, offline: 0, stuck: 0, finishing: 0,
    extraTime: false, closing: false, dots: [] };
  const screen = (canvas = host(), now = 61000) =>
    renderToStaticMarkup(createElement(PictureHost, { canvas, own, serverNow: () => now, onFinish: () => {}, onEnd: () => {} }));

  it("shows the covered picture, the clock and the class's totals: no name and no question", () => {
    const html = screen();
    expect(count(html, 'class="pr-piece')).toBe(24);
    expect(count(html, "pr-piece is-open")).toBe(3);
    expect(html).toContain('aria-label="The covered picture: 3 of 24 pieces painted"');
    expect(html).toContain("Pieces: 3 of 24");
    expect(html).toContain("4:00");
    expect(html).toContain("3 students can paint a piece now");
    expect(html).toContain("Finish the picture");
    expect(html).toContain("End now");
    // The picture's description would give it away while it is covered.
    expect(html).not.toContain(ALT);
    expect(html).toContain('<img class="pr-img" src="/media/kite.jpg?sig=1" alt=""');
  });

  it("counts down the 3-2-1 before the canvas opens", () => {
    expect(screen(host(), -1500)).toContain('aria-label="Starting in 3"');
  });

  it("counts the finishing window down, and offers only End now once the questions have stopped", () => {
    const html = screen(host({ finishing: true, finishEndsAt: 400000, questionsOver: true, canPaint: 1 }), 310000);
    expect(html).toContain("Canvas closes in");
    expect(html).toContain("1:30");
    expect(html).toContain("The questions have stopped. Students are spending the brushes they hold. 1 student can paint a piece now");
    expect(html).not.toContain(">Finish the picture</button>");
    expect(html).toContain("End now");
    expect(canPaintText(1, say)).toBe("1 student can paint a piece now");
    expect(piecesText(3, 24, say)).toBe("Pieces: 3 of 24");
  });

  it("falls back to Picture removed and its description when the picture is gone", () => {
    const html = renderToStaticMarkup(createElement(PaintedPicture, { picture: parsePicture({ alt: ALT, removed: true })!, cols: 6, rows: 4, open: [] }));
    expect(html).toContain("Picture removed");
    expect(html).toContain(ALT);
    expect(html).not.toContain("<img");
    // A signed link that stops loading mid-game is the same thing: the image's error hands over to the words.
    expect(readFileSync("src/components/live/PictureReveal.tsx", "utf8")).toContain("onError={onGone}");
  });
});

describe("the ending", () => {
  const revealMsg = (more: Record<string, unknown> = {}) => ({
    picture: PIC, title: "Kite day", source: "School archive", endQuestion: "Where is the wind coming from?", pieces: 24, cols: 6, rows: 4, cost: 2, painted: 4,
    complete: false, replay: [{ piece: 9, atMs: 0 }, { piece: 2, atMs: 5000 }, { piece: 24, atMs: 10000 }, { piece: 1, atMs: 20000 }], replayMs: 20000, ...more,
  });

  it("reads the reveal, drops a piece that is not on the canvas, and ends on the default question when none was typed", () => {
    const r = parseReveal(revealMsg({ replay: [{ piece: 9, atMs: 0 }, { piece: 9, atMs: 10 }, { piece: 77, atMs: 20 }, { piece: 2, atMs: 30 }], endQuestion: "" }))!;
    expect(r.replay.map((s) => s.piece)).toEqual([9, 2]);
    expect(r.endQuestion).toBe("What do you notice?");
    expect(parseReveal(null)).toBeNull();
    expect(parseReveal(revealMsg({ rows: 5 }))).toBeNull();
  });

  it("replays the pieces in the order they were painted, by time alone", () => {
    const r = parseReveal(revealMsg())!;
    expect(replayLifted(r, -1)).toEqual([]);
    expect(replayLifted(r, 0)).toEqual([9]);
    expect(replayLifted(r, 9999)).toEqual([9, 2]);
    expect(replayLifted(r, 10000)).toEqual([9, 2, 24]);
    expect(replayLifted(r, 20000)).toEqual([9, 2, 24, 1]);
  });

  it("is the finished picture, what it is and the question before anything moves, with the replay one press away", () => {
    const html = renderToStaticMarkup(createElement(PictureRevealEnd, { reveal: parseReveal(revealMsg())! }));
    expect(count(html, "pr-piece is-open")).toBe(4);
    expect(html).toContain('aria-label="' + ALT + '"');
    expect(html).toContain("Kite day");
    expect(html).toContain("School archive");
    expect(html).toContain('<p class="pr-end-q">Where is the wind coming from?</p>');
    expect(html).toContain("The class painted 4 of 24 pieces.");
    expect(html).toContain("Play the replay");
    expect(html).toContain("Show the whole picture");
    expect(html).not.toContain("Skip the replay");
    const src = readFileSync("src/components/live/PictureReveal.tsx", "utf8");
    // The replay starts by itself only when nobody asked for stillness, and it can always be skipped.
    expect(src).toContain('window.matchMedia("(prefers-reduced-motion: reduce)").matches');
    expect(src).toContain("Skip the replay");
  });

  it("says so when the class painted all of it", () => {
    const all = Array.from({ length: 24 }, (_, i) => ({ piece: i + 1, atMs: i * 800 }));
    const html = renderToStaticMarkup(createElement(PictureRevealEnd, { reveal: parseReveal(revealMsg({ replay: all, painted: 24, complete: true }))! }));
    expect(html).toContain("The class painted the whole picture: all 24 pieces.");
    expect(html).not.toContain("Show the whole picture");
    expect(outcomeText({ painted: 24, pieces: 24, complete: true }, say)).toBe("The class painted the whole picture: all 24 pieces.");
  });
});

describe("a student's own award", () => {
  const award = (key: string, more: Partial<Award> = {}): Award => parseAward({ key, pieces: 3, firstRight: 4, returnRight: 2, reached: 6, brushes: 10, ...more })!;

  it("has words for every key the game server sends", () => {
    expect(AWARD_KEYS).toEqual(["FIRST_PIECE", "LAST_PIECE", "MOST_PIECES", "SECOND_TIME", "MOST_REACHED", "BEST_FIRST_TIME", "MOST_PARTS", "KEPT_GOING", "PAINTED", "TOOK_PART"]);
    expect(awardText(award("FIRST_PIECE"), say)).toBe("First brush: you painted the very first piece.");
    expect(awardText(award("LAST_PIECE"), say)).toBe("Finishing touch: you painted the last piece.");
    expect(awardText(award("MOST_PIECES"), say)).toBe("Busy brush: you painted 3 pieces.");
    expect(awardText(award("MOST_PIECES", { pieces: 1 }), say)).toBe("Busy brush: you painted 1 piece.");
    expect(awardText(award("SECOND_TIME"), say)).toBe("Got it the second time: 2 questions came back and you got them right.");
    expect(awardText(award("SECOND_TIME", { returnRight: 1 }), say)).toBe("Got it the second time: 1 question came back and you got it right.");
    expect(awardText(award("MOST_REACHED"), say)).toBe("Explorer: you reached 6 questions.");
    expect(awardText(award("MOST_REACHED", { reached: 1 }), say)).toBe("Explorer: you reached 1 question.");
    expect(awardText(award("BEST_FIRST_TIME"), say)).toBe("Sharp eye: 4 of your 6 answers were right the first time.");
    expect(awardText(award("MOST_PARTS"), say)).toBe("All around the canvas: you painted in many parts of the picture.");
    expect(awardText(award("KEPT_GOING"), say)).toBe("Kept going: you painted after the questions stopped.");
    expect(awardText(award("PAINTED"), say)).toBe("You painted 3 pieces.");
    expect(awardText(award("PAINTED", { pieces: 1 }), say)).toBe("You painted 1 piece.");
    expect(awardText(award("TOOK_PART", { pieces: 0 }), say)).toBe("You were part of this picture.");
    for (const key of AWARD_KEYS) expect(awardLabel(key, say).length).toBeGreaterThan(3);
  });

  it("never tells a student they painted 0 pieces", () => {
    for (const key of [...AWARD_KEYS, "SOMETHING_NEW"]) {
      const a = award(key, { pieces: 0, firstRight: 0, returnRight: 0, reached: 0, brushes: 0 });
      const said = [awardText(a, say), ...awardFigures(a, say)].join(" ");
      expect(said).not.toMatch(/\b0 (pieces?|questions?|right)/);
      expect(said).not.toMatch(/painted 0/);
    }
    expect(awardText(award("PAINTED", { pieces: 0 }), say)).toBe("You were part of this picture.");
    expect(awardText(award("MOST_PIECES", { pieces: 0 }), say)).toBe("You were part of this picture.");
    expect(parseAward({ key: "SOMETHING_NEW", pieces: 0 })?.key).toBe("TOOK_PART");
    expect(parseAward({ key: "SOMETHING_NEW", pieces: 2 })?.key).toBe("PAINTED");
    expect(parseAward(undefined)).toBeNull();
  });

  it("adds the student's own figures without repeating the award", () => {
    expect(awardFigures(award("FIRST_PIECE"), say)).toEqual(["You painted 3 pieces.", "You got 4 right the first time."]);
    expect(awardFigures(award("PAINTED", { firstRight: 1 }), say)).toEqual(["You got 1 right the first time."]);
    expect(awardFigures(award("TOOK_PART", { pieces: 0, firstRight: 0 }), say)).toEqual([]);
  });

  it("ends the phone on the award and the picture, with no place and no points", () => {
    const reveal = parseReveal({ picture: PIC, pieces: 24, cols: 6, rows: 4, painted: 1, complete: false, replay: [{ piece: 9, atMs: 0 }], replayMs: 20000 });
    const html = renderToStaticMarkup(createElement(PictureAward, { award: award("TOOK_PART", { pieces: 0, firstRight: 0 }), reveal }));
    expect(html).toContain('<p class="pr-award-line" role="status">You were part of this picture.</p>');
    expect(html).toContain("The class painted 1 of 24 pieces.");
    expect(html).not.toMatch(/place|points|rank/i);
  });
});

describe("the report", () => {
  const round = (more: Record<string, unknown> = {}) => ({
    payoff: "PICTURE",
    picture: {
      picture: { mediaId: "m1", alt: ALT, width: 1200, height: 900, url: PIC.url }, title: "Kite day", source: null, endQuestion: "What do you notice?", pieces: 24,
      cols: 6, rows: 4, brushesPerPiece: 2, painted: 3, complete: false, brushesEarned: 14, brushesSpent: 6,
      placed: [{ piece: 9, playerId: "p1", atMs: 0 }, { piece: 2, playerId: "p2", atMs: 4000 }, { piece: 10, playerId: "p1", atMs: 9000 }],
      awards: [{ playerId: "p1", key: "FIRST_PIECE" }, { playerId: "p2", key: "LAST_PIECE" }, { playerId: "p3", key: "TOOK_PART" }],
      finishedAfterClock: true, replayMs: 20000, vote: { pictures: [], votes: [1, 2], chosen: 1 }, ...more,
    },
    students: [{ id: "p1", name: "Asha", brushes: 8, pieces: 2, award: "FIRST_PIECE" }, { id: "p2", name: "Ben", brushes: 4, pieces: 1, award: "LAST_PIECE" },
      { id: "p3", name: "Chen", brushes: 2, pieces: 0 }],
  });

  it("reads who placed what, each award and the vote", () => {
    const r = parseRevealReport(round())!;
    expect(r.students.map((s) => s.placed)).toEqual([[9, 10], [2], []]);
    expect(r.students.map((s) => s.award)).toEqual(["FIRST_PIECE", "LAST_PIECE", "TOOK_PART"]);
    expect(r.vote).toEqual({ votes: [1, 2], chosen: 1 });
    expect(voteLine(r.vote!, say)).toMatch(/^The class voted between 2 pictures and chose picture 2\. Votes: 1, 2\.$/);
    expect(parseRevealReport({ students: [] })).toBeNull();
    expect(parseRevealReport(null)).toBeNull();
  });

  it("shows the painted picture, who placed what, the awards and the vote", () => {
    const html = renderToStaticMarkup(createElement(PictureReport, { report: parseRevealReport(round())! }));
    expect(count(html, "pr-piece is-open")).toBe(3);
    expect(html).toContain('<th scope="row">Asha</th><td class="num">8</td><td class="num">2</td><td class="pr-numbers">9, 10</td><td>First piece</td>');
    expect(html).toContain('<td class="pr-numbers">–</td><td>Took part</td>');
    expect(html).toContain("The class painted 3 of 24 pieces.");
    expect(html).toContain("Some pieces were painted after the questions stopped.");
    expect(html).toContain("The class voted between 2 pictures and chose picture 2.");
    expect(html).toContain("The class ended on: What do you notice?");
  });

  it("says Picture removed, with its description, when the picture has been removed since", () => {
    const gone = round({ picture: { mediaId: "m1", alt: ALT, width: 1200, height: 900, removed: true } });
    const html = renderToStaticMarkup(createElement(PictureReport, { report: parseRevealReport(gone)! }));
    expect(html).toContain("Picture removed");
    expect(html).toContain(ALT);
    expect(html).not.toContain("<img");
    expect(html).toContain("Asha");
  });
});

describe("how to play, and where it is wired", () => {
  it("has its own note and demo, since a payoff is not a mode", () => {
    expect(howToPlayGame("OWN_PACE", false, "PICTURE")).toBe(PICTURE_REVEAL_HOW);
    expect(howToPlayGame("OWN_PACE", false, null)).not.toBe(PICTURE_REVEAL_HOW);
    expect(howToPlayGame("CLASSIC", false, "PICTURE")).not.toBe(PICTURE_REVEAL_HOW);
    expect(PICTURE_REVEAL_HOW.teacher.length).toBeLessThanOrEqual(4);
    expect(PICTURE_REVEAL_HOW.students).toMatch(/2 brushes the first time and 1 when the question comes back/);
    expect(PICTURE_REVEAL_HELP.points.length).toBeGreaterThanOrEqual(4);
    const scenes = pictureRevealScenes();
    expect(scenes.map((s) => s.kind)).toEqual(["join", "question", "result", "end"]);
    expect(demoScenesOfGame("OWN_PACE", false, "PICTURE")).toEqual(scenes);
    expect(scenes.every((s) => /picture|canvas|piece|brush/i.test(s.teacher + s.student))).toBe(true);
  });

  it("is on Every way to play with a self-test, in the lobby, on the class screen, on the phone and in the report", () => {
    const ways = readFileSync("src/app/teacher/how-to-play/page.tsx", "utf8");
    expect(ways).toContain("PICTURE_REVEAL_HELP.points");
    expect(ways).toContain("pictureRevealScenes()");
    expect(ways).toContain('"/teacher/host/" + game.pin + "/test"');
    const host = readFileSync("src/components/live/HostScreen.tsx", "utf8");
    for (const part of ['case "pictureVote":', 'case "canvas":', 'send("finishPicture")', 'send("skipVote")', "<PictureRevealEnd", "demoScenesOfGame(mode, confidence, pictureOn"]) {
      expect(host).toContain(part);
    }
    const phone = readFileSync("src/components/PlayerGame.tsx", "utf8");
    for (const part of ["phoneAfter(p, m", 'type: "paint", piece', 'type: "pictureVote", picture: n', "<PictureAward"]) expect(phone).toContain(part);
    expect(readFileSync("src/components/HostGame.tsx", "utf8")).toContain("...revealRequest(reveal, ownPace)");
    expect(readFileSync("src/app/teacher/games/[gameId]/page.tsx", "utf8")).toContain("<PictureReport report={pictureReport} />");
  });
});

describe("the look", () => {
  it("is built from theme variables only, keeps pieces at 44 px, and moves only for people who have not asked for stillness", () => {
    const css = readFileSync("src/theme/picture-reveal.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toMatch(/\b(rgb|hsl)a?\(/);
    expect(css).toContain("@media (prefers-reduced-motion: no-preference)");
    // Every transition and animation sits inside that block: without it a piece is simply gone.
    const still = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/g, "");
    expect(still).not.toMatch(/transition|animation/);
    expect(css).toMatch(/\.pr-item \{[^}]*min-height: 44px/);
    expect(css).toMatch(/\.pr-pill \{[^}]*font-weight: 800[^}]*color: black/);
    expect(css).toMatch(/\.pr-chip \{[^}]*font-weight: 800; color: black/);
    expect(css).not.toContain("touch-action: none");
    expect(css).toContain("direction: ltr");
  });
});
