"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { CharacterAvatar } from "@/components/live/CharacterAvatar";
import { api } from "@/lib/api";
import type { Key } from "@/lib/i18n";
import type { Classmate, MyProfile } from "@/lib/profiles";

/**
 * On a student's home: the way to their own profile, and the classmates who share theirs. A student who cannot share one
 * yet is shown nothing at all, and the list never says who is not on it (consent-gated-games-plan.md C1.3).
 */
export function ProfileShelf({ t }: { t: (key: Key, vars?: Record<string, string>) => string }) {
  const id = useId();
  const [mine, setMine] = useState<MyProfile | null>(null);
  const [classmates, setClassmates] = useState<Classmate[]>([]);

  useEffect(() => {
    api<MyProfile>("/api/v1/profiles/mine").then(setMine).catch(() => setMine(null));
    api<Classmate[]>("/api/v1/profiles/classmates").then(setClassmates).catch(() => setClassmates([]));
  }, []);

  return (
    <>
      {mine?.available && (
        <section className="card stack" aria-labelledby={id + "-mine"}>
          <h2 id={id + "-mine"}>{t("profileTitle")}</h2>
          <p style={{ margin: 0 }}>{t(mine.hiddenByStaff ? "profileHidden" : mine.shared ? "profileIsShared" : "profileNotShared")}</p>
          {mine.taglineReset && <p style={{ margin: 0 }}>{t("profileTaglineReset")}</p>}
          <div className="row"><Link className="btn btn-light" href="/profile" prefetch={false}>{t("profileOpen")}</Link></div>
        </section>
      )}
      {classmates.length > 0 && (
        <section className="card stack" aria-labelledby={id + "-class"}>
          <h2 id={id + "-class"}>{t("classmateProfiles")}</h2>
          <p className="muted" style={{ margin: 0 }}>{t("classmateProfilesNote")}</p>
          <ul className="roster-grid profile-classmates">
            {classmates.map((c) => (
              <li key={c.userId}>
                <Link className="roster-tile" href={"/profile/" + c.userId} prefetch={false}>
                  <CharacterAvatar character={c.character} size={64} />
                  <span className="roster-name" dir="auto">{c.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
