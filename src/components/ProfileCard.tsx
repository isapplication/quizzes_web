import { CharacterAvatar } from "@/components/live/CharacterAvatar";
import type { Key } from "@/lib/i18n";
import { prizeNameOfKey } from "@/lib/prizeItems";
import { type Profile, taglineKey } from "@/lib/profiles";
import { useSay } from "@/lib/say";

/** A student's profile as everyone who may open it sees it: each field is named here, so nothing else can appear. */
export function ProfileCard({ profile, t }: { profile: Profile; t: (key: Key, vars?: Record<string, string>) => string }) {
  const say = useSay();
  const tagline = taglineKey(profile.tagline);
  const worn = profile.earnedItems.find((i) => i.key === profile.item)?.name;
  const wornName = worn ? say.known(worn) : prizeNameOfKey(profile.item, t);
  return (
    <section className="card profile-card" aria-label={profile.name}>
      <CharacterAvatar character={profile.character} item={profile.item} size={128} />
      <h2 dir="auto">{profile.name}</h2>
      {tagline && <p>{t(tagline)}</p>}
      {profile.streak > 0 && (
        <p className="chip chip-ok"><span aria-hidden="true">🔥 </span>{t("profileStreak", { n: String(profile.streak) })}</p>
      )}
      {wornName && <p className="muted">{t("profileWearing", { item: wornName })}</p>}
      {profile.earnedItems.length > 0 && (
        <>
          <h3>{t("profileEarned")}</h3>
          <ul className="profile-items">
            {profile.earnedItems.map((i) => <li key={i.key} className="chip">{say.known(i.name)}</li>)}
          </ul>
        </>
      )}
    </section>
  );
}
