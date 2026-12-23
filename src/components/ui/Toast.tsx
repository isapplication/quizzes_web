"use client";

import { CircleCheck, X } from "lucide-react";
import { useSay } from "@/lib/say";
import { useEffect, useRef, useState } from "react";

const TOAST_EVENT = "quiz:toast";

/**
 * A short "done" message ("Quiz deleted.") at the corner of the screen. Use it only for results the page also shows
 * another way, never for errors or anything the person must act on (those stay inline, next to what they concern).
 */
export function toast(message: string) {
  window.dispatchEvent(new CustomEvent<string>(TOAST_EVENT, { detail: message }));
}

type Item = { id: number; message: string };

/**
 * Where toasts appear: one labelled region, each toast a manual popover so it stays above everything and isn't
 * dismissed by clicks elsewhere; it goes after 6 seconds (not while focused) or with its close button
 * (modern-web-guidance: persistent-toast-notifications). Mounted once, by AppFrame.
 */
export function Toaster() {
  const say = useSay();
  const [items, setItems] = useState<Item[]>([]);
  const next = useRef(1);

  useEffect(() => {
    const add = (e: Event) => {
      const message = (e as CustomEvent<string>).detail;
      setItems((list) => [...list, { id: next.current++, message }]);
      announce(message);
    };
    window.addEventListener(TOAST_EVENT, add);
    return () => window.removeEventListener(TOAST_EVENT, add);
  }, []);

  const remove = (id: number) => setItems((list) => list.filter((i) => i.id !== id));

  return (
    <div role="region" aria-label={say("Notifications")} className="toasts">
      {items.map((item) => <ToastItem key={item.id} item={item} onGone={() => remove(item.id)} />)}
      <div className="sr-only" aria-live="polite" id="toast-announcer" />
    </div>
  );
}

function ToastItem({ item, onGone }: { item: Item; onGone: () => void }) {
  const say = useSay();
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.showPopover();
    const start = () => { timer.current = setTimeout(close, 6000); };
    const stop = () => clearTimeout(timer.current);
    function close() {
      el?.hidePopover();
      setTimeout(onGone, 250);
    }
    start();
    el.addEventListener("focusin", stop);
    el.addEventListener("focusout", start);
    return () => { stop(); el.removeEventListener("focusin", stop); el.removeEventListener("focusout", start); };
  }, [onGone]);

  return (
    <div ref={ref} popover="manual" className="toast">
      <CircleCheck aria-hidden="true" />
      <span>{say.known(item.message)}</span>
      <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label={say("Close notification")}
              onClick={() => { ref.current?.hidePopover(); setTimeout(onGone, 250); }}>
        <X aria-hidden="true" />
      </button>
    </div>
  );
}

/** Screen readers hear the toast's words: ariaNotify where there is one, a polite live region otherwise. */
function announce(message: string) {
  const doc = document as Document & { ariaNotify?: (text: string) => void };
  if (typeof doc.ariaNotify === "function") {
    doc.ariaNotify(message);
    return;
  }
  const region = document.getElementById("toast-announcer");
  if (region) region.textContent = message;
}
