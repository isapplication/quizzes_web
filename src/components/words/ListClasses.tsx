"use client";

import { useState } from "react";
import { toast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { useSay } from "@/lib/say";
import { WORD_LISTS, type WordListDetail } from "@/lib/wordLists";

const givenIn = (list: WordListDetail) => new Set(list.classes.filter((c) => c.given).map((c) => c.classGroupId));

/** The Classes tab: who practises this list. */
export function ListClasses({ list, onSaved }: { list: WordListDetail; onSaved: (list: WordListDetail) => void }) {
  const say = useSay();
  const [chosen, setChosen] = useState(() => givenIn(list));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (list.classes.length === 0) {
    return <p className="card">{say("You have no classes yet. Your school's admin can add you to one.")}</p>;
  }

  function choose(classGroupId: string, on: boolean) {
    const next = new Set(chosen);
    if (on) next.add(classGroupId);
    else next.delete(classGroupId);
    setChosen(next);
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const saved = await api<WordListDetail>(WORD_LISTS + "/" + list.wordListId + "/classes", { method: "PUT", body: { classGroupIds: [...chosen] } });
      // What an admin gave stays given, so its tick comes back.
      setChosen(givenIn(saved));
      onSaved(saved);
      toast(say("The classes are saved."));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not save the classes. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="card stack">
      <fieldset className="wl-classes" disabled={!list.canEdit}>
        <legend>{say("Give this list to")}</legend>
        {list.classes.map((c) => (
          <label key={c.classGroupId} className="check">
            <input type="checkbox" checked={chosen.has(c.classGroupId)} disabled={c.tooYoung && !c.given}
                   onChange={(e) => choose(c.classGroupId, e.target.checked)} />
            <span>
              <strong>{c.code}</strong> <span className="muted">{c.name}</span>
              {c.tooYoung && <span className="hint" style={{ display: "block" }}>{say("Word lists are for grade 3 and up for now.")}</span>}
            </span>
          </label>
        ))}
      </fieldset>
      <p className="muted">{say("Students find it on their home page under “Words to practise”. Taking it back keeps what they have learned.")}</p>
      {error && <p className="alert alert-danger" role="alert">{say.known(error)}</p>}
      {list.canEdit && <div><button type="button" className="btn btn-primary" disabled={saving} onClick={() => void save()}>{saving ? say("Saving…") : say("Save")}</button></div>}
    </div>
  );
}
