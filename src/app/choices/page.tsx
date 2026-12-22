"use client";

import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { ChoiceList } from "@/components/ChoiceList";
import { LanguagePicker } from "@/components/LanguagePicker";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { type Choice, CHOICE_WORDS, CHOICES_URL } from "@/lib/choices";
import { dirOf } from "@/lib/i18n";
import { useLocale } from "@/lib/useLocale";

export default function ChoicesPage() {
  return (
    <AppFrame>
      <Choices />
    </AppFrame>
  );
}

/** The student's own yes or no for each kind of consent game their school has on for their grade (consent-gated-games-plan.md C1.2). */
function Choices() {
  const { locale, setLocale, t } = useLocale({ applyToPage: false });
  const [confirm, confirmDialog] = useConfirm();
  const [choices, setChoices] = useState<Choice[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Choice[]>(CHOICES_URL).then(setChoices).catch((e: unknown) => setProblem(e instanceof ApiError ? e.message : ""));
  }, []);

  async function answer(c: Choice, yes: boolean) {
    // Someone too young at their school cannot say yes again themselves, so taking it back is asked about first.
    if (!yes && !await confirm({
      title: t("choiceTakeBackAsk", { name: t(CHOICE_WORDS[c.category].name) }), message: t("choiceTakeBackNote"),
      confirmLabel: t("choiceTakeBack"), cancelLabel: t("choiceKeep"),
    })) return;
    setBusy(true);
    setProblem(null);
    try {
      setChoices(await api<Choice[]>(CHOICES_URL + "/" + c.category, { method: yes ? "PUT" : "DELETE" }));
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : t("choiceErr"));
      // Staff may have changed it meanwhile: show what is true now.
      await api<Choice[]>(CHOICES_URL).then(setChoices).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  if (!choices) {
    return problem === null ? <LoadingState rows={3} label={t("choicesTitle")} /> : <ErrorState message={problem || t("choiceErr")} />;
  }
  return (
    <div className="stack" style={{ maxWidth: 620, margin: "0 auto", width: "100%" }} lang={locale} dir={dirOf(locale)}>
      <LanguagePicker locale={locale} onChange={setLocale} label={t("language")} />
      <PageHeader crumbs={[{ href: "/home", label: t("profileBack") }]} title={t("choicesTitle")}
                  description={t(choices.length === 0 ? "choicesNone" : "choicesIntro")} />
      {problem && <div className="alert alert-danger" role="alert">{problem}</div>}
      <ChoiceList choices={choices} busy={busy} t={t} onAnswer={(c, yes) => void answer(c, yes)} />
      {confirmDialog}
    </div>
  );
}
