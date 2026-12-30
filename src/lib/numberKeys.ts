import { useEffect, useRef } from "react";

/**
 * Keyboard-only play (Part item A1): the digit a key press means, or null when the press is not for the game: a
 * modifier is held, the key is repeating, someone is typing in a field, a dialog covers the question, or it is not a digit.
 */
export function digitOf(e: Pick<KeyboardEvent, "key" | "repeat" | "ctrlKey" | "metaKey" | "altKey" | "defaultPrevented"> & {
  target: EventTarget | null;
}): number | null {
  if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || !/^[0-9]$/.test(e.key)) return null;
  const t = e.target as { tagName?: string; isContentEditable?: boolean } | null;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName ?? ""))) return null;
  if (document.querySelector("dialog[open]")) return null;
  return Number(e.key);
}

/**
 * Calls {@code handle} with the digit of every game key press. {@code handle} returns true when it used the key (the
 * browser's own action for it is then stopped). It always sees the latest state, so the listener is added once.
 */
export function useNumberKeys(handle: (digit: number) => boolean) {
  const latest = useRef(handle);
  latest.current = handle;
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const n = digitOf(e);
      if (n !== null && latest.current(n)) e.preventDefault();
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
}
