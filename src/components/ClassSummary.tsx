"use client";

import { pageTag } from "@/lib/pageTag";
import { Copy, Sparkles } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { ClassSummaryView, summaryText, withQuery } from "@/lib/reports";
import { aiEnabled } from "@/lib/aiSettings";
import { AiOffNotice, useAiStatus } from "@/components/AiOffNotice";
import { useSay } from "@/lib/say";
import { LoadingState } from "@/components/ui/States";

/**
 * "Write a summary" on a class report (wave3-plan.md, 3g, W52): AI writes about 150 words (what went well, what to
 * revisit, three next steps) from the class's totals and question texts only, never a student's name or answer. It is a
 * draft the teacher reads, copies or writes again; each one runs on the school's own AI key and counts towards its monthly
 * limit, if it has one. The newest one for the class and days comes back without another AI call. While the school
 * hasn't set up AI, "Write a summary" is off and the notice says why.
 */
export function ClassSummary({ classCode, query }: { classCode: string; query: string }) {
  const say = useSay();
  const id = useId();
  const status = useAiStatus();
  const off = !aiEnabled(status);
  const [summary, setSummary] = useState<ClassSummaryView | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastMessage = useRef("");
  const path = withQuery("/api/v1/reports/classes/" + encodeURIComponent(classCode) + "/summary", query);

  useEffect(() => {
    let live = true;
    setSummary(null);
    setLoaded(false);
    setError(null);
    api<ClassSummaryView | undefined>(path)
      .then((s) => { if (live) setSummary(s ?? null); })
      .catch(() => undefined)   // no saved summary to show: the button still works
      .finally(() => { if (live) setLoaded(true); });
    return () => { live = false; };
  }, [path]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  async function write() {
    setBusy(true);
    setError(null);
    try {
      setSummary(await api<ClassSummaryView>(path, { method: "POST" }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not write the summary. Please try again.");
    }
    setBusy(false);
  }

  /** Copies the summary; the message beside the button is also the live region, so everyone hears the same result. */
  async function copy() {
    if (!summary) return;
    let message: string;
    try {
      await navigator.clipboard.writeText(summaryText(summary));
      message = "Copied";
    } catch {
      message = "Copy failed: select the text and copy it instead";
    }
    if (message === lastMessage.current) message += " ";   // a repeat is still announced
    lastMessage.current = message;
    if (timer.current) clearTimeout(timer.current);
    setCopied("");
    requestAnimationFrame(() => setCopied(message));
    timer.current = setTimeout(() => setCopied(""), 2500);
  }

  return (
    <section className="card stack class-summary" aria-labelledby={id + "-title"} aria-busy={busy}>
      <div className="row class-summary-head">
        <h2 id={id + "-title"}>{say("Summary")}</h2>
        {summary && <span className="chip chip-warn">{say("Draft: read before sharing")}</span>}
      </div>
      <p className="muted" id={id + "-note"}>{say("AI writes it from the class's totals and question texts only, never a student's name or answer. Read it before you share it. Each summary uses your school's AI provider and counts towards its monthly limit, if one is set.")}</p>
      {off && status && <AiOffNotice status={status} />}
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {busy && <LoadingState rows={3} label={say("Writing the summary")} />}
      {summary && !busy && (
        <div className="stack class-summary-body">
          <div>
            <h3>{say("What went well")}</h3>
            <p>{say.known(summary.wentWell)}</p>
          </div>
          <div>
            <h3>{say("What to revisit")}</h3>
            <p>{say.known(summary.revisit)}</p>
          </div>
          <div>
            <h3>{say("Next steps")}</h3>
            <ol>{summary.nextSteps.map((step, i) => <li key={i}>{say.known(step)}</li>)}</ol>
          </div>
          <p className="muted class-summary-meta">{say("Written {writtenAt}", { writtenAt: new Date(summary.writtenAt).toLocaleString(pageTag()) })}
            {summary.mode === "SAMPLE" ? " " + say("· sample mode: put together from the numbers, no AI called") : ""}
          </p>
        </div>
      )}
      <div className="row class-summary-actions">
        <button type="button" className={summary ? "btn btn-light" : "btn btn-primary"} onClick={write}
                disabled={busy || !loaded || off} aria-describedby={id + "-note"}>
          <Sparkles aria-hidden="true" />{busy ? say("Writing…") : summary ? say("Write again") : say("Write a summary")}
        </button>
        {summary && !busy && (
          <span className="copy-with-status">
            <button type="button" className="btn btn-light" onClick={copy}><Copy aria-hidden="true" />{say("Copy")}</button>
            <span className="muted copy-status" role="status">{say.known(copied)}</span>
          </span>
        )}
      </div>
    </section>
  );
}
