"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import type { JoinLook } from "@/lib/me";
import { ToyBursts } from "@/components/theme/ToyBursts";
import { SEASON_VARS, THEMES, themeOf, type SeasonalTheme, type ThemeId } from "./themes";
import { SCHOOL_THEME_COOKIE } from "./schoolTheme";

// Exported so a test can force a theme (e.g. `ThemeContext.Provider` with THEMES.christmas) without the fetch in
// ThemeProvider below.
export const ThemeContext = createContext<SeasonalTheme>(THEMES.product);

/** What the platform admin customised on top of a theme (Settings tab): which Christmas decorations to draw, and the music. */
export const SEASON_ELEMENTS = ["SNOW", "SLEIGH", "LIGHTS", "SCENE"] as const;
export type SeasonElement = (typeof SEASON_ELEMENTS)[number];
export interface SiteThemeOptions {
  elements: SeasonElement[];
  music: boolean;
  /** The platform's join page, for a page that knows no school yet. */
  joinLook?: JoinLook;
}
const DEFAULT_OPTIONS: SiteThemeOptions = { elements: [...SEASON_ELEMENTS], music: true };
export const ThemeOptionsContext = createContext<SiteThemeOptions>(DEFAULT_OPTIONS);

interface ThemeSwitch {
  /** The theme of the school whose page this is: null or missing follows the platform's. */
  forSchool(id: string | null | undefined): void;
  /** Shows a theme on this screen only, to try it (the platform console); null ends the trial. */
  tryOn(id: ThemeId | null): void;
}
const ThemeSwitchContext = createContext<ThemeSwitch>({ forSchool: () => undefined, tryOn: () => undefined });

/**
 * The platform's theme (public, unauthenticated: GET /api/v1/site/theme), unless the school whose page this is has its own.
 * The server draws the page in {@code initial} already, so nobody sees one theme turn into another; the fetch then keeps
 * the decorations and the music. Sets the theme's CSS variables and attributes on <html>, additive to the school's own
 * Brand colours (lib/me.tsx applyTheme). Read once for each page load, so a live game never changes theme halfway.
 * Mount once, at the root (app/layout.tsx).
 */
export function ThemeProvider({ initial, initialSchool, children }: { initial?: string; initialSchool?: string; children: React.ReactNode }) {
  const [platform, setPlatform] = useState<string | undefined>(initial);
  const [school, setSchool] = useState<string | null | undefined>(initialSchool);
  const [trial, setTrial] = useState<ThemeId | null>(null);
  const [options, setOptions] = useState<SiteThemeOptions>(DEFAULT_OPTIONS);
  const theme = themeOf(trial ?? school ?? platform);

  useEffect(() => {
    let cancelled = false;
    api<{ theme: string; elements?: string[]; music?: boolean; joinLook?: JoinLook }>("/api/v1/site/theme")
      .then((r) => {
        if (cancelled) return;
        setPlatform(r.theme);
        setOptions({
          elements: r.elements ? SEASON_ELEMENTS.filter((e) => r.elements!.includes(e)) : [...SEASON_ELEMENTS],
          music: r.music !== false,
          joinLook: r.joinLook,
        });
      })
      .catch(() => undefined); // Offline, or the API isn't up yet: stays as the server drew it.
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.siteTheme = theme.id;
    root.toggleAttribute("data-dressed", !!theme.scene);
    for (const name of SEASON_VARS) root.style.removeProperty(name);
    for (const [name, value] of Object.entries(theme.vars)) root.style.setProperty(name, value);
  }, [theme]);

  const forSchool = useCallback((id: string | null | undefined) => {
    setSchool(id);
    // Remembered so the next page is drawn right from the start. It names a theme, nothing about the person or the school.
    document.cookie = id
      ? `${SCHOOL_THEME_COOKIE}=${themeOf(id).id}; path=/; max-age=2592000; samesite=lax`
      : `${SCHOOL_THEME_COOKIE}=; path=/; max-age=0; samesite=lax`;
  }, []);
  const themeSwitch = useMemo(() => ({ forSchool, tryOn: setTrial }), [forSchool]);

  return (
    <ThemeSwitchContext.Provider value={themeSwitch}>
      <ThemeContext.Provider value={theme}>
        <ThemeOptionsContext.Provider value={options}>
          {children}
          {theme.scene && <ToyBursts theme={theme.id} />}
        </ThemeOptionsContext.Provider>
      </ThemeContext.Provider>
    </ThemeSwitchContext.Provider>
  );
}

export function useSiteTheme(): SeasonalTheme {
  return useContext(ThemeContext);
}

export function useSiteThemeOptions(): SiteThemeOptions {
  return useContext(ThemeOptionsContext);
}

export function useThemeSwitch(): ThemeSwitch {
  return useContext(ThemeSwitchContext);
}

/** Dresses the page in a school's own theme once {@code brand} has loaded. */
export function useSchoolTheme(brand: { siteTheme?: string | null } | null | undefined) {
  const { forSchool } = useThemeSwitch();
  const id = brand?.siteTheme ?? null;
  const known = !!brand;
  useEffect(() => {
    if (known) forSchool(id);
  }, [known, id, forSchool]);
}
