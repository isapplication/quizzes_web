"use client";

/** A student's accuracy week by week; for a teacher or admin the class average is a second, dashed line. */
import { LineChart } from "@/components/LineChart";
import { NEEDS_HELP_BELOW } from "@/lib/reports";
import type { WeekPoint } from "@/lib/trends";

export function StudentProgress({ weekly, name, own }: { weekly: WeekPoint[]; name: string; own?: boolean }) {
  const weeks = weekly.map((w) => w.weekStart);
  const hasClass = !own && weekly.some((w) => w.classPercent !== null);
  const hasAny = weekly.some((w) => w.percent !== null);
  if (!hasAny) return null;
  return (
    <section className="card stack progress-chart" aria-label={own ? "Your accuracy by week" : "Accuracy of " + name + " by week"}>
      <LineChart title={own ? "Your accuracy by week" : "Accuracy by week"} weeks={weeks} percent
                 guide={own ? undefined : NEEDS_HELP_BELOW} guideLabel={own ? undefined : "Needs help line"}
                 series={[{ name: own ? "You" : name, values: weekly.map((w) => w.percent) },
                   ...(hasClass ? [{ name: "Class average", values: weekly.map((w) => w.classPercent), dashed: true }] : [])]} />
      <p className="muted">A week with no games or assignments is a gap in the line, not a zero.</p>
    </section>
  );
}
