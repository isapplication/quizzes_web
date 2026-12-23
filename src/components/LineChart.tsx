"use client";

/**
 * A line chart over weeks (reports-over-time-plan.md). Plain SVG in the school's theme, no chart library.
 *
 * Accessible by design: series differ by line style and marker shape (solid with circles, dashed with squares), never by
 * colour alone; the legend names each series; a quiet week is a gap in the line, not a zero; the chart is a focusable
 * group, the left and right arrow keys (or the pointer) read one week at a time into a live text line, and every number
 * is also in a table under "Show the numbers". Nothing animates, so reduced-motion needs no special case.
 */
import { useId, useState } from "react";
import { useSay } from "@/lib/say";
import { niceMax, weekLabel } from "@/lib/trends";

export interface ChartSeries {
  name: string;
  values: (number | null)[];
  /** A dashed line with square markers; the first series is solid with circles. */
  dashed?: boolean;
}

const W = 640;
const H = 220;
const PAD = { left: 40, right: 16, top: 14, bottom: 28 };

export function LineChart({ title, weeks, series, people = false, percent = false, guide, guideLabel }: {
  title: string;
  /** The Monday (yyyy-MM-dd) of each week, oldest first. */
  weeks: string[];
  series: ChartSeries[];
  /** The values count people. */
  people?: boolean;
  /** A 0 to 100 axis for accuracy. Without it the axis tops at a nice number above the largest value. */
  percent?: boolean;
  /** A hairline at this value (for example the needs-help line). */
  guide?: number;
  guideLabel?: string;
}) {
  const say = useSay();
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const n = weeks.length;
  const valueText = (v: number) => percent ? v + "%" : !people ? String(v) : v === 1 ? say("1 person") : say("{n} people", { n: v });
  const top = percent ? 100 : niceMax(Math.max(1, ...series.flatMap((s) => s.values.filter((v): v is number => v !== null))));
  const x = (i: number) => (n <= 1 ? (PAD.left + W - PAD.right) / 2 : PAD.left + (i * (W - PAD.left - PAD.right)) / (n - 1));
  const y = (v: number) => H - PAD.bottom - (Math.max(0, Math.min(top, v)) / top) * (H - PAD.top - PAD.bottom);
  const ticks = percent ? [0, 25, 50, 75, 100] : [0, top / 2, top];
  const labelEvery = Math.max(1, Math.ceil(n / 8));
  const withData = series.map((s) => s.values.filter((v) => v !== null).length);

  const path = (s: ChartSeries) => {
    let d = "";
    let pen = false;
    s.values.forEach((v, i) => {
      if (v === null) { pen = false; return; }
      d += (pen ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1) + " ";
      pen = true;
    });
    return d.trim();
  };

  const readout = (i: number) => say("Week of {date}: {values}", { date: weekLabel(weeks[i], say), values: series.map((s) => {
    const v = s.values[i];
    return say.known(s.name) + " " + (v === null ? say("no data") : valueText(v));
  }).join(", ") });

  function keys(e: React.KeyboardEvent) {
    const to = e.key === "ArrowRight" ? (active === null ? 0 : Math.min(n - 1, active + 1))
      : e.key === "ArrowLeft" ? (active === null ? n - 1 : Math.max(0, active - 1))
        : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : e.key === "Escape" ? -1 : null;
    if (to === null) return;
    e.preventDefault();
    setActive(to < 0 ? null : to);
  }

  const summary = say.known(title) + ". " + series.map((s, i) => {
    const last = [...s.values].reverse().find((v) => v !== null);
    const seen = { name: say.known(s.name), n: withData[i], total: n };
    return last === undefined ? say("{name}: {n} of {total} weeks with data", seen) : say("{name}: {n} of {total} weeks with data, latest {last}", { ...seen, last: valueText(last) });
  }).join("; ") + ".";
  const step = n <= 1 ? W : (W - PAD.left - PAD.right) / (n - 1);

  return (
    <figure className="linechart">
      <figcaption className="linechart-title">{say.known(title)}</figcaption>
      <ul className="linechart-legend" aria-label={say("Lines in this chart")}>
        {series.map((s, i) => (
          <li key={s.name}>
            <svg width="30" height="12" viewBox="0 0 30 12" aria-hidden="true" focusable="false">
              <line x1="1" x2="29" y1="6" y2="6" className={"lc-line lc-s" + (i % 2)} strokeDasharray={s.dashed ? "6 4" : undefined} />
              {s.dashed ? <rect x="10" y="2" width="8" height="8" className={"lc-dot lc-s" + (i % 2)} /> : <circle cx="15" cy="6" r="4" className={"lc-dot lc-s" + (i % 2)} />}
            </svg>
            <span>{say.known(s.name)}</span>
          </li>
        ))}
      </ul>
      <div className="linechart-frame" tabIndex={0} role="group" aria-label={say("{title}. Use the left and right arrow keys to read each week.", { title: say.known(title) })}
           onKeyDown={keys} onBlur={() => setActive(null)} onMouseLeave={() => setActive(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} focusable="false" className="linechart-svg">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="lc-grid" />
              <text x={PAD.left - 6} y={y(t) + 4} textAnchor="end" className="lc-axis">{t}{percent ? "%" : ""}</text>
            </g>
          ))}
          {guide !== undefined && (
            <g>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(guide)} y2={y(guide)} className="lc-guide" />
              {guideLabel && <text x={W - PAD.right} y={y(guide) - 4} textAnchor="end" className="lc-axis">{say.known(guideLabel)}</text>}
            </g>
          )}
          {weeks.map((w, i) => i % labelEvery === 0 && (
            <text key={w} x={x(i)} y={H - 8} textAnchor="middle" className="lc-axis">{weekLabel(w, say)}</text>
          ))}
          {active !== null && <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={H - PAD.bottom} className="lc-cursor" />}
          {series.map((s, i) => (
            <g key={s.name}>
              <path d={path(s)} className={"lc-line lc-s" + (i % 2)} strokeDasharray={s.dashed ? "6 4" : undefined} fill="none" />
              {s.values.map((v, j) => v === null ? null : s.dashed
                ? <rect key={j} x={x(j) - 3.5} y={y(v) - 3.5} width="7" height="7" className={"lc-dot lc-s" + (i % 2) + (active === j ? " on" : "")} />
                : <circle key={j} cx={x(j)} cy={y(v)} r={active === j ? 5.5 : 4} className={"lc-dot lc-s" + (i % 2) + (active === j ? " on" : "")} />)}
            </g>
          ))}
          {weeks.map((w, i) => (
            <rect key={w} x={x(i) - step / 2} y={PAD.top} width={step} height={H - PAD.top - PAD.bottom} className="lc-hit"
                  onMouseEnter={() => setActive(i)} />
          ))}
        </svg>
      </div>
      <p className="linechart-readout muted" aria-live="polite">
        {active === null ? say("Move over the chart, or press the arrow keys, to read a week.") : readout(active)}
      </p>
      <details className="linechart-table">
        <summary>{say("Show the numbers")}</summary>
        <div className="table-scroll" tabIndex={0} role="region" aria-labelledby={id}>
          <table>
            <caption id={id} className="sr-only">{say("{title}, one row per week", { title: say.known(title) })}</caption>
            <thead><tr><th scope="col">{say("Week of")}</th>{series.map((s) => <th key={s.name} scope="col" className="num">{say.known(s.name)}</th>)}</tr></thead>
            <tbody>
              {weeks.map((w, i) => (
                <tr key={w}>
                  <th scope="row">{weekLabel(w, say)}</th>
                  {series.map((s) => <td key={s.name} className="num">{s.values[i] === null ? "–" : valueText(s.values[i] as number)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
