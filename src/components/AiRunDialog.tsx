"use client";

import { PageLink } from "@/components/PageLink";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { AiRunDetail, forWhom, kindText, OUTCOME, PURPOSE, runChip, runStatusText, tokens, usd } from "@/lib/aiActivity";
import { when } from "@/lib/communication";
import { gradeLabel } from "@/lib/content";
import { useSay } from "@/lib/say";
import { LoadingState } from "@/components/ui/States";

const LETTERS = ["A", "B", "C", "D"];

/**
 * One AI Studio run in a native modal dialog: who asked, for whom, every draft with what became of it, and every call
 * to the AI. {@code path} is the admin's or the console's address of the run; only the console's answer has where the
 * request came from and the AI's replies (and opening it there is logged).
 */
export function AiRunDialog({ runId, path, onClose }: { runId: string; path: string; onClose: () => void }) {
  const say = useSay();
  const dialog = useRef<HTMLDialogElement>(null);
  const [detail, setDetail] = useState<AiRunDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const titleId = "ai-run-" + runId;

  useEffect(() => {
    dialog.current?.showModal();
    api<AiRunDetail>(path).then(setDetail)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not open this AI Studio run."));
  }, [path]);

  const run = detail?.run;
  return (
    <dialog ref={dialog} className="email-dialog ai-run-dialog" aria-labelledby={titleId} onClose={onClose}>
      <div className="stack">
        <h2 id={titleId} style={{ margin: 0, fontSize: 20, overflowWrap: "anywhere" }}>{run ? run.topic : say("AI Studio run")}</h2>
        {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
        {!detail && !error && <LoadingState label={say("Opening the run")} />}
        {run && detail && (
          <>
            <dl>
              <dt>{say("Asked by")}</dt>
              <dd>{run.requesterName ?? say("Someone")}{run.role && <span className="muted"> · {say.known(roleText(run.role))}</span>}
                {run.requesterEmail && <div className="muted" style={{ overflowWrap: "anywhere" }}>{run.requesterEmail}</div>}</dd>
              {run.schoolName && <><dt>{say("Workspace")}</dt><dd>{run.schoolName}</dd></>}
              <dt>{say("Made for")}</dt><dd>{say.known(forWhom(run))}</dd>
              <dt>{say("Asked on")}</dt><dd>{when(run.createdAt)}</dd>
              <dt>{say("Topic")}</dt><dd>{gradeLabel(run.grade, say)} · {run.subject}{kindText(run.kind) && " · " + say.known(kindText(run.kind))}</dd>
              {run.sourceKind && run.sourceKind !== "TOPIC" && (
                <><dt>{say("Drafted from")}</dt><dd>{run.sourceTitle ?? run.sourceKind}
                  {run.sourcePages ? <span className="muted"> · {run.sourceKind === "PHOTOS"
                    ? (run.sourcePages === 1 ? say("1 photo") : say("{n} photos", { n: run.sourcePages }))
                    : (run.sourcePages === 1 ? say("1 page") : say("{n} pages", { n: run.sourcePages }))}</span> : null}
                  {run.sourceUrl && <div><PageLink address={run.sourceUrl}>{run.sourceUrl}</PageLink></div>}
                  <div className="muted">{say(run.sourceUrl ? "Not kept: only its title, address and fingerprint are recorded." : "Not kept: only its title, size and fingerprint are recorded.")}</div></dd></>
              )}
              <dt>{say("Status")}</dt><dd><span className={runChip(run.status, run.kind)}>{say.known(runStatusText(run))}</span>
                {run.errorMessage && <div className="muted">{say.known(run.errorMessage)}</div>}</dd>
              {run.publishedQuizId && <><dt>{say("Published")}</dt><dd>{run.publishedAt ? when(run.publishedAt) : say("Yes")}</dd></>}
              {run.kind !== "SUMMARY" && <>
                <dt>{say("Drafts")}</dt>
                <dd>{run.requested != null && say("{n} asked for", { n: run.requested }) + " · "}{say("{n} written", { n: run.received })} · {say("{n} passed the checks", { n: run.passed })} · {say("{n} dropped", { n: run.dropped })}</dd>
              </>}
              <dt>{say("AI")}</dt>
              <dd>{run.mode === "SAMPLE" ? say("Sample mode (no AI called)") : run.model} · {run.calls === 1 ? say("1 call") : say("{n} calls", { n: run.calls })} · {say("{n} tokens", { n: tokens(run.inputTokens + run.outputTokens) })} · {usd(run.costUsd)}</dd>
              {run.device && <><dt>{say("Device")}</dt><dd>{run.device}</dd></>}
              {detail.origin && (
                <>
                  <dt>{say("Signed in with")}</dt><dd>{detail.origin.signInMethod ?? say("Not recorded")}</dd>
                  <dt>{say("IP address")}</dt><dd>{detail.origin.clientIp ?? say("Cleared after 90 days")}</dd>
                  <dt>{say("Browser")}</dt><dd style={{ overflowWrap: "anywhere" }}>{detail.origin.userAgent ?? say("Cleared after 90 days")}</dd>
                  <dt>{say("Session")}</dt><dd><code>{detail.origin.sessionHash ?? say("Not recorded")}</code></dd>
                </>
              )}
            </dl>

            {run.kind !== "SUMMARY" && <details open>
              <summary>{say("Drafts ({n})", { n: detail.drafts.length })}</summary>
              {detail.drafts.length === 0 && <p className="muted">{say("No drafts were stored.")}</p>}
              <ol className="ai-drafts">
                {detail.drafts.map((d, n) => (
                  <li key={d.position}>
                    {d.draft.passage && d.draft.passage.text !== detail.drafts[n - 1]?.draft.passage?.text && (
                      <div className="review-text">
                        {d.draft.passage.title && <strong><bdi>{d.draft.passage.title}</bdi></strong>}
                        <p className="passage-text"><bdi>{d.draft.passage.text}</bdi></p>
                      </div>
                    )}
                    <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "baseline" }}>
                      <strong style={{ overflowWrap: "anywhere" }}>{d.draft.question}</strong>
                      <span className={d.outcome === "DROPPED" || d.checkStatus !== "PASSED" ? "chip chip-danger"
                        : d.outcome === "REMOVED" ? "chip chip-warn" : "chip chip-ok"}>
                        {d.outcome ? say.known(OUTCOME[d.outcome]) : d.checkStatus === "PASSED" ? say("Passed the checks") : say("Dropped by a check")}
                      </span>
                    </div>
                    <ul className="ai-options">
                      {d.draft.options.map((o, i) => (
                        <li key={i}>{LETTERS[i]}) {o}{LETTERS[i] === d.draft.correctOption && <strong>{" "}{say("(the key)")}</strong>}</li>
                      ))}
                    </ul>
                    {d.checkDetail && <p className="hint" style={{ margin: 0 }}>{say.known(d.checkDetail)}</p>}
                    {d.finalQuestion && (
                      <p className="hint" style={{ margin: 0 }}>{say("Published as: “{text}”", { text: d.finalQuestion.text })}{d.finalQuestion.choices?.length > 0 && <> · {d.finalQuestion.choices.join(" / ")}</>}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </details>}

            <details>
              <summary>{say("Calls to the AI ({n})", { n: detail.calls.length })}</summary>
              <div className="table-scroll" tabIndex={0} role="region" aria-labelledby={titleId + "-calls"}>
                <table className="sticky-head">
                  <caption id={titleId + "-calls"} className="sr-only">{say("Calls to the AI, in order")}</caption>
                  <thead><tr><th>{say("When")}</th><th>{say("Call")}</th><th>{say("Result")}</th><th>{say("Asked / got")}</th><th>{say("Tokens in / out")}</th><th>{say("Cost")}</th><th>{say("Time")}</th></tr></thead>
                  <tbody>
                    {detail.calls.map((c, i) => (
                      <tr key={i}>
                        <td style={{ whiteSpace: "nowrap" }}>{when(c.calledAt)}</td>
                        <td>{say.known(PURPOSE[c.purpose]) ?? c.purpose}<div className="muted" style={{ fontSize: 12 }}>{c.answeredBy ?? c.model}</div></td>
                        <td>{c.status === "OK" ? say("Worked") : say("Failed")}{c.error && <div className="muted" style={{ fontSize: 12 }}>{say.known(c.error)}</div>}</td>
                        <td>{c.asked} / {c.returned}</td>
                        <td>{tokens(c.inputTokens)} / {tokens(c.outputTokens)}</td>
                        <td>{usd(c.costUsd)}</td>
                        <td>{(c.durationMs / 1000).toFixed(1)} s</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {detail.origin && detail.calls.map((c, i) => c.reply != null && (
                <details key={i} className="ai-reply">
                  <summary>{say("Reply {n}: {purpose}", { n: i + 1, purpose: say.known(PURPOSE[c.purpose]) ?? c.purpose })}{c.providerId && <> · <code>{c.providerId}</code></>}</summary>
                  <pre className="email-text">{JSON.stringify(c.reply, null, 2)}</pre>
                </details>
              ))}
            </details>
          </>
        )}
        <div className="row" style={{ gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
          <form method="dialog">
            <button type="submit" className="btn btn-primary" autoFocus>{say("Close")}</button>
          </form>
        </div>
      </div>
    </dialog>
  );
}

export function roleText(role: string): string {
  return role === "SCHOOL_ADMIN" ? "Admin" : role === "CONTENT_REVIEWER" ? "Content reviewer" : role === "TEACHER" ? "Teacher" : role;
}
