"use client";

import { HostScreen } from "@/components/live/HostScreen";
import { MeProvider } from "@/lib/me";
import { SayProvider } from "@/lib/say";
import { useLocale } from "@/lib/useLocale";

export default function HostPage() {
  // Part run P23 phase 4: the classroom screen's own chrome, in the teacher's browser language.
  const { t, locale } = useLocale();
  return (
    <MeProvider>
      <SayProvider locale={locale} staff><HostScreen t={t} /></SayProvider>
    </MeProvider>
  );
}
