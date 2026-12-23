"use client";

import { type PointerEvent, type ReactNode, useRef } from "react";
import { OwnerBrandMark } from "@/components/OwnerBrand";
import { characterName } from "@/lib/characters";
import type { JoinLook, ShownBrand } from "@/lib/me";
import { PIN_DIGITS } from "@/lib/pin";
import { useSay } from "@/lib/say";
import { useSiteTheme } from "@/theme/ThemeProvider";
import { CharacterAvatar } from "./CharacterAvatar";
import { GameSeasonAccent } from "./GameSeasonAccent";
import "@/theme/join-page.css";

/**
 * The page where players join a live game, in the look the hosting school chose in Brand settings: a panel (the school's
 * mark, what is being joined and the characters) beside the form, or above it. {@code thumb} is the small still picture of
 * a look in Brand settings: no landmarks or page heading, so it never repeats the page's own.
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

/**
 * Makes a flat character look like a solid toy: a light rim, a thick edge under it, and light falling from the top left.
 * Drawn once per page; {@link Figure} points to it. Where a browser cannot draw it, the plain character shows.
 */
export function ToyFilter() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" className="j-defs">
      <filter id="j-toy" x="-15%" y="-12%" width="130%" height="135%" colorInterpolationFilters="sRGB">
        <feMorphology in="SourceAlpha" operator="dilate" radius="2" result="wide" />
        <feGaussianBlur in="wide" stdDeviation="0.7" result="body" />
        <feOffset in="body" dy="2" result="d1" />
        <feOffset in="body" dy="4" result="d2" />
        <feOffset in="body" dy="6" result="d3" />
        <feMerge result="depth"><feMergeNode in="d1" /><feMergeNode in="d2" /><feMergeNode in="d3" /></feMerge>
        <feFlood className="j-toy-edge" result="edge" />
        <feComposite in="edge" in2="depth" operator="in" result="side" />
        <feFlood className="j-toy-rim" result="light" />
        <feComposite in="light" in2="body" operator="in" result="rim" />
        <feMerge result="toy"><feMergeNode in="side" /><feMergeNode in="rim" /><feMergeNode in="SourceGraphic" /></feMerge>
        <feGaussianBlur in="body" stdDeviation="4" result="round" />
        <feDiffuseLighting in="round" surfaceScale="5" diffuseConstant="1.15" className="j-toy-light" result="shade">
          <feDistantLight azimuth="240" elevation="60" />
        </feDiffuseLighting>
        <feComposite in="shade" in2="body" operator="in" result="shadeIn" />
        <feBlend in="shadeIn" in2="toy" mode="multiply" result="shaded" />
        <feSpecularLighting in="round" surfaceScale="5" specularConstant="0.7" specularExponent="24" className="j-toy-light" result="shine">
          <feDistantLight azimuth="240" elevation="52" />
        </feSpecularLighting>
        <feComposite in="shine" in2="body" operator="in" result="shineIn" />
        <feMerge><feMergeNode in="shaded" /><feMergeNode in="shineIn" /></feMerge>
      </filter>
    </svg>
  );
}

/** One character standing on a round block, or an empty block with a question mark. */
function Figure({ character, className = "" }: { character: number | null; className?: string }) {
  return (
    <span className={"j-fig " + className}>
      {character === null
        ? <span className="j-toy j-nobody">?</span>
        : <span className="j-toy" key={character}><CharacterAvatar character={character} size={64} /></span>}
      <span className="j-block" />
    </span>
  );
}

const CREW = [7, 4, 2, 8, 11];

/** Five characters on a winners' stand. One hops for each PIN digit typed, and all of them when the PIN is complete. */
export function Podium({ digits = 0 }: { digits?: number }) {
  return (
    <div className="j-podium" aria-hidden="true" data-ready={digits >= PIN_DIGITS || undefined}>
      {CREW.map((c, i) => <Figure key={c} character={c} className={i < digits ? "is-up" : ""} />)}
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

/** The keys with a made-up PIN, for the small pictures in Brand settings. */
export function PinBoxesPicture() {
  return <Keys digits="482915" />;
}

/**
 * The PIN as six keys. It is one ordinary text box, so pasting, screen readers and the number keyboard work as usual; the
 * keys are drawn under it.
 */
export function PinBoxes({ value, onChange, label, invalid = false, describedBy }: {
  value: string; onChange: (digits: string) => void; label: string; invalid?: boolean; describedBy?: string;
}) {
  const digits = value.replace(/\D/g, "").slice(0, PIN_DIGITS);
  return (
    <div className="j-field">
      <label htmlFor="pin">{label}</label>
      <div className="j-pin">
        <Keys digits={digits} />
        <input id="pin" name="pin" type="text" inputMode="numeric" autoComplete="off" enterKeyHint="go" autoFocus value={digits}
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
