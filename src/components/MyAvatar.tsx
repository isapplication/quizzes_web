"use client";

import { useEffect, useId, useState } from "react";
import { api, ApiError, fetchBlobUrl } from "@/lib/api";
import { Avatar, lockedText } from "@/lib/avatarItems";
import { photoProblem, photoText, PhotoStatus } from "@/lib/avatarPhoto";
import { CHARACTERS } from "@/lib/characters";
import { extraLine, extraNews } from "@/lib/classExtras";
import { townStyle } from "@/lib/classTown";
import { type Key, translate } from "@/lib/i18n";
import { useMe } from "@/lib/me";
import { cannotWear, prizeName } from "@/lib/prizeItems";
import { PrizeArt } from "@/components/Prizes";
import { useSay } from "@/lib/say";
import { useExtraNews } from "@/lib/useExtraNews";
import { CharacterAvatar } from "@/components/live/CharacterAvatar";

/**
 * Gap 37: "My avatar" on a student's home: pick a character and wear one item earned by learning (level, skills mastered, goals
 * reached). Items are never bought. Locked items say how to earn them.
 */
/**
 * {@code heading}: Part run P23 phase 2, this card's own title translated for the student's chosen language. {@code t}: for
 * the items from prize packs. {@code refresh}: changes when the student has just opened a prize, so it can be worn at once.
 */
export function MyAvatar({ heading = "My avatar", refresh = 0, t = (key, vars) => translate("en", key, vars) }: {
  heading?: string; refresh?: number; t?: (key: Key, vars?: Record<string, string>) => string;
} = {}) {
  const say = useSay();
  const { userId, grade } = useMe();
  const id = useId();
  const [saved, setSaved] = useState<Avatar | null>(null);
  const [character, setCharacter] = useState(0);
  const [item, setItem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const newExtras = useExtraNews("avatar", userId, saved?.extras);
  const status = (saved?.photo ?? null) as PhotoStatus | null;
  useEffect(() => {
    api<Avatar>("/api/v1/me/avatar").then((a) => { setSaved(a); setCharacter(a.character); setItem(a.item); })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load your avatar."));
  }, []);
  // What is being chosen stays as it is; only the list of items is read again.
  useEffect(() => {
    if (refresh > 0) api<Avatar>("/api/v1/me/avatar").then(setSaved).catch(() => undefined);
  }, [refresh]);
  // The student's own picture is shown (as a blob, with their own sign-in) once a teacher has approved it.
  useEffect(() => {
    if (status !== "APPROVED") { setPhoto(null); return; }
    let made: string | null = null;
    let live = true;
    fetchBlobUrl("/api/v1/me/avatar/photo").then((u) => { made = u; if (live) setPhoto(u); else URL.revokeObjectURL(u); }).catch(() => undefined);
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [status]);

  async function upload(file: File | undefined) {
    if (!file) return;
    const problem = photoProblem(file);
    if (problem) { setError(problem); return; }
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      await api("/api/v1/me/avatar/photo", { method: "POST", body: form });
      setSaved(await api<Avatar>("/api/v1/me/avatar"));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not send your picture. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto() {
    setBusy(true);
    setError(null);
    try {
      await api("/api/v1/me/avatar/photo", { method: "DELETE" });
      setSaved(await api<Avatar>("/api/v1/me/avatar"));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not remove your picture. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const a = await api<Avatar>("/api/v1/me/avatar", { method: "PUT", body: { character, item } });
      setSaved(a);
      setItem(a.item);
      setNote("Saved.");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not save your avatar. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!saved && !error) return null;
  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>{say.known(heading)}</h2>
      {newExtras.length > 0 && <p className="alert alert-success" role="status">{extraNews(newExtras, grade, say)}</p>}
      {photo
        /* eslint-disable-next-line @next/next/no-img-element */
        ? <img src={photo} alt={say("Your avatar, your own picture")} width={96} height={96} style={{ objectFit: "cover", borderRadius: 12 }} />
        : <CharacterAvatar character={character} item={item} size={96} />}
      {saved && (
        <>
          <fieldset className="practice-choices">
            <legend>{say("Character")}</legend>
            <div className="row">
              {CHARACTERS.map((c, i) => (
                <label key={c.name} className="check" title={say.known(c.name)}>
                  <input type="radio" name={id + "-c"} checked={character === i} onChange={() => { setCharacter(i); setNote(null); }} />
                  <span className="sr-only">{say.known(c.name)}</span>
                  <CharacterAvatar character={i} size={32} />
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="practice-choices">
            <legend>{say("Earned items (never bought)")}</legend>
            <label className="check">
              <input type="radio" name={id + "-i"} checked={item === null} onChange={() => { setItem(null); setNote(null); }} />
              <span>{say("No item")}</span>
            </label>
            {saved.items.map((i) => (
              <label key={i.key} className="check">
                <input type="radio" name={id + "-i"} checked={item === i.key} disabled={!i.unlocked}
                       onChange={() => { setItem(i.key); setNote(null); }} />
                <span>{lockedText(i, say)}</span>
              </label>
            ))}
          </fieldset>
          {/* The same choice as the list above (one item at a time), so the same radio group. */}
          {saved.prizes && (
            <fieldset className="practice-choices">
              <legend>{t("prizeItems")}</legend>
              <div className="prize-choices">
                {saved.prizes.map((p) => (
                  <label key={p.key} className="check">
                    <input type="radio" name={id + "-i"} checked={item === p.key} onChange={() => { setItem(p.key); setNote(null); }} />
                    <PrizeArt prizeKey={p.key} size={36} />
                    <span>{prizeName(p, t)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {saved.extras && (
            <fieldset className="practice-choices">
              <legend>{say("Earned with your class")}</legend>
              <div className="prize-choices">
                {saved.extras.map((extra) => (
                  <label key={extra.key} className="check extra-choice">
                    <input type="radio" name={id + "-i"} checked={item === extra.key} disabled={extra.earnedAt === null}
                           onChange={() => { setItem(extra.key); setNote(null); }} />
                    <CharacterAvatar character={character} item={extra.key} size={townStyle(grade) === "little" ? 72 : 48} />
                    <span><b>{say.known(extra.name)}</b><small>{extraLine(extra, grade, say)}</small></span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <p role="status" className="prize-note">
            {cannotWear(item, CHARACTERS[character].name) && t("prizeNoGlasses", { character: say.known(CHARACTERS[character].name) })}
          </p>
        </>
      )}
      {saved && (
        <div className="stack">
          <label htmlFor={id + "-p"}>{say("Use my own picture (a teacher has to approve it)")}</label>
          <input id={id + "-p"} type="file" accept="image/jpeg,image/png" disabled={busy}
                 onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
          {status && <p className="muted" role="status">{say.known(photoText(status))}</p>}
          {status && <button type="button" className="btn" disabled={busy} onClick={() => void removePhoto()}>{say("Remove my picture")}</button>}
        </div>
      )}
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {note && <div className="alert alert-success" role="status">{say.known(note)}</div>}
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={busy || !saved} onClick={() => void save()}>{say("Save my avatar")}</button>
      </div>
    </section>
  );
}
