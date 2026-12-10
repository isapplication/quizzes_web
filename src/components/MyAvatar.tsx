"use client";

import { useEffect, useId, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Avatar, lockedText } from "@/lib/avatarItems";
import { CHARACTERS } from "@/lib/characters";
import { CharacterAvatar } from "@/components/live/CharacterAvatar";

/**
 * Gap 37: "My avatar" on a student's home: pick a character and wear one item earned by learning (level, skills mastered, goals
 * reached). Items are never bought. Locked items say how to earn them.
 */
export function MyAvatar() {
  const id = useId();
  const [saved, setSaved] = useState<Avatar | null>(null);
  const [character, setCharacter] = useState(0);
  const [item, setItem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    api<Avatar>("/api/v1/me/avatar").then((a) => { setSaved(a); setCharacter(a.character); setItem(a.item); })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quizplayo could not load your avatar."));
  }, []);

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
      setError(e instanceof ApiError ? e.message : "Quizplayo could not save your avatar. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!saved && !error) return null;
  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>My avatar</h2>
      <CharacterAvatar character={character} item={item} size={96} />
      {saved && (
        <>
          <fieldset className="practice-choices">
            <legend>Character</legend>
            <div className="row">
              {CHARACTERS.map((c, i) => (
                <label key={c.name} className="check" title={c.name}>
                  <input type="radio" name={id + "-c"} checked={character === i} onChange={() => { setCharacter(i); setNote(null); }} />
                  <span className="sr-only">{c.name}</span>
                  <CharacterAvatar character={i} size={32} />
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="practice-choices">
            <legend>Earned items (never bought)</legend>
            <label className="check">
              <input type="radio" name={id + "-i"} checked={item === null} onChange={() => { setItem(null); setNote(null); }} />
              <span>No item</span>
            </label>
            {saved.items.map((i) => (
              <label key={i.key} className="check">
                <input type="radio" name={id + "-i"} checked={item === i.key} disabled={!i.unlocked}
                       onChange={() => { setItem(i.key); setNote(null); }} />
                <span>{lockedText(i)}</span>
              </label>
            ))}
          </fieldset>
        </>
      )}
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {note && <div className="alert alert-success" role="status">{note}</div>}
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={busy || !saved} onClick={() => void save()}>Save my avatar</button>
      </div>
    </section>
  );
}
