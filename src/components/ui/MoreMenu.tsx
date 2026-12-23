"use client";

import { useSay } from "@/lib/say";
import { Ellipsis } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { closePopoverOf, placeNextTo } from "@/lib/popover";

/**
 * A "⋯" button with the less common actions of a card or a row: a native popover, so a click outside, Esc and
 * Tab away close it. Put <button>s and <Link>s inside; choosing one closes the panel.
 */
export function MoreMenu({ label, children }: { label: string; children: React.ReactNode }) {
  const say = useSay();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    const onToggle = (e: Event) => {
      if ((e as ToggleEvent).newState === "open") placeNextTo(el, trigger.current, "below", "end");
    };
    el.addEventListener("toggle", onToggle);
    return () => el.removeEventListener("toggle", onToggle);
  }, []);

  return (
    <>
      <button ref={trigger} type="button" className="btn btn-ghost btn-icon more-menu-button" popoverTarget={id} aria-label={say.known(label)}>
        <Ellipsis aria-hidden="true" />
      </button>
      <div ref={panel} id={id} popover="auto" className="popover-panel more-menu"
           onClick={(e) => { if ((e.target as Element).closest("a, button")) closePopoverOf(e.currentTarget); }}>
        {children}
      </div>
    </>
  );
}
