"use client";

import { useEffect, useState } from "react";
import { BACK_ONLINE, offlineText, useOnline, type Where } from "@/lib/online";
import { useSay } from "@/lib/say";

/** A line at the top of a game or assignment that appears when the connection drops, and says when it is back. */
export function OfflineBanner({ where }: { where: Where }) {
  const say = useSay();
  const online = useOnline();
  const [wasOffline, setWasOffline] = useState(false);
  useEffect(() => {
    if (!online) { setWasOffline(true); return; }
    if (!wasOffline) return;
    const t = window.setTimeout(() => setWasOffline(false), 4000);
    return () => window.clearTimeout(t);
  }, [online, wasOffline]);
  if (online && !wasOffline) return null;
  return (
    <div className={online ? "alert" : "alert alert-danger"} role="status" aria-live="polite">
      {say.known(online ? BACK_ONLINE : offlineText(where))}
    </div>
  );
}
