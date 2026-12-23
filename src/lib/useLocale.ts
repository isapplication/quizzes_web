"use client";

import { useCallback, useEffect, useState } from "react";
import { dirOf, KEY, type Key, type Locale, parseLocale, translate } from "./i18n";

/**
 * The reader's language: what they chose (kept in this browser only), else English, whatever the browser's own
 * language is (product owner, 2026-12-23). It sets the page's
 * language and direction while a screen that uses it is open (unless {@code applyToPage} is false, for a small form on a page
 * that is still in English), and puts them back (English, left to right) when it closes.
 */
export function useLocale(options: { applyToPage?: boolean } = {}) {
  const applyToPage = options.applyToPage !== false;
  const [locale, setLocaleState] = useState<Locale>("en");
  useEffect(() => {
    let stored: string | null = null;
    try { stored = window.localStorage.getItem(KEY); } catch { /* private mode */ }
    setLocaleState(parseLocale(stored) ?? "en");
  }, []);
  useEffect(() => {
    if (!applyToPage) return;
    const root = document.documentElement;
    root.lang = locale;
    root.dir = dirOf(locale);
    return () => { root.lang = "en"; root.dir = "ltr"; };
  }, [locale, applyToPage]);
  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try { window.localStorage.setItem(KEY, next); } catch { /* the choice lasts until the page closes */ }
  }, []);
  const t = useCallback((key: Key, vars?: Record<string, string>) => translate(locale, key, vars), [locale]);
  return { locale, setLocale, t };
}
