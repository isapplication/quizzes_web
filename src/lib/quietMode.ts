/** New gaps run N1: one switch that turns off a live game's sound, animation and decorative chrome at once. */

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const key = (pin: string) => "quizplayo.quietMode." + pin;

const session = (): Store | null => {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
};

/** Whether this game's class screen is in quiet mode (kept per game for the tab, so a refresh keeps the choice). */
export function readQuietMode(pin: string, store: Store | null = session()): boolean {
  return store?.getItem(key(pin)) === "1";
}

export function writeQuietMode(pin: string, quiet: boolean, store: Store | null = session()): void {
  if (!store) return;
  if (quiet) store.setItem(key(pin), "1");
  else store.removeItem(key(pin));
}
