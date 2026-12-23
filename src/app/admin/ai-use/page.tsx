"use client";

import { useCallback, useEffect, useState } from "react";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { Sparkles } from "lucide-react";
import { AppFrame } from "@/components/AppFrame";
import { AiRunDialog } from "@/components/AiRunDialog";
import { AiRunTable } from "@/components/AiRunTable";
import { api, ApiError } from "@/lib/api";
import { AiRun, RUN_STATUS, RunStatus, SchoolPage, usd } from "@/lib/aiActivity";
import { isSchoolAdmin, useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
import { EmptyState, LoadingState, PageHeader } from "@/components/ui/States";

export default function AiUsePage() {
  return (
    <AppFrame wide>
      <AiUse />
    </AppFrame>
  );
}

/** The school admin's view of AI Studio: who used it, for which class, and what became of the drafts. */
function AiUse() {
  const say = useSay();
  const me = useMe();
  const [person, setPerson] = useState("");
  const [status, setStatus] = useState<"" | RunStatus>("");
  const [page, setPage] = useState<SchoolPage | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [open, setOpen] = useState<AiRun | null>(null);
  const [error, setError] = useState<string | null>(null);

  const query = useCallback((before?: string) => {
    const u = new URLSearchParams();
    if (person) u.set("person", person);
    if (status) u.set("status", status);
    if (before) u.set("before", before);
    return "/api/v1/admin/ai-activity?" + u.toString();
  }, [person, status]);

  useEffect(() => {
    if (!isSchoolAdmin(me)) return;
    setPage(null);
    setError(null);
    api<SchoolPage>(query()).then(setPage)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load AI use."));
  }, [me, query]);

  if (!isSchoolAdmin(me)) {
    return <div className="alert alert-danger">{say("AI use is for your school's IS Quiz admins.")}</div>;
  }

  async function more() {
    if (!page || page.runs.length === 0) return;
    setLoadingMore(true);
    try {
      const r = await api<SchoolPage>(query(page.runs[page.runs.length - 1].createdAt));
      setPage({ ...r, runs: [...page.runs, ...r.runs] });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not load more runs.");
    }
    setLoadingMore(false);
  }

  return (
    <div className="stack">
      <PageHeader title={say("AI use")}
                  description={say("Every AI Studio request in your workspace: who asked, for which class, what the AI wrote and what they kept.")} />
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}

      {page && (
        <div className="report-cards" role="group" aria-label={say("The last 30 days")}>
          <div className="card"><span className="muted">{say("Requests, last 30 days")}</span><strong className="num">{page.last30Days.runs}</strong></div>
          <div className="card"><span className="muted">{say("Published as quizzes")}</span><strong className="num">{page.last30Days.published}</strong></div>
          <div className="card"><span className="muted">{say("Questions that passed the checks")}</span><strong className="num">{page.last30Days.questionsPassed}</strong></div>
          <div className="card"><span className="muted">{say("AI cost, last 30 days")}</span><strong className="num">{usd(page.last30Days.costUsd)}</strong></div>
        </div>
      )}

      <form className="report-filters" aria-label={say("Filter the requests")} onSubmit={(e) => e.preventDefault()}>
        <FloatingSelect id="ai-person" label={say("Person")} value={person} onChange={(e) => setPerson(e.target.value)}>
          <option value="">{say("Everyone")}</option>
          {page?.people.map((p) => <option key={p.userId} value={p.userId}>{p.name}</option>)}
        </FloatingSelect>
        <FloatingSelect id="ai-status" label={say("Status")} value={status}
                        onChange={(e) => setStatus(e.target.value as "" | RunStatus)}>
          <option value="">{say("Any status")}</option>
          {(Object.keys(RUN_STATUS) as RunStatus[]).map((s) => <option key={s} value={s}>{say.known(RUN_STATUS[s])}</option>)}
        </FloatingSelect>
      </form>

      {!page && !error && <LoadingState rows={4} label={say("Loading AI use")} />}
      {page && page.runs.length === 0 && (
        <EmptyState icon={Sparkles} title={person || status ? say("No requests match") : say("Nobody has used AI Studio yet")}>
          {person || status ? say("Try another person or status.") : say("When a teacher asks AI Studio for questions, it shows here.")}
        </EmptyState>
      )}
      {page && page.runs.length > 0 && <AiRunTable runs={page.runs} onOpen={setOpen} caption={say("AI Studio requests in your workspace, newest first")} />}
      {page?.more && (
        <div className="row">
          <button type="button" className="btn btn-light" onClick={more} disabled={loadingMore}>
            {loadingMore ? say("Loading…") : say("Show older requests")}
          </button>
        </div>
      )}
      {open && <AiRunDialog runId={open.runId} path={"/api/v1/admin/ai-activity/" + open.runId} onClose={() => setOpen(null)} />}
    </div>
  );
}
