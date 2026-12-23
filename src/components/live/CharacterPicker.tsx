"use client";

import { CHARACTERS, characterName } from "@/lib/characters";
import { CharacterAvatar } from "./CharacterAvatar";
import { useSay } from "@/lib/say";

/**
 * "Pick a character" on the join page: the animals as one radio group, so the keyboard (Tab to the group, then the
 * arrow keys) and a screen reader (each read by name, with its place in the group) work without extra code. Optional:
 * a player may pick none. The choice is shown with a ring and a tick as well as a colour, and said in words below.
 *
 * `banned`: characters the teacher took out of this game. They are left out rather than shown greyed — a disabled
 * radio is skipped by the arrow keys anyway, so it would be a gap nobody can reach, and on a phone the room is better
 * spent on the characters a player can have. A line below the legend says some were taken out, so a missing
 * favourite is explained rather than a mystery.
 */
export function CharacterPicker({ value, onChange, banned = [] }: {
  value: number | null;
  onChange: (character: number | null) => void;
  banned?: number[];
}) {
  const say = useSay();
  const name = characterName(value);
  const offered = CHARACTERS.map((c, i) => ({ c, i })).filter(({ i }) => !banned.includes(i));
  return (
    <fieldset className="gl-chars">
      <legend>{say("Pick a character")}{" "}<span className="hint">{say("(optional)")}</span></legend>
      {banned.length > 0 && (
        <p className="hint">
          {banned.length === 1 ? say("Your teacher has taken one character out of this game.") : say("Your teacher has taken {n} characters out of this game.", { n: banned.length })}
        </p>
      )}
      <div className="gl-char-grid">
        {offered.map(({ c, i }) => (
          <label key={c.name} className="gl-char-opt">
            <input type="radio" name="character" value={i} checked={value === i} onChange={() => onChange(i)} />
            <span className="gl-char-face"><CharacterAvatar character={i} size={44} /></span>
            <span className="sr-only">{say.known(c.name)}</span>
          </label>
        ))}
      </div>
      <div className="gl-char-status" role="status">
        {name ? (
          <>
            <span>{say.parts("You're the {name}.", { name: <b>{say.known(name)}</b> })}</span>
            <button type="button" className="gl-quiet" onClick={() => onChange(null)}>{say("No character")}</button>
          </>
        ) : (
          <span>{say("No character picked.")}</span>
        )}
      </div>
    </fieldset>
  );
}
