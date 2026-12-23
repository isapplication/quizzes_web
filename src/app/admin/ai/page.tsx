"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { AppFrame } from "@/components/AppFrame";
import { forgetAiStatus } from "@/components/AiOffNotice";
import { api, ApiError } from "@/lib/api";
import {
  type AiForm, type AiSettings, type AiTestResult, canKeepKey, chosenModel, consentText, formProblem,
  initialForm, LIMIT_MAX, LIMIT_MIN, maskedKey, OTHER_MODEL, PROVIDER_NAMES, priceText, type ProviderId,
  providerModelText, saveBody, testBody,
} from "@/lib/aiSettings";
import { money } from "@/lib/aiStudio";
import { isSchoolAdmin, useMe } from "@/lib/me";
import { ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { useSay } from "@/lib/say";
import { pageTag } from "@/lib/pageTag";
import { useConfirm } from "@/components/ui/ConfirmDialog";

/** AI settings: the school admin's own AI provider key, model and monthly limit (byok-ai-contract.md, section 2). */
export default function AiSettingsPage() {
  return (
    <AppFrame>
      <AiSettingsView />
    </AppFrame>
  );
}

function AiSettingsView() {
  const say = useSay();
  const me = useMe();
  const id = useId();
  const [confirm, confirmDialog] = useConfirm();
  const [settings, setSettings] = useState<AiSettings | null>(null);
  const [form, setForm] = useState<AiForm | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [test, setTest] = useState<AiTestResult | null>(null);
  const [busy, setBusy] = useState<"save" | "test" | "remove" | "enabled" | "allowed" | null>(null);

  const show = useCallback((s: AiSettings) => {
    setSettings(s);
    setForm(initialForm(s));
    setReplacing(false);
  }, []);

  const load = useCallback(() => {
    setLoadError(null);
    api<AiSettings>("/api/v1/admin/ai").then(show)
      .catch((e: unknown) => setLoadError(e instanceof ApiError ? e.message : "IS Quiz could not load your AI settings."));
  }, [show]);

  useEffect(() => {
    if (isSchoolAdmin(me)) load();
  }, [me, load]);

  if (!isSchoolAdmin(me)) {
    return <div className="alert alert-danger">{say("AI settings are for your school's IS Quiz admins.")}</div>;
  }

  const header = (
    <PageHeader title={say("AI settings")}
                description={<>{say("AI Studio, re-teach and class summaries use your own AI provider's key, under your account: your provider charges you directly for what your teachers use. Until a key is added, AI is off.")}</>} />
  );
  if (loadError) return <div className="stack">{header}<ErrorState message={say.known(loadError)} onRetry={load} /></div>;
  if (!settings || !form) return <div className="stack">{header}<LoadingState rows={5} label={say("Loading AI settings")} /></div>;

  const provider = settings.providers.find((p) => p.id === form.provider);
  const keepKey = canKeepKey(settings, form, provider);
  const showKeyInput = !keepKey || replacing;
  const problem = formProblem(form, provider, keepKey);
  const savedHere = settings.configured && settings.provider === form.provider;
  const canTest = form.apiKey.trim() !== "" || keepKey;
  const selected = provider?.models.find((m) => m.id === chosenModel(form));
  const update = (patch: Partial<AiForm>) => {
    setForm({ ...form, ...patch });
    setNotice(null);
  };

  function pickProvider(pid: ProviderId) {
    if (!settings || !form) return;
    const next = initialForm(settings, pid);
    setForm({ ...next, limitOn: form.limitOn, limit: form.limit });
    setReplacing(false);
    setTest(null);
    setError(null);
    setNotice(null);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    if (problem) {
      setError(problem);
      return;
    }
    setBusy("save");
    setError(null);
    setNotice(null);
    try {
      const s = await api<AiSettings>("/api/v1/admin/ai", { method: "PUT", body: saveBody(form, provider) });
      show(s);
      setTest(null);
      forgetAiStatus();
      setNotice(say("AI settings saved. AI is on for {name}.", { name: me.school.name }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "IS Quiz could not save your AI settings. Please try again.");
    }
    setBusy(null);
  }

  async function runTest() {
    if (!form) return;
    setBusy("test");
    setError(null);
    setTest(null);
    try {
      setTest(await api<AiTestResult>("/api/v1/admin/ai/test", { method: "POST", body: testBody(form, provider) }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "IS Quiz could not test the key. Please try again.");
    }
    setBusy(null);
  }

  async function askRemove() {
    if (await confirm({
      title: "Remove your AI key?",
      message: <>{say("IS Quiz deletes the key and these settings. AI Studio, re-teach and class summaries switch off for everyone in {name} until you add a key again. Quizzes already made stay.", { name: me.school.name })}</>,
      confirmLabel: "Remove",
      cancelLabel: "Keep it",
      danger: true,
    })) void remove();
  }

  async function remove() {
    setBusy("remove");
    setError(null);
    setNotice(null);
    try {
      await api("/api/v1/admin/ai", { method: "DELETE" });
      forgetAiStatus();
      show(await api<AiSettings>("/api/v1/admin/ai"));
      setTest(null);
      setNotice(say("Your AI key and settings are removed. AI is off for {name}.", { name: me.school.name }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "IS Quiz could not remove your AI settings. Please try again.");
    }
    setBusy(null);
  }

  /** New gaps run N20: the admin's own master switch, beside the key itself. */
  async function toggleEnabled(enabled: boolean) {
    setBusy("enabled");
    setError(null);
    setNotice(null);
    try {
      show(await api<AiSettings>("/api/v1/admin/ai/enabled", { method: "PUT", body: { enabled } }));
      forgetAiStatus();
      setNotice(enabled ? say("AI is turned on for {name}.", { name: me.school.name })
          : say("AI is turned off for {name}. Your key is kept.", { name: me.school.name }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "IS Quiz could not change the AI switch. Please try again.");
    }
    setBusy(null);
  }

  /** New gaps run N26: narrow which provider teachers' own admin may pick; an empty tick list allows every provider. */
  async function toggleAllowed(id: ProviderId, allow: boolean) {
    if (!settings) return;
    const next = allow
      ? [...settings.allowedProviders, id]
      : settings.allowedProviders.filter((p) => p !== id);
    setBusy("allowed");
    setError(null);
    setNotice(null);
    try {
      show(await api<AiSettings>("/api/v1/admin/ai/allowed-providers", { method: "PUT", body: { providers: next } }));
      setNotice(next.length === 0 ? "Every AI provider is allowed again."
          : say("AI settings are narrowed to {names}.", { names: next.map((p) => PROVIDER_NAMES[p]).join(", ") }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "IS Quiz could not change the allowed providers. Please try again.");
    }
    setBusy(null);
  }

  return (
    <div className="stack">
      {header}
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {notice && <div className="alert alert-success" role="status">{say.known(notice)}</div>}

      <section className="card stack" aria-labelledby={id + "-now"}>
        <div className="adm-section-head">
          <h2 id={id + "-now"}>{say("Current settings")}</h2>
          <span className={"chip " + (settings.configured && settings.enabled ? "chip-ok" : "chip-warn")}>
            {settings.configured && settings.enabled ? say("AI is on") : say("AI is off")}
          </span>
        </div>
        {settings.configured && (
          <label className="check">
            <input type="checkbox" checked={settings.enabled} disabled={busy === "enabled"}
                   onChange={(e) => void toggleEnabled(e.target.checked)} />
            <span>{say("Turn AI on for {name}", { name: me.school.name })}</span>
          </label>
        )}
        {settings.configured ? (
          <dl className="detail-grid ai-details">
            <dt>{say("Provider · model")}</dt>
            <dd>{say.known(providerModelText(settings.provider, settings.model))}</dd>
            <dt>{say("Key")}</dt>
            <dd><span className="ai-key-mask">{say.known(maskedKey(settings.keyLast4))}</span></dd>
            {settings.baseUrl && <><dt>{say("Base URL")}</dt><dd className="ai-wrap">{settings.baseUrl}</dd></>}
            <dt>{say("Photos of notes")}</dt>
            <dd>{settings.vision ? say("Allowed: this model reads pictures") : say("Not offered: test the key to check whether this model reads pictures")}</dd>
            <dt>{say("PDFs")}</dt>
            <dd>{settings.pdf ? say("Allowed") : say("Not offered")}</dd>
            <dt>{say("Spent this month")}</dt>
            <dd>{money(Number(settings.spentThisMonthUsd ?? 0))} <span className="muted">{say("(an estimate; your provider's bill is the real figure)")}</span></dd>
            <dt>{say("Monthly limit")}</dt>
            <dd>{settings.monthlyLimitUsd != null ? "$" + Number(settings.monthlyLimitUsd).toFixed(2) : say("No monthly limit set")}</dd>
            {settings.consentByName && (
              <><dt>{say("Agreed by")}</dt><dd>{settings.consentByName}{settings.consentAt && ", " + new Date(settings.consentAt).toLocaleString(pageTag())}</dd></>
            )}
            {settings.updatedByName && (
              <><dt>{say("Last changed by")}</dt><dd>{settings.updatedByName}{settings.updatedAt && ", " + new Date(settings.updatedAt).toLocaleString(pageTag())}</dd></>
            )}
          </dl>
        ) : (
          <p>{say("No AI provider key yet, so AI Studio, re-teach and class summaries are off for your teachers. Choose a provider below and paste your API key to switch them on.")}</p>
        )}
      </section>

      {settings.workspaceKind === "SCHOOL" && (
        <section className="card stack" aria-labelledby={id + "-allowed"}>
          <h2 id={id + "-allowed"}>{say("Allowed AI providers")}</h2>
          <p className="muted">{say("Narrow which provider AI settings may be saved with. Leave every box unticked to allow any of them.")}</p>
          {(Object.keys(PROVIDER_NAMES) as ProviderId[]).map((pid) => (
            <label key={pid} className="check">
              <input type="checkbox" checked={settings.allowedProviders.includes(pid)} disabled={busy === "allowed"}
                     onChange={(e) => void toggleAllowed(pid, e.target.checked)} />
              <span>{say.known(PROVIDER_NAMES[pid])}</span>
            </label>
          ))}
        </section>
      )}

      <form className="card stack" onSubmit={save} noValidate aria-labelledby={id + "-form"}>
        <h2 id={id + "-form"}>{settings.configured ? say("Change your AI provider") : say("Add your AI provider")}</h2>

        <fieldset className="ai-providers">
          <legend>{say("AI provider")}</legend>
          <div className="ai-provider-cards">
            {settings.providers.map((p) => (
              <label key={p.id} className="ai-provider-card">
                <input type="radio" name="provider" value={p.id} checked={form.provider === p.id}
                       aria-describedby={id + "-help-" + p.id} onChange={() => pickProvider(p.id)} />
                <span className="ai-provider-text">
                  <strong>{say.known(p.name)}</strong>
                  <span className="hint" id={id + "-help-" + p.id}>{say.known(p.help)}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {provider?.needsBaseUrl && (
          <div className="field">
            <FloatingInput id={id + "-base"} label={say("Base URL")} type="url" inputMode="url" value={form.baseUrl}
                           maxLength={500} autoComplete="off" spellCheck={false}
                           aria-describedby={id + "-base-hint"} onChange={(e) => update({ baseUrl: e.target.value })} />
            <p className="hint" id={id + "-base-hint"}>{say("The provider's OpenAI-compatible address. It must start with https:// and be on the public internet.")}</p>
          </div>
        )}

        <div className="form-grid">
          {provider && provider.models.length > 0 && (
            <div className="field">
              <FloatingSelect id={id + "-model"} label={say("Model")} value={form.modelChoice}
                              aria-describedby={id + "-price"} onChange={(e) => update({ modelChoice: e.target.value })}>
                {provider.models.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}{m.recommended ? " " + say("(recommended)") : ""}</option>
                ))}
                <option value={OTHER_MODEL}>{say("Other model ID…")}</option>
              </FloatingSelect>
              <p className="hint" id={id + "-price"}>
                {selected ? priceText(selected, say) ?? say("No price estimate for this model.") : say("Type the model ID your provider gives it.")}
              </p>
            </div>
          )}
          {(!provider || provider.models.length === 0 || form.modelChoice === OTHER_MODEL) && (
            <div className="field">
              <FloatingInput id={id + "-other"} label={provider && provider.models.length > 0 ? say("Other model ID") : say("Model ID")}
                             type="text" value={form.otherModel} maxLength={80} autoComplete="off"
                             spellCheck={false} autoCapitalize="off" aria-describedby={id + "-other-hint"}
                             onChange={(e) => update({ otherModel: e.target.value })} />
              <p className="hint" id={id + "-other-hint"}>{say("Exactly as your provider writes it, for example gpt-5-mini. Letters, digits and . _ : / @ - only.")}</p>
            </div>
          )}
        </div>

        {provider && provider.models.some((m) => priceText(m)) && (
          <details className="ai-prices">
            <summary>{say("Estimated prices per million tokens")}</summary>
            <ul>
              {provider.models.filter((m) => priceText(m)).map((m) => (
                <li key={m.id}><strong>{m.name}</strong>{m.recommended && " " + say("(recommended)")}: {priceText(m, say)}</li>
              ))}
            </ul>
            <p className="hint">{say("Estimates only: your provider's own prices and bill are what you pay.")}</p>
          </details>
        )}

        <div className="field">
          <span className="field-label" id={id + "-key-label"}>{say("API key")}</span>
          {!showKeyInput ? (
            <div className="row ai-key-saved" aria-labelledby={id + "-key-label"} role="group">
              <span className="ai-key-mask">{say.known(maskedKey(settings.keyLast4))}</span>
              <button type="button" className="btn btn-light" onClick={() => setReplacing(true)}>{say("Replace")}</button>
              <button type="button" className="btn btn-light" disabled={busy !== null}
                      onClick={askRemove}><span aria-hidden="true">{say("Remove")}</span><span className="sr-only">{say("Remove the saved key")}</span></button>
            </div>
          ) : (
            <>
              <input id={id + "-key"} type="password" value={form.apiKey} autoComplete="off" spellCheck={false}
                     autoCapitalize="off" maxLength={500} aria-labelledby={id + "-key-label"} aria-describedby={id + "-key-hint"}
                     onChange={(e) => update({ apiKey: e.target.value })} />
              <p className="hint" id={id + "-key-hint"}>
                {say.known(provider?.keyHint)}{" "}{say("IS Quiz stores it encrypted and never shows it again, only its last 4 characters.")}</p>
              {keepKey && replacing && (
                <div>
                  <button type="button" className="btn btn-light" onClick={() => { setReplacing(false); update({ apiKey: "" }); }}>{say("Keep the saved key")}</button>
                </div>
              )}
            </>
          )}
          {savedHere && !keepKey && settings.keyLast4 && (
            <p className="hint">{say("The base URL changed, so paste the key again.")}</p>
          )}
        </div>

        <div className="row">
          <button type="button" className="btn btn-light" onClick={runTest} disabled={busy !== null || !canTest}
                  aria-describedby={id + "-test-hint"}>
            {busy === "test" ? say("Testing…") : say("Test key")}
          </button>
          <span className="hint" id={id + "-test-hint"}>
            {form.apiKey.trim() ? say("Tests the key you typed, with this model, without saving it.")
              : canTest ? say("Tests your saved settings.") : say("Paste a key to test it.")}
          </span>
        </div>
        {test && (
          <div className={"alert " + (test.ok ? "alert-success" : "alert-warning")} role="status">
            {test.ok && <strong>{say("The key works.")}{" "}</strong>}
            {say.known(test.message)}
            {test.ok && (
              <> {test.vision ? " " + say("Photos of notes can be used.") : " " + say("This model doesn't read pictures, so photos of notes won't be offered.")}
                {test.pdf ? "" : " " + say("PDFs won't be offered.")}</>
            )}
          </div>
        )}

        <fieldset className="ai-limit">
          <legend>{say("Monthly spending limit (optional)")}</legend>
          <label className="check">
            <input type="checkbox" checked={form.limitOn} onChange={(e) => update({ limitOn: e.target.checked })} />
            <span>{say("Set a monthly limit")}</span>
          </label>
          {form.limitOn && (
            <div className="field ai-limit-field">
              <label htmlFor={id + "-limit"}>{say("Limit in US dollars")}</label>
              <div className="ai-money-input">
                <span aria-hidden="true">$</span>
                <input id={id + "-limit"} type="number" inputMode="decimal" min={LIMIT_MIN} max={LIMIT_MAX} step={1}
                       value={form.limit} aria-describedby={id + "-limit-hint"} onChange={(e) => update({ limit: e.target.value })} />
              </div>
            </div>
          )}
          <p className="hint" id={id + "-limit-hint"}>
            {form.limitOn ? say("From $1 to $10,000. When it is reached, AI stops until the 1st of next month.") + " " : say("Off: AI keeps working whatever it costs.") + " "}{say("Spent this month: {amount} (an estimate).", { amount: money(Number(settings.spentThisMonthUsd ?? 0)) })}</p>
        </fieldset>

        <label className="check ai-consent">
          <input type="checkbox" checked={form.consent} required onChange={(e) => update({ consent: e.target.checked })} />
          <span>{say.known(consentText(provider?.name ?? "your AI provider"))}</span>
        </label>

        <div className="row">
          <button type="submit" className="btn btn-primary" disabled={busy !== null}>
            {busy === "save" ? say("Saving…") : say("Save")}
          </button>
          {settings.configured && (
            <button type="button" className="btn btn-light" disabled={busy !== null} onClick={askRemove}>{say("Remove AI settings")}</button>
          )}
        </div>
      </form>

      {confirmDialog}
    </div>
  );
}
