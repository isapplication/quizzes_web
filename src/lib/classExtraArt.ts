/**
 * The eleven extras a class earns in IStopia, one for each building, drawn over a character like the earned items: the same 64
 * by 64 box and only the theme's colour slots. A character is mostly a face, so extras stay off the eyes and
 * touch no more than the corner of a wide mouth: they sit on top, in a corner or along the lower edge. {@code behind}: what goes behind the character.
 * The keys must match the API's list (`AvatarItems.CLASS_EXTRAS`); they are stored with every student, so never change one.
 */
import type { Piece, Slot } from "./characters";

type Side = "left" | "right";
/** {@code side}: the corner it is drawn in, for one that is only on one side. */
interface ExtraArt { side?: Side; behind?: Piece[]; front: Piece[] }

const shape = (d: string, fill: Slot, width = 2): Piece => ({ tag: "path", attrs: { d }, fill, stroke: "ink", width });
/** Colour alone, for a pattern inside a shape. */
const patch = (d: string, fill: Slot): Piece => ({ tag: "path", attrs: { d }, fill });
const stroke = (d: string, colour: Slot = "ink", width = 2): Piece => ({ tag: "path", attrs: { d, strokeLinecap: "round" }, stroke: colour, width });
/** A coloured cord with an outline, so that it shows on any background. */
const cord = (d: string, colour: Slot, width = 2.4): Piece[] => [stroke(d, "ink", width + 2.4), stroke(d, colour, width)];
const disc = (cx: number, cy: number, r: number, fill: Slot, width = 2): Piece => ({ tag: "circle", attrs: { cx, cy, r }, fill, stroke: "ink", width });
/** A small five-pointed star. */
function star(cx: number, cy: number, r: number): Piece {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = (i * 36 - 90) * Math.PI / 180;
    const reach = i % 2 ? r * 0.45 : r;
    return (cx + reach * Math.cos(angle)).toFixed(1) + " " + (cy + reach * Math.sin(angle)).toFixed(1);
  });
  return patch("M" + points.join(" L") + " Z", "paper");
}

export const EXTRA_ART: Record<string, ExtraArt> = {
  // Observatory: a night sky with its stars joined up, one end blown out to the side.
  STAR_SCARF: { front: [
    shape("M45 52 Q53 50 56 41 L63.2 44 Q61 58 49 61 Z", "a1"),
    shape("M8 48 Q32 60 56 48 L58 56 Q32 69 6 56 Z", "a1"),
    stroke("M14 55.5 L24 59 L34 59.5 L45 57", "paper", 1.2),
    star(14, 55.5, 3), star(24, 59, 2.6), star(34, 59.5, 3), star(45.5, 57, 2.6), star(57.5, 48.5, 2.8),
  ] },
  // Clock tower: a round watch on a looped chain.
  POCKET_WATCH: { side: "left", front: [
    ...cord("M20 58.6 Q37 64.4 51 54", "a3", 1.6), disc(51.6, 53, 2.8, "a3", 1.8),
    { tag: "circle", attrs: { cx: 13.6, cy: 39.4, r: 3 }, stroke: "ink", width: 2 },
    disc(13.6, 51.6, 10.8, "a3"), disc(13.6, 51.6, 7.4, "paper", 1.6),
    stroke("M13.6 51.6 L13.6 46.8 M13.6 51.6 L17.4 53.4", "ink", 1.9),
  ] },
  // Town library: a white feather pen tucked in at the side, its nib dipped in colour.
  QUILL: { side: "right", front: [
    shape("M61.4 1 Q49.6 3.4 46.8 13.6 L50.4 14.4 L46.6 18.4 Q46.8 22.6 49.2 26.2 L52.6 24.4 L53.6 28.4 Q61.4 22.4 62.8 14.4 L59.6 13.6 L63.2 9.6 Q63.4 4.6 61.4 1 Z", "paper"),
    patch("M53 5.6 Q56.8 3 60.7 2.2 Q62.2 5.4 62 8.8 Q58 5.6 53 5.6 Z", "a1"),
    stroke("M59.4 5.4 Q57 19 51.4 32", "ink", 1.8),
    shape("M49.2 37.6 L49.8 30.4 L54 32 Z", "a1", 1.4),
  ] },
  // Signal lab: one mast on a dome, sending waves to both sides.
  LITTLE_ANTENNA: { front: [
    ...cord("M25.4 10 Q22.8 6.4 25.4 2.8 M38.6 10 Q41.2 6.4 38.6 2.8", "a4", 1.6),
    ...cord("M20 12 Q15.6 6.6 20 2 M44 12 Q48.4 6.6 44 2", "a4", 1.6),
    stroke("M32 17 L32 8", "ink", 2.6), disc(32, 6, 3.8, "a3"),
    shape("M23.4 22.4 Q24.4 14 32 14 Q39.6 14 40.6 22.4 Q32 19 23.4 22.4 Z", "a1"),
  ] },
  // Theatre: heavy curtains down both sides, tied with a gold cord.
  CURTAIN_CAPE: {
    behind: [shape("M20 12 Q32 6 44 12 Q62 28 63 62 Q55 58 48 62.6 Q40 58 32 62.6 Q24 58 16 62.6 Q9 58 1 62 Q2 28 20 12 Z", "a4"),
      stroke("M12 28 Q7 42 8 58 M52 28 Q57 42 56 58", "ink", 1.6)],
    front: [
      shape("M10 41 Q2 47 1 62 Q5 59.4 8.5 62.4 Q12 59.4 16 62.4 Q18 54 14.5 47.5 Z", "a4"),
      shape("M54 41 Q62 47 63 62 Q59 59.4 55.5 62.4 Q52 59.4 48 62.4 Q46 54 49.5 47.5 Z", "a4"),
      stroke("M10 48 Q7.4 53 8.4 58.6 M54 48 Q56.6 53 55.6 58.6", "ink", 1.4),
      ...cord("M12.6 46.6 Q32 66 51.4 46.6", "a3"),
      disc(12, 45.6, 3.2, "a3"), disc(52, 45.6, 3.2, "a3"),
    ],
  },
  // Market: striped like a stall's awning, with a pocket.
  SHOP_APRON: { front: [
    shape("M10 45 Q32 60 54 45 L59 63 L5 63 Z", "paper"),
    patch("M11 46.6 Q15 49.2 18.4 50.6 L16.4 62 L6.4 62 Z", "a4"),
    patch("M26 52.6 Q32 53.6 38 52.6 L38.8 62 L25.2 62 Z", "a4"),
    patch("M53 46.6 Q49 49.2 45.6 50.6 L47.6 62 L57.6 62 Z", "a4"),
    stroke("M10 45 Q32 60 54 45 L59 63 L5 63 Z"),
    shape("M23.6 56 L40.4 56 L40.4 59.6 Q40.4 62.8 37.2 62.8 L26.8 62.8 Q23.6 62.8 23.6 59.6 Z", "a3", 1.8),
    ...cord("M10 45 Q32 60 54 45", "a1", 2),
  ] },
  // Lighthouse: a lamp with a flame behind glass, held by its ring.
  LANTERN: { side: "right", front: [
    { tag: "path", attrs: { d: "M46.6 38 Q46.6 28 53 28 Q59.4 28 59.4 38" }, stroke: "ink", width: 2.4 },
    shape("M45.6 43.4 L60.4 43.4 L61.6 57.4 L44.4 57.4 Z", "a3"),
    patch("M53 45.8 Q58 51.4 53 56 Q48 51.4 53 45.8 Z", "a4"), patch("M53 50.4 Q55.4 53.4 53 55.6 Q50.6 53.4 53 50.4 Z", "paper"),
    shape("M43.6 43.6 Q46 36 53 36 Q60 36 62.4 43.6 Z", "a1"), shape("M43 57.4 L63 57.4 L63 62.6 L43 62.6 Z", "a1"),
  ] },
  // Sports ground: a referee's whistle on its cord.
  WHISTLE: { side: "right", front: [
    ...cord("M61.6 52 Q64 40 55 32", "a1", 1.8),
    shape("M38.6 45.6 L54 45.6 A8.4 8.4 0 1 1 45.8 53.8 L45.8 52.4 L38.6 52.4 Z", "a4"),
    shape("M45.6 45.6 L50.4 45.6 L49 49 L45.6 49 Z", "paper", 1.6), disc(54.4, 54.4, 3.2, "paper", 1.8),
  ] },
  // Welcome houses: a woven band over one shoulder, with a zigzag and a fringe.
  WOVEN_SASH: { side: "left", front: [
    stroke("M30 59 L30.6 63 M34.4 57 L36.4 61.4 M38.2 54.6 L41.4 58.4", "ink", 2),
    shape("M1.4 36 L9.4 30.6 Q16 47 39.4 53.4 L29.4 61 Q7 54 1.4 36 Z", "a5"),
    stroke("M5.4 33.8 L6.6 40.4 L11.8 39.6 L12.4 46.4 L18.4 45.6 L19.8 52.2 L26 50.8 L28.4 56.6 L34.6 54.4", "a3", 2.6),
    stroke("M36.8 53.2 L27.6 59.8", "paper", 1.8),
  ] },
  // Workshop: a belt with a buckle, a hammer on one side and a spanner on the other.
  TOOL_BELT: { front: [
    shape("M8.6 48 L13 48 L13 58 L8.6 58 Z", "a3"), shape("M3.6 43 L13.4 43 Q18 43.2 19.6 46.6 L14.8 48.8 L3.6 48.8 Z", "paper"),
    shape("M51 58 L51 52 Q46.6 48.4 48.4 43.4 L51.8 46.8 L55.4 46.8 L58.8 43.4 Q60.6 48.4 56.2 52 L56.2 58 Z", "paper"),
    shape("M4 54 Q32 60 60 54 L61 60.6 Q32 66 3 60.6 Z", "a2"),
    shape("M5.4 52.6 L17.4 54.4 L16.6 62.8 L6 61.8 Z", "a4", 1.8), shape("M58.6 52.6 L46.6 54.4 L47.4 62.8 L58 61.8 Z", "a4", 1.8),
    shape("M27 55 L37 55 L37 63 L27 63 Z", "a3", 1.8), stroke("M32 57.4 L32 60.6", "ink", 1.8),
  ] },
  // Town hall: the big key of the town.
  TOWN_KEY: { side: "left", front: [
    ...cord("M10.6 44 L10.6 60", "a3", 4), ...cord("M12 53 L18 53 M12 59.4 L19.4 59.4", "a3", 3),
    stroke("M10.6 44 L10.6 60", "a3", 4),
    disc(5.6, 38.6, 4.4, "a3"), disc(15.6, 38.6, 4.4, "a3"), disc(10.6, 31.6, 4.4, "a3"),
    disc(10.6, 37.4, 5.4, "a3"), disc(10.6, 37.4, 2.2, "paper", 1.6),
  ] },
};

/** The characters drawn from the side, and where their face is: an extra of that side goes to the other one. */
const FACE_SIDE: Record<string, Side> = { Whale: "left", Turtle: "right", Hedgehog: "right" };

/** What to draw behind and over a character for an extra's key; nothing for none or another key. {@code mirrored}: drawn turned over. */
export function extraArt(key: string | null | undefined, characterName: string): { behind: Piece[]; front: Piece[]; mirrored: boolean } {
  if (!key || !Object.hasOwn(EXTRA_ART, key)) return { behind: [], front: [], mirrored: false };
  const { side, behind = [], front } = EXTRA_ART[key];
  return { behind, front, mirrored: side !== undefined && side === FACE_SIDE[characterName] };
}
