"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { api } from "@/lib/api";
import { type Choice, CHOICES_URL } from "@/lib/choices";
import type { Key } from "@/lib/i18n";

/** On a student's home: the way to their own yes or no. Nothing at all when their school has nothing on for their grade. */
export function ChoicesCard({ t }: { t: (key: Key, vars?: Record<string, string>) => string }) {
  const id = useId();
  const [choices, setChoices] = useState<Choice[]>([]);
  useEffect(() => {
    api<Choice[]>(CHOICES_URL).then(setChoices).catch(() => setChoices([]));
  }, []);
  if (choices.length === 0) return null;
  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>{t("choicesTitle")}</h2>
      <p style={{ margin: 0 }}>{t("choicesCard")}</p>
      <div className="row"><Link className="btn btn-light" href="/choices" prefetch={false}>{t("choicesOpen")}</Link></div>
    </section>
  );
}
