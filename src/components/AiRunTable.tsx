"use client";

import { roleText } from "@/components/AiRunDialog";
import { AiRun, forWhom, runChip, runStatusText, usd } from "@/lib/aiActivity";
import { when } from "@/lib/communication";
import { gradeLabel } from "@/lib/content";

/** The runs table, shared with the console's AI use tab ({@code school} adds its Workspace column). */
export function AiRunTable({ runs, onOpen, caption, school = false }: {
  runs: AiRun[];
  onOpen: (run: AiRun) => void;
  caption: string;
  school?: boolean;
}) {
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="ai-runs-caption">
      <table className="sticky-head adm-table">
        <caption id="ai-runs-caption" className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">When</th><th scope="col">Who</th>{school && <th scope="col">Workspace</th>}<th scope="col">Topic</th>
            <th scope="col">For</th><th scope="col">Questions</th><th scope="col">Status</th><th scope="col" className="num">Cost</th>
            <th scope="col"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {runs.map((r) => (
            <tr key={r.runId}>
              <td className="adm-nowrap">{when(r.createdAt)}</td>
              <td className="adm-break">
                {r.requesterName ?? "Someone"}
                {r.role && <div className="muted adm-sub">{roleText(r.role)}{r.requesterEmail && <> · {r.requesterEmail}</>}</div>}
              </td>
              {school && <td>{r.schoolName ?? <span className="muted">None</span>}</td>}
              <td className="adm-break">
                {r.topic}
                <div className="muted adm-sub">{gradeLabel(r.grade)} · {r.subject}</div>
              </td>
              <td>{forWhom(r).replace(/^For /, "")}</td>
              <td>{r.kind === "SUMMARY" ? <span className="muted">A summary, no questions</span> : <>{r.passed} of {r.received} passed</>}</td>
              <td><span className={runChip(r.status, r.kind)}>{runStatusText(r)}</span></td>
              <td className="num">{r.mode === "SAMPLE" ? <span className="muted">Sample</span> : usd(r.costUsd)}</td>
              <td>
                <button type="button" className="btn btn-light btn-sm" onClick={() => onOpen(r)}>
                  Open<span className="sr-only"> the request on {r.topic}</span>
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
