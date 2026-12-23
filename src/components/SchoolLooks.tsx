"use client";

import { useCallback, useEffect, useState } from "react";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { api, ApiError } from "@/lib/api";
import type { JoinLook } from "@/lib/me";
import { THEME_CHOICES } from "@/theme/themes";

/** Null in either follows the platform's choice. */
interface SchoolLook {
  schoolId: string;
  name: string;
  theme: string | null;
  joinLook: JoinLook | null;
}

interface School { id: string; name: string }

const PATH = "/api/v1/platform/settings/school-looks";

/** Platform console, Settings: the schools that look different from everyone else. */
export function SchoolLooks({ onError, onNotice }: { onError: (m: string | null) => void; onNotice: (m: string | null) => void }) {
  const [looks, setLooks] = useState<SchoolLook[] | null>(null);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<School[]>([]);
  const [busy, setBusy] = useState(false);

  const fail = useCallback((e: unknown, fallback: string) => onError(e instanceof ApiError ? e.message : fallback), [onError]);

  useEffect(() => {
    api<SchoolLook[]>(PATH).then(setLooks).catch((e: unknown) => fail(e, "IS Quiz could not load the schools that look different."));
  }, [fail]);

  useEffect(() => {
    const words = query.trim();
    if (words.length < 2) {
      setFound([]);
      return;
    }
    let late = false;
    const wait = setTimeout(() => {
      api<School[]>("/api/v1/platform/workspaces?q=" + encodeURIComponent(words))
        .then((schools) => { if (!late) setFound(schools.slice(0, 8)); })
        .catch((e: unknown) => { if (!late) fail(e, "IS Quiz could not search the schools."); });
    }, 250);
    return () => {
      late = true;
      clearTimeout(wait);
    };
  }, [query, fail]);

  async function save(look: SchoolLook, theme: string | null, joinLook: string | null) {
    setBusy(true);
    onError(null);
    onNotice(null);
    try {
      setLooks(await api<SchoolLook[]>(`${PATH}/${look.schoolId}`, { method: "PUT", body: { theme, joinLook } }));
      onNotice(theme || joinLook ? `Saved for ${look.name}.` : `${look.name} looks like every other school again.`);
    } catch (e) {
      fail(e, "IS Quiz could not save this school's look. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  /** Listed here at once, and stored once something is picked for it. */
  function add(school: School) {
    setLooks((cur) => [...(cur ?? []), { schoolId: school.id, name: school.name, theme: null, joinLook: null }]);
    setQuery("");
  }

  if (!looks) return null;
  const listed = new Set(looks.map((l) => l.schoolId));
  const choices = found.filter((s) => !listed.has(s.id));

  return (
    <section className="card stack" aria-labelledby="school-looks-title">
      <div>
        <h2 id="school-looks-title">Schools that look different</h2>
        <p className="muted">Every other school follows the choices above. Changes here are saved as you pick them.</p>
      </div>
      {looks.length === 0 && <p>No school is different right now.</p>}
      <ul className="school-looks">
        {looks.map((l) => (
          <li key={l.schoolId}>
            <strong>{l.name}</strong>
            <FloatingSelect id={"school-theme-" + l.schoolId} label="Theme" value={l.theme ?? ""} disabled={busy}
                            onChange={(e) => save(l, e.target.value || null, l.joinLook)}>
              <option value="">Same as every school</option>
              {THEME_CHOICES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </FloatingSelect>
            <FloatingSelect id={"school-join-" + l.schoolId} label="Join page" value={l.joinLook ?? ""} disabled={busy}
                            onChange={(e) => save(l, l.theme, e.target.value || null)}>
              <option value="">Same as every school</option>
              <option value="SIDE_PANEL">Side panel</option>
              <option value="CENTRE_STAGE">Centre stage</option>
            </FloatingSelect>
            <button type="button" className="btn" disabled={busy} onClick={() => save(l, null, null)}>
              Remove<span className="sr-only"> {l.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="school-looks-find">
        <FloatingInput id="school-looks-q" label="Find a school to make different" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div role="status">
          {query.trim().length >= 2 && choices.length === 0 && <p className="hint">No other school matches.</p>}
        </div>
        {choices.length > 0 && (
          <ul className="school-looks-found">
            {choices.map((s) => <li key={s.id}><button type="button" className="btn" onClick={() => add(s)}>Add {s.name}</button></li>)}
          </ul>
        )}
      </div>
    </section>
  );
}
