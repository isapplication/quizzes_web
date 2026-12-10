/** Gap 14: the focus check of a test. The page may report "gone" and "back" several times for one trip away. */

/**
 * Counts each trip away from the page once: leaving the tab fires both a hidden-page and a blur event, and coming
 * back fires both a visible-page and a focus event, so a second {@code leave} before {@code back} adds nothing.
 */
export function awayEpisodes(onAway: () => void): { leave: () => void; back: () => void } {
  let away = false;
  return {
    leave() {
      if (away) return;
      away = true;
      onAway();
    },
    back() {
      away = false;
    },
  };
}

/** What a teacher reads beside a student's result; null when the assignment is not a test. */
export function focusText(testMode: boolean | undefined, lost: number | undefined): string | null {
  if (!testMode) return null;
  if (!lost) return "Stayed on the test";
  return "Left the page " + lost + (lost === 1 ? " time" : " times");
}
