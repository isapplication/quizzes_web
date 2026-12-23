"use client";

import { pageTag } from "@/lib/pageTag";
import { useEffect, useId, useRef, useState } from "react";
import { useSay } from "@/lib/say";
import { api, ApiError } from "@/lib/api";

/** One saved version of a quiz, as the API lists it (New gaps run N37). */
interface QuizVersion {
  versionId: string;
  versionNo: number;
  status: "DRAFT" | "PUBLISHED" | "SUPERSEDED";
  publishedAt: string | null;
}

/**
 * New gaps run N37: a quiz's version history in a native modal dialog — every saved version, newest first.
 * Restoring one copies its questions onto the draft, which {@code onRestored} then reloads; the old versions
 * themselves are untouched, so restoring is never destructive. Mount it to open it; it calls {@code onClose}
 * however it is closed.
 */
export function QuizVersionHistory({ quizId, onClose, onRestored }: {
  quizId: string;
  onClose: () => void;
  onRestored: () => void;
}) {
  const say = useSay();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [versions, setVersions] = useState<QuizVersion[] | null>(null);
  const [restoring, setRestoring] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  useEffect(() => {
    api<QuizVersion[]>("/api/v1/content/quizzes/" + quizId + "/versions")
      .then(setVersions)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load this quiz's version history."));
  }, [quizId]);

  async function restore(v: QuizVersion) {
    setRestoring(v.versionId);
    setError(null);
    try {
      await api("/api/v1/content/quizzes/" + quizId + "/versions/restore", { method: "POST", body: { versionId: v.versionId } });
      onRestored();
      dialog.current?.close();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not restore this version. Try again.");
      setRestoring(null);
    }
  }

  return (
    <dialog ref={dialog} className="email-dialog" aria-labelledby={titleId} onClose={onClose}
            {...({ closedby: "any" } as Record<string, string>)}>
      <div className="stack">
        <h2 id={titleId} style={{ margin: 0 }}>{say("Version history")}</h2>
        <p className="muted" style={{ margin: 0 }}>{say("Every saved version of this quiz. Restoring one copies its questions onto your draft to review and publish again; it does not change or delete any other version.")}</p>
        {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
        {!versions && !error && <p className="muted">{say("Loading the versions…")}</p>}
        {versions && versions.length === 0 && <p className="muted">{say("This quiz has no saved versions yet.")}</p>}
        {versions && versions.length > 0 && (
          <ul className="stack" style={{ margin: 0, padding: 0, listStyle: "none", gap: 8 }}>
            {versions.map((v) => (
              <li key={v.versionId} className="card row" style={{ justifyContent: "space-between", alignItems: "center" }}>
                <span>{say("Version {versionNo}", { versionNo: v.versionNo })}{" "}
                  <span className={"chip " + (v.status === "PUBLISHED" ? "chip-success" : "chip")}>
                    {v.status === "PUBLISHED" ? say("Published") : v.status === "SUPERSEDED" ? say("Superseded") : say("Draft")}
                  </span>
                  {v.publishedAt && <span className="muted"> · {new Date(v.publishedAt).toLocaleDateString(pageTag())}</span>}
                </span>
                <button type="button" className="btn btn-light" disabled={restoring !== null} onClick={() => restore(v)}>
                  {restoring === v.versionId ? say("Restoring…") : say("Restore")}
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="row" style={{ justifyContent: "flex-end" }}>
          <form method="dialog">
            <button type="submit" className="btn btn-light" autoFocus>{say("Close")}</button>
          </form>
        </div>
      </div>
    </dialog>
  );
}
