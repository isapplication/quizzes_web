/** After a change took away the focused control: the keyboard goes on from {@code place}. A person who moved on is left alone. */
export function keepFocus(place: HTMLElement | null) {
  const focused = document.activeElement;
  // A closed message or menu may still be fading out: a control in it holds the focus, but is as good as gone.
  const isClosing = focused?.closest("[popover]:not(:popover-open)");
  if (!focused || focused === document.body || focused.matches(":disabled") || isClosing) place?.focus({ preventScroll: true });
}
