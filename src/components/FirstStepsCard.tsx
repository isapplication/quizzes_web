"use client";

import "@/theme/first-steps.css";
import { Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { type FirstSteps, nextStep, stepsOf } from "@/lib/firstSteps";
import { useSay } from "@/lib/say";

/** A new teacher's way from nothing to a report read. IS Quiz ticks each step; without an answer there is no card. */
export function FirstStepsCard() {
  const say = useSay();
  const [done, setDone] = useState<FirstSteps | null>(null);

  useEffect(() => {
    api<FirstSteps>("/api/v1/home/first-steps").then(setDone).catch(() => setDone(null));
  }, []);

  if (!done || done.hidden) return null;
  const steps = stepsOf(done);
  const next = nextStep(steps);
  const doneCount = steps.filter((step) => step.isDone).length;
  const isFinished = doneCount === steps.length;

  async function hide() {
    try {
      setDone(await api<FirstSteps>("/api/v1/home/first-steps", { method: "POST", body: { hidden: true } }));
      if (!isFinished) toast(say("Hidden. To see your first steps again, open Every way to play."));
      // The card and its button are gone: the keyboard goes on from the top of the page.
      const main = document.getElementById("main");
      main?.setAttribute("tabindex", "-1");
      main?.focus({ preventScroll: true });
      main?.addEventListener("blur", () => main.removeAttribute("tabindex"), { once: true });
    } catch {
      toast(say("IS Quiz could not hide your first steps. Check your connection and try again."));
    }
  }

  return (
    <section className="card stack" aria-labelledby="first-steps-title">
      <div className="fs-head">
        <div>
          <h2 id="first-steps-title">{say("Your first steps")}</h2>
          <p className="muted">{isFinished ? say("You're ready. Everything else is on this page.") : say("{n} of {total} done", { n: doneCount, total: steps.length })}</p>
        </div>
        <button type="button" className="btn btn-light" onClick={hide}>{isFinished ? say("Close") : say("Hide")}</button>
      </div>
      <ol className="fs-steps" role="list">
        {steps.map((step, i) => (
          <li key={step.title} className={"fs-step" + (step.isDone ? " is-done" : step === next ? " is-next" : "")}>
            <span className="fs-mark" aria-hidden="true">{step.isDone ? <Check size={18} /> : i + 1}</span>
            <div>
              <h3>{say.known(step.title)} {step.isDone && <span className="sr-only">{say("(done)")}</span>}</h3>
              <p className="muted">{say.known(step.help)}</p>
            </div>
            {!step.isDone && (step.href
              ? <Link className={"btn " + (step === next ? "btn-primary" : "btn-light")} href={step.href}>{say.known(step.button)}</Link>
              : <span className="muted">{i === 3 ? say("After your first game") : say("After step 1")}</span>)}
          </li>
        ))}
      </ol>
    </section>
  );
}
