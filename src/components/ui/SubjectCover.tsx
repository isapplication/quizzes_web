import { useSay } from "@/lib/say";
import {
  BookOpen, Calculator, FlaskConical, Landmark, Layers, Lightbulb, ListOrdered, Puzzle, type LucideIcon,
} from "lucide-react";
import type { ActivityFormat } from "@/lib/library";

/** Each subject gets one of the school's answer colours and an icon, so quiz covers follow the school's theme. */
const SUBJECTS: Record<string, { key: string; icon: LucideIcon }> = {
  ela: { key: "ela", icon: BookOpen },
  english: { key: "ela", icon: BookOpen },
  math: { key: "math", icon: Calculator },
  science: { key: "science", icon: FlaskConical },
  "social studies": { key: "social", icon: Landmark },
};
const FORMATS: Record<ActivityFormat, LucideIcon> = { MATCH: Puzzle, ORDER: ListOrdered, CARDS: Layers };

export function subjectLook(subject: string | null | undefined): { key: string; icon: LucideIcon } {
  return SUBJECTS[(subject ?? "").trim().toLowerCase()] ?? { key: "other", icon: Lightbulb };
}

/** The coloured top of a quiz card: the subject's icon, and small labels (kind, grade) in the corner. */
export function SubjectCover({ subject, format, labels = [] }: { subject: string; format?: ActivityFormat | null; labels?: string[] }) {
  const say = useSay();
  const look = subjectLook(subject);
  const Icon = format ? FORMATS[format] : look.icon;
  return (
    <div className="subject-cover" data-subject={look.key} aria-hidden="true">
      {labels.length > 0 && <span className="subject-cover-labels">{labels.map((l) => <span key={l}>{say.known(l)}</span>)}</span>}
      <Icon />
    </div>
  );
}

/** A small square in the subject's colour, for lists and tables. */
export function SubjectDot({ subject }: { subject: string }) {
  const look = subjectLook(subject);
  const Icon = look.icon;
  return <span className="subject-dot" data-subject={look.key} aria-hidden="true"><Icon /></span>;
}
