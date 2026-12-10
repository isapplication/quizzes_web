"use client";

import { useEffect, useState } from "react";
import { HostScreen } from "@/components/live/HostScreen";
import { keyFromHash } from "@/lib/hostLink";
import { GuestMeProvider } from "@/lib/me";

/** Gap 60: a guest runs one game with the teacher's host link; no account. The secret is read from the address after "#". */
export default function GuestHostPage() {
  const [key, setKey] = useState<string | null | undefined>(undefined);
  useEffect(() => setKey(keyFromHash(window.location.hash)), []);
  if (key === undefined) return null;
  if (key === null) {
    return (
      <main className="page">
        <div className="alert alert-danger" role="alert">
          This host link is not complete. Ask the teacher to send the whole link again.
        </div>
      </main>
    );
  }
  return (
    <GuestMeProvider>
      <HostScreen guestKey={key} />
    </GuestMeProvider>
  );
}
