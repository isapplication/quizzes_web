"use client";

import Link from "next/link";
import { Check, CircleAlert, Clock, Info, TriangleAlert, type LucideIcon } from "lucide-react";
import { useSay } from "@/lib/say";

type Tone = "success" | "waiting" | "problem" | "info";

const ICONS: Record<Tone, LucideIcon> = { success: Check, waiting: Clock, problem: TriangleAlert, info: Info };

/** A focused page's card: status icon, title, message, next-step buttons, optional steps. */
export function StatusCard({ tone, title, children, actions, steps }: {
  tone: Tone;
  title: string;
  children?: React.ReactNode;
  actions?: { label: string; href: string; primary?: boolean }[];
  steps?: { label: string; done: boolean }[];
}) {
  const say = useSay();
  const StatusIcon = ICONS[tone];
  return (
    <section className={"status-card status-" + tone} aria-live="polite">
      <div className="status-icon" aria-hidden="true"><StatusIcon /></div>
      <h1>{say.known(title)}</h1>
      {children && <div className="status-body">{children}</div>}
      {actions && actions.length > 0 && (
        <div className="status-actions">
          {actions.map((a) => (
            <Link key={a.href + a.label} className={a.primary ? "btn btn-primary" : "btn btn-light"} href={a.href} prefetch={false}>
              {say.known(a.label)}
            </Link>
          ))}
        </div>
      )}
      {steps && (
        <ol className="status-steps" aria-label={say("What happens next")}>
          {steps.map((s, i) => (
            <li key={s.label} className={s.done ? "done" : undefined}>
              <span>{s.done ? <Check size={14} aria-hidden="true" /> : i + 1}</span>{say.known(s.label)}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** A signed-in page's heading row: title, short description, optional action on the right. */
export function PageHeader({ title, description, action, crumbs }: {
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  /** Where this page sits, for pages below a list: e.g. [{ href: "/library", label: "Library" }]. */
  crumbs?: { href: string; label: string }[];
}) {
  const say = useSay();
  return (
    <div className="page-header">
      <div>
        {crumbs && crumbs.length > 0 && (
          <nav aria-label={say("Breadcrumb")} className="breadcrumbs">
            <ol>
              {crumbs.map((c) => <li key={c.href}><Link href={c.href}>{say.known(c.label)}</Link></li>)}
            </ol>
          </nav>
        )}
        <h1>{say.known(title)}</h1>
        {description && <p className="muted">{typeof description === "string" ? say.known(description) : description}</p>}
      </div>
      {action && <div className="page-header-action">{action}</div>}
    </div>
  );
}

/** Grey placeholder rows while data loads. */
export function LoadingState({ rows = 3, label = "Loading…" }: { rows?: number; label?: string }) {
  const say = useSay();
  return (
    <div className="loading-state" role="status" aria-label={say.known(label)}>
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton" style={{ width: `${90 - i * 12}%` }} />)}
    </div>
  );
}

/** Nothing to show yet: an optional icon, a title, one line on what to do, and the one action that does it. */
export function EmptyState({ title, children, action, icon: Icon }: {
  title: string; children?: React.ReactNode; action?: React.ReactNode; icon?: LucideIcon;
}) {
  const say = useSay();
  return (
    <div className="empty-state">
      {Icon && <span className="empty-icon" aria-hidden="true"><Icon /></span>}
      <strong>{say.known(title)}</strong>
      {children && <p className="muted">{children}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const say = useSay();
  return (
    <div className="alert alert-danger error-state" role="alert">
      <CircleAlert aria-hidden="true" />
      <span>{say.known(message)}</span>
      {onRetry && <button type="button" className="btn btn-light" onClick={onRetry}>{say("Try again")}</button>}
    </div>
  );
}
