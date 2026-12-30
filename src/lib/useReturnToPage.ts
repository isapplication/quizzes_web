import { useEffect } from "react";

/** Coming back fires both events at once in most browsers; one call is enough. */
const SAME_RETURN_MS = 1000;

/** Calls {@code onReturn} when the person comes back to this page, from another tab, app or window. */
export function useReturnToPage(onReturn: () => void) {
  useEffect(() => {
    let last = 0;
    const back = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < SAME_RETURN_MS) return;
      last = Date.now();
      onReturn();
    };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("focus", back);
    return () => {
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("focus", back);
    };
  }, [onReturn]);
}
