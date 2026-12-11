"use client";

import { useEffect, useId, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";

/** New gaps run N33: the signed-in teacher's opt-in weekly class-activity digest email, on or off. */
export default function NotificationsRoute() {
  const [on, setOn] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = useId();

  useEffect(() => {
    api<{ on: boolean }>("/api/v1/me/weekly-digest").then((w) => setOn(w.on))
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quizplayo could not load your email setting."));
  }, []);

  async function change(next: boolean) {
    setBusy(true);
    setError(null);
    try {
      const w = await api<{ on: boolean }>("/api/v1/me/weekly-digest", { method: "PUT", body: { on: next } });
      setOn(w.on);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quizplayo could not change this setting. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppFrame>
      <div className="stack">
        <PageHeader title="Email notifications" description="Choose which emails Quizplayo sends you." />
        <section className="card stack" aria-labelledby={id}>
          <h3 id={id}>Weekly class digest</h3>
          <label className="check">
            <input type="checkbox" checked={on === true} disabled={on === null || busy}
                   onChange={(e) => change(e.target.checked)} aria-describedby={id + "-hint"} />
            <span>Email me a weekly summary of my classes</span>
          </label>
          <p className="muted" id={id + "-hint"}>
            Every Monday, a short email with how many assignment attempts finished and how many students took part
            in each of your classes over the past week. Sent only when at least one class had activity.
          </p>
          {error && <div className="alert alert-danger" role="alert">{error}</div>}
        </section>
      </div>
    </AppFrame>
  );
}
