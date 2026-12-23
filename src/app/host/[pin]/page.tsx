"use client";

import { useEffect, useState } from "react";
import { HostScreen } from "@/components/live/HostScreen";
import { keyFromHash } from "@/lib/hostLink";
import { GuestMeProvider } from "@/lib/me";
import { SayProvider, useSay } from "@/lib/say";
import { useLocale } from "@/lib/useLocale";

/** Gap 60: a guest runs one game with the teacher's host link; no account. The secret is read from the address after "#". */
export default function GuestHostPage() {
  const [key, setKey] = useState<string | null | undefined>(undefined);
  useEffect(() => setKey(keyFromHash(window.location.hash)), []);
  // Part run P23 phase 4: the classroom screen's own chrome, in the guest host's browser language.
  const { t, locale } = useLocale();
  if (key === undefined) return null;
  if (key === null) {
    return <SayProvider locale={locale} staff><BadLink /></SayProvider>;
  }
  return (
    <GuestMeProvider>
      <SayProvider locale={locale} staff><HostScreen guestKey={key} t={t} /></SayProvider>
    </GuestMeProvider>
  );
}

function BadLink() {
  const say = useSay();
  return (
    <main className="page">
      <div className="alert alert-danger" role="alert">{say("This host link is not complete. Ask the teacher to send the whole link again.")}</div>
    </main>
  );
}
