import type { CSSProperties } from "react";

/** The six faces of the Quiz Cube: the answer drop, star, hexagon and wave, a question mark on top and a tick below. */
const FACES = [
  { name: "front", bg: "var(--a1)", fg: "var(--a1-text)", d: "M12 2C12 2 4.5 10.2 4.5 14.6a7.5 7.5 0 0 0 15 0C19.5 10.2 12 2 12 2z" },
  { name: "right", bg: "var(--a6)", fg: "var(--a6-text)", d: "M12 2.4L14.47 9.2L21.7 9.45L15.99 13.9L18 20.85L12 16.8L6 20.85L8.01 13.9L2.3 9.45L9.53 9.2z" },
  { name: "back", bg: "var(--a3)", fg: "var(--a3-text)", d: "M12 2L20.66 7V17L12 22L3.34 17V7z" },
  { name: "left", bg: "var(--a4)", fg: "var(--a4-text)", d: "M2 8.5C5 5 9 5 12 8.5S19 12 22 8.5V15.5C19 19 15 19 12 15.5S5 12 2 15.5Z" },
  { name: "top", bg: "var(--a2)", fg: "var(--a2-text)", q: true },
  { name: "bottom", bg: "var(--a5)", fg: "var(--a5-text)", tick: true },
] as const;

/**
 * IS Quiz's loader and logo mark: a solid 3D cube with the answer shapes on its faces. It hops and rolls while
 * something loads. Colours are the answer colours (--a1 to --a6), so it follows every theme and school brand.
 * Moves only for people who have not asked for less motion (theme/loader.css); otherwise it stands still.
 * The words are what a screen reader hears; the cube is decoration.
 *
 * Use it wherever a page, a panel or a card waits for its data — that is every loading state a reader sits and
 * watches. It is deliberately NOT used for a one-line "Loading…" hint inside an open menu or dropdown: a hopping
 * 3D cube there is bigger than the menu row it replaces, so those keep their inline words.
 */
export function CubeLoader({ label }: { label: string }) {
  return (
    <div className="cube-loader" role="status">
      <div className="cl-stage" aria-hidden="true">
        <div className="cl-hop">
          <div className="cl-cube">
            {FACES.map((f) => (
              <div key={f.name} className={"cl-face cl-" + f.name} style={{ "--bg": f.bg, "--fg": f.fg } as CSSProperties}>
                <svg viewBox="0 0 24 24">
                  {"d" in f && <path d={f.d} fill="currentColor" />}
                  {"q" in f && <path d="M9.5 9a2.6 2.6 0 1 1 3.9 2.2c-.9.5-1.4 1-1.4 2M12 17h.01" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />}
                  {"tick" in f && <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />}
                </svg>
              </div>
            ))}
          </div>
        </div>
        <span className="cl-shadow" />
      </div>
      <span className="cl-label">{label}</span>
    </div>
  );
}
