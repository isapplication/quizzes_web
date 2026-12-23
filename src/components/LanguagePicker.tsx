"use client";

import { useId } from "react";
import { useSay } from "@/lib/say";
import { LOCALES, type Locale } from "@/lib/i18n";

/** A small language chooser. Each language is named in itself, so a reader finds theirs whatever the page now says. */
export function LanguagePicker({ locale, onChange, label }: { locale: Locale; onChange: (l: Locale) => void; label: string }) {
  const say = useSay();
  const id = useId();
  return (
    <div className="language-picker">
      <label htmlFor={id}>{say.known(label)}</label>{" "}
      <select id={id} value={locale} onChange={(e) => onChange(e.target.value as Locale)}>
        {LOCALES.map((l) => <option key={l.code} value={l.code} lang={l.code}>{l.name}</option>)}
      </select>
    </div>
  );
}
