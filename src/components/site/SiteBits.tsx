import Link from "next/link";
import { GradeChip } from "@/components/GradeChip";
import type { ReactNode } from "react";
import {
  Accessibility, ChartColumn, ListChecks, MonitorPlay, NotebookPen, Printer, School, Sparkles,
} from "lucide-react";
import { AnswerShape } from "@/components/AnswerShape";
import { CONSENT_GAME_COUNT, FEATURE_GROUPS, GAME_MODE_COUNT, LIVE_MODES, QUESTION_TYPE_NAMES, type GroupIcon } from "@/lib/siteFeatures";

/** Building blocks the three public pages share. Server components: no state, no effects. */

export function Shot({ children }: { children: ReactNode }) {
  return <div className="shot"><div className="win"><div className="win-bar"><i /><i /><i /></div><div className="win-body">{children}</div></div></div>;
}

export function Meter({ label, w, tone, value }: { label: string; w: number; tone?: "gold" | "coral" | "green"; value: string }) {
  return <div className="line"><span>{label}</span><span className="meter"><i className={tone} style={{ "--w": w + "%" } as React.CSSProperties} /></span><b>{value}</b></div>;
}

/** The AI Studio mockup: a draft of ten, eight kept by the independent check. */
export function AiShot() {
  return (
    <Shot>
      <div className="pchips"><span className="pchip on">Photosynthesis</span><span className="pchip">Grade 7</span><span className="pchip">10 questions</span><span className="pchip">Quiz</span></div>
      <Meter label="Drafted" w={100} value="10" />
      <Meter label="Answered without key" w={80} tone="gold" value="8 agree" />
      <Meter label="Dropped" w={20} tone="coral" value="2" />
      <div className="tiles"><div className="tile tile-2">Approve 8</div><div className="tile tile-1">Edit first</div></div>
    </Shot>
  );
}

const OASIS = [
  { name: "Palm tree", bonus: 1, kind: "" }, { name: "Spring pool", bonus: 1, kind: "pool" }, { name: "Herb garden" }, { name: "Stone well", bonus: 3, kind: "well" },
  { name: "Shade tent" }, { name: "Lantern path" }, { name: "Market stall" }, { name: "Wind tower" },
];

/** The Oasis mockup: eight plots in the sand, three built. */
export function OasisShot() {
  return (
    <div className="shot">
      <div className="oasis" aria-label="An oasis with three of eight things built">
        {OASIS.map((p) => (
          <div key={p.name} className={"plot " + (p.bonus ? p.kind : "empty")}><i /><small>{p.name}{p.bonus ? " +" + p.bonus : ""}</small></div>
        ))}
      </div>
      <p style={{ marginTop: 12, fontWeight: 700, textAlign: "center", fontSize: 14 }}>Build break · 35 water · 18 s left · You built 3 of 8</p>
    </div>
  );
}

/** The report mockup: one row per student, the Oasis column, two per-question tallies. */
export function ReportShot({ full = false }: { full?: boolean }) {
  return (
    <Shot>
      <table className="ptbl">
        <thead><tr><th>Name</th><th>Score</th><th>Right{full && " (first try)"}</th>{full && <th>Right by the third try</th>}<th>Oasis</th>{full && <th>Answered</th>}<th>Done</th></tr></thead>
        <tbody>
          <tr><td>Layla A.</td><td>8,000</td><td>8 of 10</td>{full && <td>10 of 10</td>}<td>6 of 8</td>{full && <td>10 of 10</td>}<td className="good">Yes</td></tr>
          <tr><td>Omar Q.</td><td>6,000</td><td>6 of 10</td>{full && <td>9 of 10</td>}<td>4 of 8</td>{full && <td>10 of 10</td>}<td className="good">Yes</td></tr>
          <tr><td>Aisha M.</td><td>3,000</td><td>3 of 10</td>{full && <td>5 of 10</td>}<td>2 of 8</td>{full && <td>7 of 10</td>}<td>Not yet</td></tr>
        </tbody>
      </table>
      {!full && <><Meter label="Q3 · Condensation" w={76} tone="green" value="76% right" /><Meter label="Q7 · Evaporation" w={31} tone="coral" value="31% right" /></>}
    </Shot>
  );
}

/** The modes, from the one list the whole site counts from (lib/siteFeatures.ts). */
export const MODES = LIVE_MODES;

export function ModeGrid() {
  return (
    <div className="modes">
      {LIVE_MODES.map((m) => (
        <article key={m.mode} className={"mode" + (m.hot ? " hot" : "")}>
          <h3>{m.name}</h3>
          <div className="meta"><span>{m.trains}</span><span>{m.meta}</span></div>
          <p>{m.text}</p>
          <GradeChip game={m.mode} />
        </article>
      ))}
    </div>
  );
}

/** One name per server question type, so the site can never show a count the code disagrees with. */
export const TYPES = QUESTION_TYPE_NAMES;

export function TypeChip({ name, i }: { name: string; i: number }) {
  return <>{i < 4 && <AnswerShape index={i} size={16} />}{name}</>;
}

/**
 * Every question type as a still grid. It replaces a 40-second scrolling marquee, which showed only a few at a
 * time, said nothing in a screenshot and sat still on a projector where a visitor could not hover to pause it.
 */
export function TypeGrid() {
  return (
    <ul className="typegrid" aria-label={QUESTION_TYPE_NAMES.length + " question types"}>
      {QUESTION_TYPE_NAMES.map((t, i) => (
        <li key={t}><TypeChip name={t} i={i} /></li>
      ))}
    </ul>
  );
}

/** Each group's mark. Inline SVG at currentColor: an emoji would depend on a font the visitor may not have. */
const GROUP_ICONS: Record<GroupIcon, typeof MonitorPlay> = {
  live: MonitorPlay,
  practise: NotebookPen,
  ask: ListChecks,
  make: Sparkles,
  paper: Printer,
  reports: ChartColumn,
  included: Accessibility,
  school: School,
};

/**
 * The whole product in eight cards, grouped the way a head teacher reads rather than the way the code is laid
 * out. Each card is an <article> with its own heading, so the page reads as a list of capabilities to a screen
 * reader; the grid shares row tracks through subgrid, so titles and lists line up across a row.
 */
export function FeatureGroups() {
  return (
    <div className="groups">
      {FEATURE_GROUPS.map((g) => {
        const Icon = GROUP_ICONS[g.icon];
        return (
          <article key={g.id} className="group" id={"group-" + g.id}>
            <span className="group-ico" aria-hidden="true"><Icon strokeWidth={1.75} /></span>
            <h3>{g.title}</h3>
            <p>{g.line}</p>
            <ul>{g.items.map((item) => <li key={item}>{item}</li>)}</ul>
          </article>
        );
      })}
    </div>
  );
}

export const LOOKS = [
  { band: "k2", grade: "K–2", name: "Picture-book garden", text: "A mascot, a soft marimba, “Yes! You got it!”" },
  { band: "e35", grade: "3–5", name: "Explorer camp", text: "Bright tones, an emblem, bunting over the dunes" },
  { band: "m68", grade: "6–8", name: "Neon outpost", text: "8-bit blips, HIGH SCORES, a horizon grid" },
  { band: "h912", grade: "9–12", name: "Clean and calm", text: "Quiet chimes, flat shapes, Final results" },
];

export function Looks({ short = false }: { short?: boolean }) {
  return (
    <div className="looks" aria-label="The four grade looks">
      {LOOKS.map((l) => (
        <div key={l.band} className={"look " + l.band}><small>{l.grade}</small><b>{short ? l.name.split(" ")[0] : l.name}</b><span>{l.text}</span></div>
      ))}
    </div>
  );
}

/**
 * Numbered steps as an ordered list. Own class names (ps-steps, ps-step): the app's .step (setup checklist) is a
 * two-column grid and would squeeze these cards. role="list" keeps the list for Safari's VoiceOver, which drops it
 * when list-style is none.
 */
export function Steps({ steps }: { steps: { title: string; text: string }[] }) {
  return (
    <div className="ps-steps-wrap">
      <ol className="ps-steps" role="list">
        {steps.map((s) => <li key={s.title} className="ps-step"><h3>{s.title}</h3><p>{s.text}</p></li>)}
      </ol>
    </div>
  );
}

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return <div className="faq">{items.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>;
}

/** The closing band: a headline and two buttons, with whatever goes in the white box on the right. */
export function Band({ title, text, primary, secondary, children }: {
  title: string; text: string; primary: { href: string; label: string }; secondary: { href: string; label: string }; children: ReactNode;
}) {
  return (
    <div className="band">
      <div>
        <h2>{title}</h2><p>{text}</p>
        <div className="cta"><Link className="btn btn-gold" href={primary.href}>{primary.label}</Link><Link className="btn btn-ghost" href={secondary.href}>{secondary.label}</Link></div>
      </div>
      <div className="joinbox">{children}</div>
    </div>
  );
}

/** Under a ModeGrid headed with the full count: where the rest are, and that they need a yes. */
export function ConsentModesNote() {
  return (
    <p className="muted after-grid">
      These {LIVE_MODES.length} are open to every class. The other {CONSENT_GAME_COUNT} are consent games: your school
      switches them on, and each student needs a yes. <Link href="/games#consent">See all {GAME_MODE_COUNT}</Link>.
    </p>
  );
}
