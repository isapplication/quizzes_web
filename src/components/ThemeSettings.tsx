"use client";

import { useEffect, useState } from "react";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { api, ApiError } from "@/lib/api";
import { THEME_CHOICES, type ThemeId } from "@/theme/themes";

interface Settings {
  theme: string;
  effectiveTheme: string;
  autoRevertDate: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
}

/** Platform console → Settings: the seasonal site theme (Product, Christmas, Halloween) and its auto-revert date. */
export function ThemeSettings({ onError, onNotice }: {
  onError: (m: string | null) => void;
  onNotice: (m: string | null) => void;
}) {
  const [saved, setSaved] = useState<Settings | null>(null);
  const [theme, setTheme] = useState<ThemeId>("product");
  const [autoRevertDate, setAutoRevertDate] = useState("");
  const [busy, setBusy] = useState(false);

  function fill(s: Settings) {
    setSaved(s);
    setTheme((s.theme.toLowerCase() as ThemeId) ?? "product");
    setAutoRevertDate(s.autoRevertDate ?? "");
  }

  useEffect(() => {
    api<Settings>("/api/v1/platform/settings/theme")
      .then(fill)
      .catch((e: unknown) => onError(e instanceof ApiError ? e.message : "IS Quiz could not load the settings."));
  }, [onError]);

  async function save() {
    setBusy(true);
    onError(null);
    onNotice(null);
    try {
      const s = await api<Settings>("/api/v1/platform/settings/theme", {
        method: "PUT",
        body: { theme: theme.toUpperCase(), autoRevertDate: autoRevertDate.trim() || null },
      });
      fill(s);
      onNotice("Saved. Every IS Quiz server uses the new theme within 10 seconds.");
    } catch (e) {
      onError(e instanceof ApiError ? e.message : "IS Quiz could not save the settings. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!saved) return null;

  const changedFromProduct = theme !== "product";

  return (
    <div className="stack con-narrow">
    <section className="card stack" aria-labelledby="theme-title">
      <div className="con-split">
        <div>
          <h2 id="theme-title">Site theme</h2>
          <p className="muted">
            A seasonal look for the whole product: the app chrome and every live game, host and student screen.
            Product is today&apos;s look; Christmas and Halloween add a palette shift and playful decoration on top.
          </p>
        </div>
        <span className={changedFromProduct ? "chip chip-ok" : "chip"}>
          {saved.effectiveTheme.charAt(0).toUpperCase() + saved.effectiveTheme.slice(1)}
        </span>
      </div>

      <div className="form-grid">
        <FloatingSelect id="theme-pick" label="Theme" value={theme}
                        onChange={(e) => setTheme(e.target.value as ThemeId)}>
          {THEME_CHOICES.map((t) => (
            <option key={t.id} value={t.id}>{t.label}</option>
          ))}
        </FloatingSelect>
        <FloatingInput id="theme-revert" label="Auto-revert on (optional)" type="date" floated
                       value={autoRevertDate} onChange={(e) => setAutoRevertDate(e.target.value)} />
      </div>
      {autoRevertDate && (
        <p className="hint">On and after {autoRevertDate}, the site reads as Product again, even if this still says
          otherwise &mdash; no one needs to change it back by hand.</p>
      )}

      <div className="row">
        <button className="btn btn-primary" type="button" onClick={save} disabled={busy}>
          {busy ? "Saving…" : "Save settings"}
        </button>
        <span className="muted">
          {saved.updatedAt ? `Last changed ${new Date(saved.updatedAt).toLocaleString()} by ${saved.updatedBy ?? "—"}` : ""}
        </span>
      </div>
    </section>
    </div>
  );
}
