import { useCallback, useRef } from "react";

/**
 * For a list that can load again before the last load ended. Call the result as a load starts: it gives a check that says
 * whether that load is still the newest, so a slow, older answer never replaces a newer one.
 */
export function useNewestLoad(): () => () => boolean {
  const newest = useRef(0);
  return useCallback(() => {
    const load = ++newest.current;
    return () => load === newest.current;
  }, []);
}
