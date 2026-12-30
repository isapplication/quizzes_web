"use client";

import { Andika, Fredoka, Inter, Lexend, Space_Grotesk } from "next/font/google";
import type { CSSProperties, ReactNode } from "react";
import { lookBand, lookGrade } from "@/lib/gameLook";
import type { GameSkin } from "@/lib/gameSkin";
import { useSiteTheme } from "@/theme/ThemeProvider";
import { LookScene } from "@/components/theme/LookScene";
import { GameSeasonAccent } from "./GameSeasonAccent";
import { Scene } from "./LookArt";
import "@/theme/game-looks.css";
import "@/theme/live-solid.css";

// Bundled with the app at build time, so no font loads from Google during a game. Not preloaded: a screen only
// downloads the family its look uses.
const andika = Andika({ weight: ["400", "700"], subsets: ["latin"], variable: "--font-andika", display: "swap", preload: false });
const fredoka = Fredoka({ subsets: ["latin"], variable: "--font-fredoka", display: "swap", preload: false });
const lexend = Lexend({ subsets: ["latin"], variable: "--font-lexend", display: "swap", preload: false });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk", display: "swap", preload: false });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap", preload: false });
const FONTS = [andika, fredoka, lexend, spaceGrotesk, inter].map((f) => f.variable).join(" ");

/**
 * A live game screen drawn in a grade's look: the family's fonts and shapes, the grade's scene and accents, over the
 * school's colours. {@code kind} "host" is the classroom screen (scales with its width up to a projector), "player"
 * a phone, "compact" the class simulator's small frames (no scene).
 */
export function GameLook({ grade, kind, className = "", background = null, skin = null, quiet = false, scene = true, children }: {
  grade: number | null | undefined;
  /** Gap 42: the host's cosmetic skin (colours and backdrop only), or the quiz's own theme; null is the look's own colours. */
  skin?: GameSkin | null;
  kind: "host" | "player" | "compact";
  className?: string;
  /** The hosting school's own background (Brand settings) or the quiz's: shown in place of the look's art, under a dark layer. */
  background?: string | null;
  /** New gaps run N1: skip the decorative scene/background for a plain, quiet screen. */
  quiet?: boolean;
  /** False when the screen draws its own background and seasonal accent (the join page). */
  scene?: boolean;
  children: ReactNode;
}) {
  const g = lookGrade(grade);
  const own = kind !== "compact" && background && !quiet;
  const theme = useSiteTheme();
  const quizTheme = skin !== null && typeof skin === "object" ? skin : null;
  const style = {
    ...(own && { "--gl-background": `url("${background}")` }),
    ...(quizTheme && { "--g1": quizTheme.glow, "--g2": quizTheme.wall }),
  } as CSSProperties;
  return (
    <div className={`gl gl-${kind} ${FONTS} ${className}${own ? " has-background" : ""}`} data-band={lookBand(g)} data-grade={g} data-skin={quizTheme ? "QUIZ" : (skin as string | null) ?? undefined}
         data-quiet={quiet || undefined} data-site-theme={theme.id}
         style={own || quizTheme ? style : undefined}>
      {scene && kind !== "compact" && !own && !quiet && <Scene grade={g} tall={kind === "player"} />}
      {scene && kind !== "compact" && !own && !quiet && <LookScene at="live" />}
      {own && <div className="gl-school-background" aria-hidden="true" />}
      {scene && kind !== "compact" && !quiet && <GameSeasonAccent decoration={theme.decoration} />}
      {children}
    </div>
  );
}
