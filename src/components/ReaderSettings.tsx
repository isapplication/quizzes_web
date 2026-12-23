"use client";

import { useEffect, useId, useState } from "react";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { useSay } from "@/lib/say";
import { attributes, DEFAULT_PREFS, isDefault, KEY, parsePrefs, type Prefs, rulerHeight, rulerY, SIZES, type Size } from "@/lib/readerPrefs";

/** Puts the reader's choices on the page as attributes, which the styles read. */
function apply(p: Prefs) {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(attributes(p))) {
    if (value === null) root.removeAttribute(name);
    else root.setAttribute(name, value);
  }
}

/**
 * Part run P6: the line focus ruler. A fixed layer that lets clicks through and dims the window above and below a clear
 * band, which follows the pointer and, for keyboard users, the focused control. Nothing is hidden: the dim is light, and
 * the text under it stays readable.
 */
function LineRuler({ size }: { size: Size }) {
  const band = rulerHeight(size);
  const [y, setY] = useState<number | null>(null);
  useEffect(() => {
    const place = (at: number) => setY(rulerY(at, window.innerHeight, band));
    const onMove = (e: PointerEvent) => place(e.clientY);
    const onFocus = (e: FocusEvent) => {
      if (!(e.target instanceof Element)) return;
      const r = e.target.getBoundingClientRect();
      place(r.top + r.height / 2);
    };
    place(window.innerHeight / 3);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("focusin", onFocus);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("focusin", onFocus);
    };
  }, [band]);
  if (y === null) return null;
  return <div className="line-ruler" aria-hidden="true" style={{ "--ruler-y": y + "px", "--ruler-band": band + "px" } as React.CSSProperties} />;
}

/**
 * Gap 58: "Reading settings" on a student's question screen: text size, wider spacing and a plain, very legible font. Kept on
 * this device only (nothing is sent), and applied to the whole page while it is open. Part run P6: a line focus ruler.
 */
export function ReaderSettings() {
  const say = useSay();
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
      <summary>{say("Reading settings")}</summary>
      <div className="stack">
        <FloatingSelect id={id + "-size"} label={say("Text size")} value={prefs.size}
                        onChange={(e) => change({ ...prefs, size: e.target.value as Size })}>
          {SIZES.map((s) => <option key={s.value} value={s.value}>{say.known(s.label)}</option>)}
        </FloatingSelect>
        <label className="check">
          <input type="checkbox" checked={prefs.spacing} onChange={(e) => change({ ...prefs, spacing: e.target.checked })} />
          <span>{say("Wider spacing between letters, words and lines")}</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={prefs.plainFont} onChange={(e) => change({ ...prefs, plainFont: e.target.checked })} />
          <span>{say("Plain, easy-to-read letters")}</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={prefs.ruler} onChange={(e) => change({ ...prefs, ruler: e.target.checked })} />
          <span>{say("Line focus: a clear band that follows your pointer, with the rest of the page dimmed")}</span>
        </label>
      </div>
      {prefs.ruler && <LineRuler size={prefs.size} />}
    </details>
  );
}
