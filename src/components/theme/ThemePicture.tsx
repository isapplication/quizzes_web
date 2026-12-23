"use client";

import { Figure } from "@/components/ui/Toys";
import { ThemeContext } from "@/theme/ThemeProvider";
import { THEMES, type ThemeId } from "@/theme/themes";
import { LookScene } from "./LookScene";

const WHO: Record<ThemeId, number> = {
  product: 2, paper: 4, blocks: 7, glass: 8, bold: 11, arcade: 2, clay: 4, space: 7, sketch: 8, christmas: 8, halloween: 2,
};

/** A small picture of a theme: its own wall and scene, whatever theme this page has. Decoration beside the theme's name. */
export function ThemePicture({ theme }: { theme: ThemeId }) {
  return (
    <span className="theme-picture" data-site-theme={theme} aria-hidden="true">
      <ThemeContext.Provider value={THEMES[theme]}>
        <LookScene at="thumb" of={theme} />
        <Figure character={WHO[theme]} />
      </ThemeContext.Provider>
    </span>
  );
}
