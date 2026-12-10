"use client";

import { useEffect, useId, useState } from "react";
import { attributes, DEFAULT_PREFS, isDefault, KEY, parsePrefs, type Prefs, SIZES, type Size } from "@/lib/readerPrefs";

/** Puts the reader's choices on the page as attributes, which the styles read. */
function apply(p: Prefs) {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(attributes(p))) {
    if (value === null) root.removeAttribute(name);
    else root.setAttribute(name, value);
  }
}

/**
 * Gap 58: "Reading settings" on a student's question screen: text size, wider spacing and a plain, very legible font. Kept on
 * this device only (nothing is sent), and applied to the whole page while it is open.
 */
export function ReaderSettings() {
  const id = useId();
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  useEffect(() => {
    const p = parsePrefs(window.localStorage.getItem(KEY));
    setPrefs(p);
    apply(p);
    return () => apply(DEFAULT_PREFS);
  }, []);
  function change(next: Prefs) {
    setPrefs(next);
    apply(next);
    try {
      if (isDefault(next)) window.localStorage.removeItem(KEY);
      else window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch { /* private mode: the choice lasts until the page closes */ }
  }
  return (
    <details className="reader-settings">
      <summary>Reading settings</summary>
      <div className="stack">
        <label htmlFor={id + "-size"}>Text size</label>
        <select id={id + "-size"} value={prefs.size} onChange={(e) => change({ ...prefs, size: e.target.value as Size })}>
          {SIZES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <label className="check">
          <input type="checkbox" checked={prefs.spacing} onChange={(e) => change({ ...prefs, spacing: e.target.checked })} />
          <span>Wider spacing between letters, words and lines</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={prefs.plainFont} onChange={(e) => change({ ...prefs, plainFont: e.target.checked })} />
          <span>Plain, easy-to-read letters</span>
        </label>
      </div>
    </details>
  );
}
