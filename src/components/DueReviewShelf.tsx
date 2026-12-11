"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { DueShelf, SHELF_RULE, shelfLine } from "@/lib/reviewShelf";
import type { PracticeMade } from "@/lib/standardSets";

/**
 * Part run P18: "Due for review" on a student's home. Nothing is sent to the student: the shelf only shows how many of
 * their questions have come due again, and makes their own review of them (up to 10) when they choose to.
 */
/** {@code heading}: Part run P23 phase 2, this card's own title translated for the student's chosen language. */
export function DueReviewShelf({ heading = "Due for review" }: { heading?: string } = {}) {
  const id = useId();
  const router = useRouter();
  const [shelf, setShelf] = useState<DueShelf | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<DueShelf>("/api/v1/me/review").then(setShelf).catch(() => setShelf(null));
  }, []);

  const line = shelf ? shelfLine(shelf) : null;
  if (!line) return null;

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const made = await api<PracticeMade>("/api/v1/me/review", { method: "POST" });
      router.push("/a/" + encodeURIComponent(made.code));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Quizplayo could not start your review. Try again.");
      setBusy(false);
    }
  }

  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>{heading}</h2>
      <p>{line}</p>
      <p className="muted">{SHELF_RULE}</p>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <div><button type="button" className="btn btn-primary" onClick={start} disabled={busy}>{busy ? "Starting…" : "Review now"}</button></div>
    </section>
  );
}
