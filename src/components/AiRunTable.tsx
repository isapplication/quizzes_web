"use client";

import { roleText } from "@/components/AiRunDialog";
import { AiRun, forWhom, runChip, runStatusText, usd } from "@/lib/aiActivity";
import { when } from "@/lib/communication";
import { useSay } from "@/lib/say";
import { gradeLabel } from "@/lib/content";

/** The runs table, shared with the console's AI use tab ({@code school} adds its Workspace column). */
export function AiRunTable({ runs, onOpen, caption, school = false }: {
  runs: AiRun[];
  onOpen: (run: AiRun) => void;
  caption: string;
  school?: boolean;
}) {
  const say = useSay();
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="ai-runs-caption">
      <table className="sticky-head adm-table">
        <caption id="ai-runs-caption" className="sr-only">{say.known(caption)}</caption>
        <thead>
          <tr>
            <th scope="col">{say("When")}</th><th scope="col">{say("Who")}</th>{school && <th scope="col">{say("Workspace")}</th>}<th scope="col">{say("Topic")}</th>
            <th scope="col">{say("For")}</th><th scope="col">{say("Questions")}</th><th scope="col">{say("Status")}</th><th scope="col" className="num">{say("Cost")}</th>
            <th scope="col"><span className="sr-only">{say("Actions")}</span></th>
          </tr>
        </thead>
        <tbody>
          {runs.map((r) => (
            <tr key={r.runId}>
              <td className="adm-nowrap">{when(r.createdAt)}</td>
              <td className="adm-break">
                {r.requesterName ?? say("Someone")}
                {r.role && <div className="muted adm-sub">{say.known(roleText(r.role))}{r.requesterEmail && <> · {r.requesterEmail}</>}</div>}
              </td>
              {school && <td>{r.schoolName ?? <span className="muted">{say("None")}</span>}</td>}
              <td className="adm-break">
                {r.topic}
                <div className="muted adm-sub">{gradeLabel(r.grade, say)} · {r.subject}</div>
              </td>
              <td>{r.onBehalfKind === "CLASS" ? say("Batch: {batch}", { batch: r.onBehalfName ?? "" }) : say("The whole workspace")}</td>
              <td>{r.kind === "SUMMARY" ? <span className="muted">{say("A summary, no questions")}</span> : <>{say("{n} of {m} passed", { n: r.passed, m: r.received })}</>}</td>
              <td><span className={runChip(r.status, r.kind)}>{say.known(runStatusText(r))}</span></td>
              <td className="num">{r.mode === "SAMPLE" ? <span className="muted">{say("Sample")}</span> : usd(r.costUsd)}</td>
              <td>
                <button type="button" className="btn btn-light btn-sm" onClick={() => onOpen(r)}>{say("Open")}<span className="sr-only">{" "}{say("the request on {topic}", { topic: r.topic })}</span>
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
