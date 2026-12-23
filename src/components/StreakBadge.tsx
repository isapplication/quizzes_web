"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useSay } from "@/lib/say";
import { type Streak, streakLine } from "@/lib/streak";

/** New gaps run N4: a small badge on the student home for playing on consecutive days. Hidden until there is a streak. */
export function StreakBadge({ url }: { url: string }) {
  const say = useSay();
  const [streak, setStreak] = useState<Streak | null | undefined>(undefined);

  useEffect(() => {
    api<Streak>(url).then(setStreak).catch(() => setStreak(null));
  }, [url]);

  if (!streak || streak.current === 0) return null;
  return (
    <p className="chip chip-ok streak-badge" role="status">
      <span aria-hidden="true">🔥 </span>{streakLine(streak, say)}
    </p>
  );
}
