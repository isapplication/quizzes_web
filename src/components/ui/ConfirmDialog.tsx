"use client";

import { useSay } from "@/lib/say";
import { TriangleAlert } from "lucide-react";
import { useCallback, useId, useRef, useState, type ReactNode } from "react";

export type ConfirmOptions = {
  title: string;
  /** What happens, and whether it can be undone, in plain words. */
  message?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** A red button and a warning icon, for actions that delete or can't be undone. */
  danger?: boolean;
};

/**
 * A native modal <dialog> in place of window.confirm(), styled like the rest of the app.
 *
 *   const [confirm, confirmDialog] = useConfirm();
 *   if (await confirm({ title: "Delete this quiz?", confirmLabel: "Delete quiz", danger: true })) { ... }
 *   return <>{...}{confirmDialog}</>;
 *
 * The browser makes the page inert, closes it on Esc and returns focus to the button that opened it; the safe
 * choice has the focus first (modern-web-guidance: dialog).
 */
export function useConfirm(): [(options: ConfirmOptions) => Promise<boolean>, ReactNode] {
  const ref = useRef<HTMLDialogElement>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const titleId = useId();
  const messageId = useId();

  const confirm = useCallback((next: ConfirmOptions) => {
    resolver.current?.(false);
    setOptions(next);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
      // Open once React has rendered the new words.
      requestAnimationFrame(() => ref.current?.showModal());
    });
  }, []);

  function onClose() {
    const dialog = ref.current;
    const ok = dialog?.returnValue === "confirm";
    if (dialog) dialog.returnValue = "";
    resolver.current?.(ok);
    resolver.current = null;
  }

  const say = useSay();
  const dialog = (
    <dialog ref={ref} className="dialog" aria-labelledby={titleId} aria-describedby={options?.message ? messageId : undefined}
            onClose={onClose}>
      {options && (
        <form method="dialog">
          <div className="dialog-body">
            {options.danger && <span className="dialog-icon" aria-hidden="true"><TriangleAlert /></span>}
            <h1 id={titleId}>{say.known(options.title)}</h1>
            {options.message && <div id={messageId} className="muted">{typeof options.message === "string" ? say.known(options.message) : options.message}</div>}
          </div>
          <div className="dialog-actions">
            <button className="btn btn-light" value="cancel" autoFocus>{say.known(options.cancelLabel) ?? say("Cancel")}</button>
            <button className={options.danger ? "btn btn-danger" : "btn btn-primary"} value="confirm">{say.known(options.confirmLabel)}</button>
          </div>
        </form>
      )}
    </dialog>
  );

  return [confirm, dialog];
}
