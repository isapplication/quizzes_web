/**
 * Helpers for native popovers (menus and panels opened with popovertarget).
 *
 * CSS anchor positioning places a popover next to its button. Where a browser lacks it, the popover would open in the
 * middle of the screen, so placeNextTo() puts it beside the button from script instead (modern-web-guidance: navbar,
 * fallbacks).
 */
export function placeNextTo(panel: HTMLElement, trigger: HTMLElement | null, placement: "above" | "below", align: "start" | "end" = "start") {
  if (!trigger || CSS.supports("position-area", "block-end")) return;
  const t = trigger.getBoundingClientRect();
  const p = panel.getBoundingClientRect();
  const wanted = align === "start" ? t.left : t.right - p.width;
  const left = Math.min(Math.max(8, wanted), window.innerWidth - p.width - 8);
  const top = placement === "above" ? t.top - p.height - 8 : Math.min(t.bottom + 8, window.innerHeight - p.height - 8);
  panel.style.left = Math.max(8, left) + "px";
  panel.style.top = Math.max(8, top) + "px";
}

/** Closes the popover an element sits in (a link or command inside a popover doesn't close it by itself). */
export function closePopoverOf(el: Element) {
  el.closest<HTMLElement>("[popover]")?.hidePopover();
}
