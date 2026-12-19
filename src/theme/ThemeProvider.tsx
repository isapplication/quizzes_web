"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { SEASON_VARS, THEMES, themeOf, type SeasonalTheme } from "./themes";

// Exported so a test can force a theme (e.g. `ThemeContext.Provider` with THEMES.christmas) without the fetch in
// ThemeProvider below, which only ever starts from Product during a render (its effects don't run server-side).
export const ThemeContext = createContext<SeasonalTheme>(THEMES.product);

/**
 * Fetches the platform's active seasonal theme once (public, unauthenticated: GET /api/v1/site/theme) and sets
 * its CSS variables on <html>, additive to the school's own Brand colours (lib/me.tsx applyTheme sets --pc/--sc/
 * etc. separately) — a seasonal theme never touches those, only the --season-* layer (theme/seasonal.css) and
 * the data-site-theme attribute that it and SeasonalDecor key off. Mount once, at the root (app/layout.tsx):
 * every page, signed in or not, shares the one fetch and the one <html> attribute.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<SeasonalTheme>(THEMES.product);

  useEffect(() => {
    let cancelled = false;
    api<{ theme: string }>("/api/v1/site/theme")
      .then((r) => {
        if (!cancelled) setTheme(themeOf(r.theme));
      })
      .catch(() => undefined); // Offline, or the API isn't up yet: stays Product, same as today.
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.siteTheme = theme.id;
    for (const name of SEASON_VARS) root.style.removeProperty(name);
    for (const [name, value] of Object.entries(theme.vars)) root.style.setProperty(name, value);
  }, [theme]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useSiteTheme(): SeasonalTheme {
  return useContext(ThemeContext);
}
