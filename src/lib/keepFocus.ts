/** After a change took away the focused control: the keyboard goes on from {@code place}. A person who moved on is left alone. */
export function keepFocus(place: HTMLElement | null) {
  const focused = document.activeElement;
  if (!focused || focused === document.body || focused.matches(":disabled")) place?.focus({ preventScroll: true });
}
