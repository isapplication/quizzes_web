"use client";

import { type PointerEvent, type ReactNode, useRef } from "react";
import { OwnerBrandMark } from "@/components/OwnerBrand";
import { Figure } from "@/components/ui/Toys";
import { characterName } from "@/lib/characters";
import type { JoinLook, ShownBrand } from "@/lib/me";
import { PIN_DIGITS } from "@/lib/pin";
import { useSay } from "@/lib/say";
import { useSiteTheme } from "@/theme/ThemeProvider";
import { LookScene } from "@/components/theme/LookScene";
import { GameSeasonAccent } from "./GameSeasonAccent";
import "@/theme/join-page.css";

/**
 * The page where players join a live game, in the look the platform team chose (Settings): a panel (the school's
 * mark, what is being joined and the characters) beside the form, or above it. {@code thumb} is the small still picture of
 * a look in those settings: no landmarks or page heading, so it never repeats the page's own.
 */
export function JoinStage({ look, brand, title, note, pill, show, actions, thumb = false, children }: {
  look: JoinLook | null | undefined;
  brand?: ShownBrand | null;
  title: string;
  note?: string;
  pill?: string;
  /** What stands in the panel: the podium, or the chosen character. */
  show?: ReactNode;
  actions?: ReactNode;
  thumb?: boolean;
  children: ReactNode;
}) {
  const theme = useSiteTheme();
  const stage = useRef<HTMLDivElement>(null);
  const Main = thumb ? "div" : "main";
  const Title = thumb ? "p" : "h1";

  // The form and the characters lean a little towards a mouse. The style sheet ignores this for reduced motion.
  function lean(x: number, y: number) {
    stage.current?.style.setProperty("--j-x", x.toFixed(2));
    stage.current?.style.setProperty("--j-y", y.toFixed(2));
  }
  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return;
    const box = e.currentTarget.getBoundingClientRect();
    lean(((e.clientX - box.x) / box.width) * 2 - 1, ((e.clientY - box.y) / box.height) * 2 - 1);
  }

  return (
    <div ref={stage} className={"j" + (thumb ? " j-thumb" : "")} data-look={look === "CENTRE_STAGE" ? "centre" : "side"}
         onPointerMove={thumb ? undefined : onPointerMove} onPointerLeave={thumb ? undefined : () => lean(0, 0)}>
      <div className="j-in">
        <div className="j-panel">
          {!thumb && <GameSeasonAccent decoration={theme.decoration} />}
          <LookScene at={thumb ? "thumb" : "join"} />
          <div className="j-top">
            <OwnerBrandMark brand={brand} size={30} />
            <span className="j-actions">{actions}</span>
          </div>
          <div className="j-title">
            <Title className="j-h1">{title}</Title>
            {note && <p>{note}</p>}
            {pill && <span className="j-pill">{pill}</span>}
          </div>
          {show}
        </div>
        <Main className="j-main">{children}</Main>
      </div>
    </div>
  );
}

/** The player so far: their character on its block, and their name. The picker says the same to a screen reader. */
export function ChosenCharacter({ character, name }: { character: number | null; name: string }) {
  const say = useSay();
  const animal = characterName(character);
  return (
    <div className="j-me" aria-hidden="true">
      <Figure character={animal ? character : null} className="j-solo" />
      <div>
        <b>{name}</b>
        <span>{animal ? say("You're the {name}.", { name: say.known(animal) }) : say("No character picked.")}</span>
      </div>
    </div>
  );
}

function Keys({ digits }: { digits: string }) {
  return (
    <span className="j-keys" aria-hidden="true">
      {Array.from({ length: PIN_DIGITS }, (_, i) => (
        <span key={i} className={"j-key" + (i < digits.length ? " is-full" : i === digits.length ? " is-next" : "")}>{digits[i]}</span>
      ))}
    </span>
  );
}

/** The keys with a made-up PIN, for the small pictures in the platform's settings. */
export function PinBoxesPicture() {
  return <Keys digits="482915" />;
}

/**
 * The PIN as six keys. It is one ordinary text box, so pasting, screen readers and the number keyboard work as usual; the
 * keys are drawn under it.
 */
export function PinBoxes({ value, onChange, label, invalid = false, describedBy, autoFocus = true }: {
  value: string; onChange: (digits: string) => void; label: string; invalid?: boolean; describedBy?: string; autoFocus?: boolean;
}) {
  const digits = value.replace(/\D/g, "").slice(0, PIN_DIGITS);
  return (
    <div className="j-field">
      <label htmlFor="pin">{label}</label>
      <div className="j-pin">
        <Keys digits={digits} />
        <input id="pin" name="pin" type="text" inputMode="numeric" autoComplete="off" enterKeyHint="go" autoFocus={autoFocus} value={digits}
               aria-invalid={invalid || undefined} aria-describedby={describedBy}
               onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, PIN_DIGITS))}
               // The caret cannot be seen, so typing always carries on from the end.
               onSelect={(e) => {
                 const box = e.currentTarget;
                 if (box.selectionStart === box.selectionEnd && box.selectionEnd !== box.value.length) {
                   box.setSelectionRange(box.value.length, box.value.length);
                 }
               }} />
      </div>
    </div>
  );
}
