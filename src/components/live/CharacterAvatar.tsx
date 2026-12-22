import { createElement, useId } from "react";
import { itemPieces } from "@/lib/avatarItems";
import { CHARACTERS, isCharacter, slotColor } from "@/lib/characters";
import { prizeLayers } from "@/lib/prizeItems";

/**
 * A player's built-in character (lib/characters.ts), drawn as inline SVG in the school's theme colours. Decoration only:
 * the player's name is always written beside it, so it is hidden from screen readers. Draws nothing for no character.
 */
export function CharacterAvatar({ character, size = 40, className, item }: {
  character: number | null | undefined;
  /** The item worn with the character, by key: an earned one (gap 37) or one from a prize pack ("CODE:colour"). */
  item?: string | null;
  size?: number;
  className?: string;
}) {
  const uid = useId();
  if (!isCharacter(character)) return null;
  // A pack item has a pattern of its own and may go behind the character. Its SVG is built from constants only (prizeItems.ts).
  const prize = prizeLayers(item, uid, CHARACTERS[character].name);
  return (
    <svg className={"gl-char" + (className ? " " + className : "")} viewBox="0 0 64 64" width={size} height={size}
         aria-hidden="true" focusable="false">
      {prize && <g dangerouslySetInnerHTML={{ __html: prize.defs + prize.behind }} />}
      {[...CHARACTERS[character].pieces, ...itemPieces(item)].map((piece, i) => createElement(piece.tag, {
        key: i,
        ...piece.attrs,
        fill: piece.fill ? slotColor(piece.fill) : "none",
        stroke: piece.stroke ? slotColor(piece.stroke) : undefined,
        strokeWidth: piece.stroke ? (piece.width ?? 2) : undefined,
        strokeLinejoin: "round",
      }))}
      {prize?.front && <g dangerouslySetInnerHTML={{ __html: prize.front }} />}
    </svg>
  );
}
