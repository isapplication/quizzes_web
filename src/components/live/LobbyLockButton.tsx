"use client";

import { Lock, LockOpen } from "lucide-react";
import { useSay } from "@/lib/say";

/** "Lock the lobby": nobody new joins while it is locked. The same button opens it again. */
export function LobbyLockButton({ locked, onChange }: { locked: boolean; onChange: (locked: boolean) => void }) {
  const say = useSay();
  return (
    <button type="button" className="gl-quiet lobby-lock" onClick={() => onChange(!locked)}>
      {locked ? <LockOpen size={18} aria-hidden="true" /> : <Lock size={18} aria-hidden="true" />}
      {locked ? say("Open the lobby") : say("Lock the lobby")}
    </button>
  );
}
