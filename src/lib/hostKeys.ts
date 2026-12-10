/**
 * Keyboard-only play, the host's side (gap 57, finishing Part item A1): one key moves the game on. N or the right arrow
 * presses the screen's main "next" button, the same as clicking it. A key typed into a field, with a modifier held, repeating,
 * or already used by something else is never taken over, and nothing happens when a button, link or other control has the focus
 * (the Enter and Space keys already work there).
 */
export const NEXT_KEYS = ["n", "N", "ArrowRight"];

type KeyEvent = Pick<KeyboardEvent, "key" | "repeat" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey" | "defaultPrevented"> & {
  target: EventTarget | null;
};

/** Whether this key press means "next". */
export function isNextKey(e: KeyEvent): boolean {
  if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey && e.key !== "N") return false;
  if (!NEXT_KEYS.includes(e.key)) return false;
  const t = e.target as { tagName?: string; isContentEditable?: boolean; getAttribute?: (n: string) => string | null } | null;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName ?? ""))) return false;
  // On a slider, tablist or similar the arrow keys are the control's own.
  if (t?.getAttribute?.("role") && /^(slider|tab|radio|listbox|menu|menuitem|spinbutton|textbox)$/.test(t.getAttribute("role") ?? "")) return false;
  return true;
}

/** The words that tell the host about the key. */
export const NEXT_KEY_HINT = "Press N to go on";
