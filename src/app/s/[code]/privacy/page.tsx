"use client";

import { use, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { applyIcon, applyTheme, SchoolBrand } from "@/lib/me";
import { PublicShell } from "@/components/ui/SiteChrome";
import { LoadingState, StatusCard } from "@/components/ui/States";
import { PrivacyStatement } from "@/components/PrivacyStatement";
import { PrivacyPage } from "@/lib/privacy";

interface SchoolLook { theme: Record<string, string>; brand: SchoolBrand }

/** A school's public privacy page, /s/<school code>/privacy, once the school switches it on. Public. */
export default function PublicPrivacy({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const [page, setPage] = useState<PrivacyPage | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const base = "/api/v1/schools/by-code/" + encodeURIComponent(code);
    api<PrivacyPage>(base + "/privacy")
      .then((p) => {
        setPage(p);
        // The school's colours are a nicety: the page shows without them.
        api<SchoolLook>(base).then((s) => { applyTheme(s.theme ?? {}); applyIcon(s.brand?.iconUrl); }).catch(() => undefined);
      })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quizplayo could not load this privacy page. Check your connection and try again."));
  }, [code]);

  return (
    <PublicShell>
      {error && (
        <StatusCard tone="problem" title="Privacy page not available"
                    actions={[{ label: "Go to the school's page", href: "/s/" + encodeURIComponent(code), primary: true }]}>
          <p>{error}</p>
        </StatusCard>
      )}
      {!error && !page && <LoadingState rows={6} label="Loading the privacy page" />}
      {page && (
        <PrivacyStatement page={page}>
          <div className="row no-print">
            <button type="button" className="btn btn-light" onClick={() => window.print()}>Print</button>
          </div>
        </PrivacyStatement>
      )}
    </PublicShell>
  );
}
