"use client";

import { Printer } from "lucide-react";
import { useState } from "react";
import { SolidPicture } from "@/components/live/Solid";
import { Picture } from "@/components/Picture";
import { PageHeader } from "@/components/ui/States";
import type { ShownPicture } from "@/lib/media";
import { useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
import { letter, type SheetBody, type SheetSource, worksheet } from "@/lib/worksheet";

type Part = "sheet" | "both" | "key";

/**
 * A quiz as a printable worksheet (gap 3): a header for the student's name, class and date, each question in its paper
 * form, and the answer key on a page of its own. The teacher picks what to print; the browser's Print (or Save as
 * PDF) does the rest.
 */
export function Worksheet({ title, facts, questions, pictures, back }: {
  title: string;
  /** "Grade 6 · Science": under the title on the sheet. */
  facts: string;
  questions: SheetSource[];
  /** Each question's own picture, by its place in {@code questions}. */
  pictures?: (ShownPicture | null)[];
  back: { href: string; label: string };
}) {
  const say = useSay();
  const me = useMe();
  const [part, setPart] = useState<Part>("both");
  const sheet = worksheet(questions);
  const keyed = sheet.items.some((it) => it.kind === "question" && it.key);

  return (
    <div className="stack">
      <div className="no-print stack">
        <PageHeader crumbs={[back]} title={say("Worksheet: {title}", { title })}
                    description={say("Print it for a lesson without devices, or save it as a PDF from the print window.")}
                    action={<button type="button" className="btn btn-primary" onClick={() => window.print()}>
                      <Printer aria-hidden="true" />{say("Print")}</button>} />
        <fieldset className="card worksheet-options">
          <legend className="reg-legend">{say("What to print")}</legend>
          {([["sheet", "The worksheet"], ["both", "The worksheet, then the answer key"], ["key", "The answer key only"]] as [Part, string][])
            .map(([value, label]) => (
              <label key={value} className="check">
                <input type="radio" name="worksheet-part" value={value} checked={part === value} onChange={() => setPart(value)} />
                <span>{say.known(label)}</span>
              </label>
            ))}
          {sheet.leftOut > 0 && (
            <p className="hint" style={{ margin: 0 }}>
              {say(sheet.leftOut === 1 ? "{n} picture-pin question is left out: it needs a screen." : "{n} picture-pin questions are left out: they need a screen.", { n: sheet.leftOut })}</p>
          )}
        </fieldset>
      </div>

      <article className="worksheet" aria-label={say("Worksheet: {title}", { title })}>
        {part !== "key" && (
          <section className="worksheet-sheet">
            <header className="worksheet-head">
              <p className="worksheet-school">{me.school.name}</p>
              <h1 className="worksheet-title">{title}</h1>
              <p className="worksheet-facts">{facts}</p>
              <div className="worksheet-who">
                <span>{say("Name")}{" "}<span className="worksheet-fill" /></span>
                <span>{say("Class")}{" "}<span className="worksheet-fill short" /></span>
                <span>{say("Date")}{" "}<span className="worksheet-fill short" /></span>
              </div>
            </header>
            <ol className="worksheet-list">
              {sheet.items.map((it, i) => it.kind === "slide" ? (
                <li key={i} className="worksheet-slide">
                  {it.passage && (
                    <div className="worksheet-passage">
                      {it.passage.title && <strong>{it.passage.title}</strong>}
                      <p>{it.passage.text}</p>
                    </div>
                  )}
                  {it.title && <strong>{it.title}</strong>}
                  <p>{it.text}</p>
                  <Picture picture={pictures?.[it.source] ?? null} className="worksheet-picture" />
                  {it.video && <p className="worksheet-video">{it.video}</p>}
                </li>
              ) : (
                <li key={i} className="worksheet-q">
                  {it.passage && (
                    <div className="worksheet-passage">
                      {it.passage.title && <strong>{it.passage.title}</strong>}
                      <p>{it.passage.text}</p>
                    </div>
                  )}
                  {it.video && <p className="worksheet-video">{it.video}</p>}
                  <p className="worksheet-q-text">
                    <span className="worksheet-num">{it.number}.</span>{" "}
                    {it.body.as === "blanks" ? <Blanks parts={it.body.parts} />
                      : it.body.as === "hot" ? <Hot parts={it.body.parts} words={it.body.words} /> : it.text}
                  </p>
                  <Picture picture={pictures?.[it.source] ?? null} className="worksheet-picture" />
                  <SolidPicture solid={it.solid} />
                  <p className="worksheet-instruction">{say.known(it.instruction)}</p>
                  <Body body={it.body} />
                </li>
              ))}
            </ol>
          </section>
        )}
        {part !== "sheet" && (
          <section className={"worksheet-key" + (part === "both" ? " new-page" : "")}>
            <h2 className="worksheet-title">{say("Answer key: {title}", { title })}</h2>
            {!keyed && <p>{say("These questions have no right answers to mark.")}</p>}
            <ol className="worksheet-key-list">
              {sheet.items.map((it, i) => it.kind === "question" && (
                <li key={i} value={it.number}>
                  {say.known(it.key) ?? <span className="worksheet-muted">{say("Any answer (no right answer)")}</span>}
                  {it.explanation && <span className="worksheet-muted"> · {it.explanation}</span>}
                </li>
              ))}
            </ol>
          </section>
        )}
      </article>
    </div>
  );
}

function Blanks({ parts }: { parts: (string | number)[] }) {
  const say = useSay();
  return (
    <>
      {parts.map((p, i) => typeof p === "number"
        ? <span key={i} className="worksheet-gap"><span className="sr-only">{say("gap {p}", { p })}</span><sup>{p}</sup></span>
        : <span key={i}>{p}</span>)}
    </>
  );
}

/** Gap 12: the passage with each hot word boxed (its box left blank; the key circles the right ones). */
function Hot({ parts, words }: { parts: string[]; words: string[] }) {
  return (
    <>
      {words.map((w, i) => (
        <span key={i}>
          {parts[i]}<span className="worksheet-box" aria-hidden="true" />{w}
        </span>
      ))}
      {parts[words.length]}
    </>
  );
}

function Body({ body }: { body: SheetBody }) {
  const say = useSay();
  switch (body.as) {
    case "choices":
      return (
        <ul className="worksheet-choices">
          {body.choices.map((c, i) => (
            <li key={i}><span className={body.many ? "worksheet-box" : "worksheet-bubble"} aria-hidden="true" />
              <span><strong>{letter(i)}.</strong> {c}</span></li>
          ))}
        </ul>
      );
    case "line":
      return (
        <p className="worksheet-answer">
          <span className="worksheet-fill wide" />{body.unit && <> {body.unit}</>}
          {body.range && <span className="worksheet-muted"> ({say.known(body.range)})</span>}
        </p>
      );
    case "lines":
      return <div className="worksheet-lines">{Array.from({ length: body.count }, (_, i) => <span key={i} className="worksheet-fill block" />)}</div>;
    case "order":
      return (
        <ul className="worksheet-choices">
          {body.items.map((c, i) => <li key={i}><span className="worksheet-box wide" aria-hidden="true" /><span>{c}</span></li>)}
        </ul>
      );
    case "blanks":
    case "hot":
      return null;
    case "sort":
      return (
        <>
          <p className="worksheet-items">{body.items.join(" · ")}</p>
          <div className="worksheet-groups">
            {body.categories.map((c, i) => <div key={i} className="worksheet-group"><strong>{c}</strong></div>)}
          </div>
        </>
      );
    case "match":
      return (
        <div className="worksheet-match">
          <ol>{body.left.map((l, i) => <li key={i}><span className="worksheet-box" aria-hidden="true" /> <span>{l}</span></li>)}</ol>
          <ul>{body.right.map((r, i) => <li key={i}><strong>{letter(i)}.</strong> {r}</li>)}</ul>
        </div>
      );
    case "scale": {
      const n = Math.max(0, Math.min(11, body.max - body.min + 1));
      return (
        <p className="worksheet-scale">
          {body.lowLabel && <span className="worksheet-muted">{body.lowLabel}</span>}
          {Array.from({ length: n }, (_, i) => <span key={i} className="worksheet-bubble num">{body.min + i}</span>)}
          {body.highLabel && <span className="worksheet-muted">{body.highLabel}</span>}
        </p>
      );
    }
  }
}
