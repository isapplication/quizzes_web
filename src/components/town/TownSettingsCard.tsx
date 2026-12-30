"use client";

import { useState } from "react";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { api, ApiError } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { hasVotes, type Town, type TownSettings, townStyle } from "@/lib/classTown";
import type { Scene } from "@/lib/classWorld";
import { useSay } from "@/lib/say";

/**
 * The teacher's switches for a class's town, each saved by itself as it is changed, and starting the town again. While one is
 * saved the others stay focusable and wait, so a keyboard user keeps their place.
 */
export function TownSettingsCard({ code, town, onSaved }: { code: string; town: Town; onSaved: (scene: Scene, news: string) => void }) {
  const say = useSay();
  const [confirm, confirmDialog] = useConfirm();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const address = "/api/v1/reports/classes/" + encodeURIComponent(code) + "/world/town";
  const switches: { key: keyof TownSettings; label: string }[] = [
    { key: "shown", label: say("Show {town} to this class", { town: BRAND.town }) },
    ...(hasVotes(town) ? [{ key: "votes" as const, label: say("Let the class vote") }] : []),
    ...(townStyle(town.grade) === "middle" ? [{ key: "place" as const, label: say("Show our place among other towns on this page") }] : []),
    { key: "seasons", label: say("Change with the seasons") },
  ];

  async function save(request: () => Promise<Scene>, news: string) {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      onSaved(await request(), news);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not save the town settings.");
    } finally {
      setSaving(false);
    }
  }

  async function startAgain() {
    const sure = await confirm({
      title: "Start a new town?", danger: true, confirmLabel: "Start a new town", cancelLabel: "Keep this town",
      message: say("Every building and everything in the square goes, and only answers from now on count. Reports and marks do not change. You can't undo this."),
    });
    if (sure) await save(() => api<Scene>(address + "/new", { method: "POST", body: {} }), say("The new town has started."));
  }

  return (
    <section className="card stack" aria-labelledby="town-settings-title">
      <h2 id="town-settings-title">{say("Town settings")}</h2>
      <div className="town-switches">
        {switches.map(({ key, label }) => (
          <label key={key}>
            <input type="checkbox" checked={town.settings[key]} aria-disabled={saving}
                   onChange={(e) => void save(() => api<Scene>(address, { method: "PUT", body: { [key]: e.target.checked } }), say("Saved."))} />
            {label}
          </label>
        ))}
      </div>
      <p className="muted">{say("For a new year or a new class, start again from empty plots.")}</p>
      <button type="button" className="btn btn-light" aria-disabled={saving} onClick={() => void startAgain()}>{say("Start a new town")}</button>
      {error && <p className="field-error" role="alert">{say.known(error)}</p>}
      {confirmDialog}
    </section>
  );
}
