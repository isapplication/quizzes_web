"use client";

import { StageHead } from "@/components/ui/PublicStage";
import { use, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { applyIcon, applyTheme, SchoolBrand } from "@/lib/me";
import { useSchoolTheme } from "@/theme/ThemeProvider";
import { PublicShell } from "@/components/ui/SiteChrome";
import { LoadingState, StatusCard } from "@/components/ui/States";
import { SchoolSignInForms } from "@/components/SchoolSignInForms";

interface SchoolPage {
  id: string;
  name: string;
  city: string | null;
  status: string;
  theme: Record<string, string>;
  /** The school's own system, when it is connected; null otherwise. */
  signInUrl: string | null;
  brand: SchoolBrand;
}

/** A school's own IS Quiz sign-in page, /s/<school code>, in the school's colours. Public. */
export default function SchoolSignIn({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const [school, setSchool] = useState<SchoolPage | null>(null);
  const [methods, setMethods] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  useSchoolTheme(school?.brand);

  useEffect(() => {
    Promise.all([
      api<SchoolPage>("/api/v1/schools/by-code/" + encodeURIComponent(code)),
      api<{ methods: string[] }>("/api/v1/schools/by-code/" + encodeURIComponent(code) + "/sign-in"),
    ])
      .then(([s, m]) => {
        applyTheme(s.theme ?? {});
        applyIcon(s.brand?.iconUrl);
        setMethods(m.methods);
        setSchool(s);
      })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load this school."));
  }, [code]);

  return (
    <PublicShell narrow>
        {error && (
          <StatusCard tone="problem" title="School not found"
                      actions={[{ label: "Find your school", href: "/", primary: true }, { label: "Sign up your school", href: "/sign-up/school" }]}>
            <p>{error}</p>
          </StatusCard>
        )}
        {!error && !school && <LoadingState rows={4} label="Loading the school" />}
        {school && (
          <>
          <StageHead title={school.name}
                     // eslint-disable-next-line @next/next/no-img-element
                     logo={school.brand?.logoUrl && <img className="school-hero-logo" src={school.brand.logoUrl} alt={school.name + " logo"} />}>
            <p>{school.city ? school.city + " · " : ""}IS Quiz</p>
          </StageHead>
          <div className="stack pub-school">
            <div className="card stack pub-school-card">
              {school.status === "SUSPENDED" ? (
                <div className="alert alert-warning">IS Quiz is paused for {school.name}. Please contact your school.</div>
              ) : (
                <>
                  <h2>Sign in</h2>
                  <SchoolSignInForms school={code} methods={methods}
                                     schoolSystemUrl={school.signInUrl} />
                </>
              )}
            </div>
            {school.brand?.termsUrl && (
              <p className="pub-note">
                <a href={school.brand.termsUrl} target="_blank" rel="noopener">{school.name} terms and conditions</a>
              </p>
            )}
          </div>
          </>
        )}
    </PublicShell>
  );
}
