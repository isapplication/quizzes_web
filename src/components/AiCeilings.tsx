"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { money } from "@/lib/aiStudio";
import { schoolStatus } from "@/lib/school";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { type AiUsageRow, limitText, providerModelText } from "@/lib/aiSettings";

/**
 * Platform console → AI (byok-ai-contract.md, section 3): read-only. Each workspace pays for its own AI with its own
 * provider key, so Quizplayo sets no ceiling: this shows each workspace's provider and model (or that it hasn't set up
 * AI), its own monthly limit, what it spent this month (UTC) on its key, and its runs. A key is never shown.
 */
export function AiCeilings({ onError }: { onError: (m: string | null) => void }) {
  const id = useId();
  const [rows, setRows] = useState<AiUsageRow[] | null>(null);
  const [query, setQuery] = useState("");

  const load = useCallback(async (q: string) => {
    try {
      setRows(await api<AiUsageRow[]>("/api/v1/platform/ai/ceilings" + (q.trim() ? "?q=" + encodeURIComponent(q.trim()) : "")));
    } catch (e) {
      onError(e instanceof ApiError ? e.message : "The workspaces' AI use could not be loaded.");
    }
  }, [onError]);

  useEffect(() => {
    const t = setTimeout(() => load(query), 300);
    return () => clearTimeout(t);
  }, [query, load]);

  return (
    <section className="card stack" aria-labelledby={id + "-h"}>
      <h2 id={id + "-h"}>AI by workspace</h2>
      <p className="muted">
        Each workspace uses its own AI provider key, set by its admin in AI settings, and pays its provider directly.
        This month (UTC): its provider and model, its own monthly limit, and what it has spent on its key.
      </p>
      <div className="field con-find-field">
        <label htmlFor={id + "-q"}>Find a workspace</label>
        <input id={id + "-q"} type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
      </div>
      {rows === null ? <LoadingState rows={3} label="Loading the workspaces' AI use" /> : rows.length === 0 ? (
        <EmptyState title="No workspaces match">Try another name.</EmptyState>
      ) : (
        <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby={id + "-caption"}>
          <table>
            <caption id={id + "-caption"} className="sr-only">Workspaces, their AI provider, monthly limit and AI spend this month</caption>
            <thead>
              <tr>
                <th scope="col">Workspace</th><th scope="col">Status</th><th scope="col">Provider · model</th>
                <th scope="col" className="num">Own monthly limit</th><th scope="col" className="num">Spent this month</th>
                <th scope="col" className="num">Runs</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const st = schoolStatus(r.status);
                return (
                  <tr key={r.id}>
                    <th scope="row">{r.name}<span className="con-sub">{r.kind === "SCHOOL" ? "School" : "Teacher"}</span></th>
                    <td><span className={"chip chip-" + st.tone}>{st.label}</span></td>
                    <td>{r.keySet ? providerModelText(r.provider, r.model) : <span className="chip chip-warn">Not set up</span>}</td>
                    <td className="num">{limitText(r.limitUsd)}</td>
                    <td className="num">{money(Number(r.spentUsd ?? 0))}</td>
                    <td className="num">{r.runs}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
