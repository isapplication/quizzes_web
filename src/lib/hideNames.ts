/** Gap 13: show the class screen without student names. Display only: reports and phones keep the real names. */

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const key = (pin: string) => "quizplayo.hideNames." + pin;

const session = (): Store | null => {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
};

/** Whether this game's class screen hides names (kept per game for the tab, so a refresh keeps the choice). */
export function readHideNames(pin: string, store: Store | null = session()): boolean {
  return store?.getItem(key(pin)) === "1";
}

export function writeHideNames(pin: string, hide: boolean, store: Store | null = session()): void {
  if (!store) return;
  if (hide) store.setItem(key(pin), "1");
  else store.removeItem(key(pin));
}

/**
 * What the class screen calls a player: the real name, or "Player N" by join order when names are hidden.
 * {@code ids} is the lobby's player list in join order; a player past the list's cap is just "Player".
 */
export function shownName(hide: boolean, id: string, name: string, ids: readonly string[]): string {
  if (!hide) return name;
  const at = ids.indexOf(id);
  return at < 0 ? "Player" : "Player " + (at + 1);
}
