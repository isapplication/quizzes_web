"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useSay } from "@/lib/say";
import { type Level, levelLine, XP_RULE } from "@/lib/levels";

/**
 * "My level" (Part item L3): level, a progress bar to the next one and, for the youngest grades, the stickers earned.
 * Shown to the student and to their teachers only; there is no class ranking. {@code hideWhenEmpty}: the student's home
 * shows nothing until they have answered something.
 */
export function LevelCard({ url, title, hideWhenEmpty = false }: { url: string; title: string; hideWhenEmpty?: boolean }) {
  const say = useSay();
  const [level, setLevel] = useState<Level | null | undefined>(undefined);

  useEffect(() => {
    api<Level>(url).then(setLevel).catch(() => setLevel(null));
  }, [url]);

  if (!level || (hideWhenEmpty && level.answers === 0)) return null;
  const showXp = level.rewardType === "xp";
  return (
    <section className="card stack level-card" aria-labelledby="level-title">
      <div className="level-head">
        <h2 id="level-title" style={{ margin: 0 }}>{say.known(title)}</h2>
        <strong className="xp-level-badge" >{say("Level {n}", { n: level.level })}</strong>
      </div>
      {!level.top && level.xpForLevel !== null && (
        <progress className="level-bar" max={level.xpForLevel} value={level.xpIntoLevel}
                  aria-label={say("Progress to level {n}", { n: level.level + 1 })}>{level.percentToNext}%</progress>
      )}
      <p style={{ margin: 0 }}>
        {showXp && <strong>{say("{tag} XP ·", { tag: level.xp.toLocaleString(say.tag) })}{" "}</strong>}{levelLine(level, say)}
      </p>
      {level.rewardType === "stickers" && (
        level.stickers.length > 0 ? (
          <ul className="level-stickers" aria-label={say("Stickers earned")}>
            {level.stickers.map((s, i) => <li key={i} className="chip chip-ok">{say.known(s)}</li>)}
          </ul>
        ) : <p className="muted" style={{ margin: 0 }}>{say("Your first sticker comes at level 2.")}</p>
      )}
      <p className="muted" style={{ margin: 0 }}>{say(XP_RULE)}</p>
    </section>
  );
}
