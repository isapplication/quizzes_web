import { CharacterAvatar } from "@/components/live/CharacterAvatar";
import { PixelSprite } from "@/components/theme/PixelSprite";
import { PIN_DIGITS } from "@/lib/pin";

/**
 * Makes a flat character look like a solid toy: a light rim, a thick edge under it, and light falling from the top left.
 * Drawn once per page (AppFrame, PublicShell, the join page); {@link Figure} points to it. Where a browser cannot draw it, the plain character shows.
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
export function Figure({ character, className = "" }: { character: number | null; className?: string }) {
  return (
    <span className={"j-fig " + className}>
      {character === null
        ? <span className="j-toy j-nobody">?</span>
        : <span className="j-toy" key={character}><CharacterAvatar character={character} size={64} /><PixelSprite /></span>}
      <span className="j-block" />
    </span>
  );
}

const CREW = [7, 4, 2, 8, 11];

/**
 * Five characters on a winners' stand. On the join page one hops for each PIN digit typed, and all of them when the PIN is
 * complete.
 */
export function Podium({ digits = 0, className = "" }: { digits?: number; className?: string }) {
  return (
    <div className={"j-podium" + (className && " " + className)} aria-hidden="true" data-ready={digits >= PIN_DIGITS || undefined}>
      {CREW.map((c, i) => <Figure key={c} character={c} className={i < digits ? "is-up" : ""} />)}
    </div>
  );
}
