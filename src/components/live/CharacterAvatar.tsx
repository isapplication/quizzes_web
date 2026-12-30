import { createElement, useId } from "react";
import { itemPieces } from "@/lib/avatarItems";
import { extraArt } from "@/lib/classExtraArt";
import { CHARACTERS, isCharacter, type Piece, slotColor } from "@/lib/characters";
import { prizeLayers } from "@/lib/prizeItems";

const drawPiece = (piece: Piece, i: number) => createElement(piece.tag, {
  key: i,
  ...piece.attrs,
  fill: piece.fill ? slotColor(piece.fill) : "none",
  stroke: piece.stroke ? slotColor(piece.stroke) : undefined,
  strokeWidth: piece.stroke ? (piece.width ?? 2) : undefined,
  strokeLinejoin: "round",
});

/**
 * A player's built-in character (lib/characters.ts), drawn as inline SVG in the school's theme colours. Decoration only:
 * the player's name is always written beside it, so it is hidden from screen readers. Draws nothing for no character.
 */
export function CharacterAvatar({ character, size = 40, className, item }: {
  character: number | null | undefined;
  /** The item worn with the character, by key: an earned one (gap 37), a class's extra or one from a prize pack ("CODE:colour"). */
  item?: string | null;
  size?: number;
  className?: string;
}) {
  const uid = useId();
  if (!isCharacter(character)) return null;
  // A pack item has a pattern of its own and may go behind the character. Its SVG is built from constants only (prizeItems.ts).
  const prize = prizeLayers(item, uid, CHARACTERS[character].name);
  const extra = extraArt(item, CHARACTERS[character].name);
  return (
    <svg className={"gl-char" + (className ? " " + className : "")} viewBox="0 0 64 64" width={size} height={size}
         aria-hidden="true" focusable="false">
      {prize && <g dangerouslySetInnerHTML={{ __html: prize.defs + prize.behind }} />}
      {[...extra.behind, ...CHARACTERS[character].pieces, ...itemPieces(item)].map(drawPiece)}
      {extra.front.length > 0 && <g transform={extra.mirrored ? "translate(64 0) scale(-1 1)" : undefined}>{extra.front.map(drawPiece)}</g>}
      {prize?.front && <g dangerouslySetInnerHTML={{ __html: prize.front }} />}
    </svg>
  );
}
