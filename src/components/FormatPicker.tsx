"use client";

import {
  BookA, Bug, CircleCheck, ClipboardCheck, FileQuestionMark, Gauge, ListChecks, type LucideIcon, Map as MapIcon, Presentation, Repeat, Ticket,
} from "lucide-react";
import { useId } from "react";
import { FORMAT_GROUPS, FORMAT_WORDS, type FormatId, type LevelId, LEVELS, type OfferedFormat } from "@/lib/aiFormats";
import { useSay } from "@/lib/say";

const ICONS: Record<FormatId, LucideIcon> = {
  QUIZ: ListChecks, LESSON: Presentation, VOCABULARY: BookA, EXIT_TICKET: Ticket, READINESS: Gauge, TRUE_FALSE: CircleCheck,
  DRILL: Repeat, SPOT_ERROR: Bug, SCENARIO: MapIcon, CHECK_WORK: ClipboardCheck,
  FROM_FILE: FileQuestionMark,
};

export function FormatIcon({ format }: { format: FormatId }) {
  const Icon = ICONS[format];
  return <span className="fmt-icon" aria-hidden="true"><Icon /></span>;
}

/** "What do you want to make?": one card per format, in three groups. Each card is an ordinary radio button's label. */
export function FormatPicker({ formats, chosen, onChoose }: {
  formats: OfferedFormat[];
  chosen: FormatId;
  onChoose: (format: OfferedFormat) => void;
}) {
  const say = useSay();
  const id = useId();
  return (
    <section className="card fmt-groups" role="radiogroup" aria-labelledby={id + "-title"}>
      <h2 id={id + "-title"}>{say("What do you want to make?")}</h2>
      {FORMAT_GROUPS.map((group) => {
        const inGroup = formats.filter((f) => FORMAT_WORDS[f.format].group === group);
        return inGroup.length > 0 && (
          <div key={group}>
            <h3>{say.known(group)}</h3>
            <div className="fmt-cards">
              {inGroup.map((f) => (
                <label key={f.format} className="fmt-card">
                  <FormatIcon format={f.format} />
                  <span className="fmt-name" id={id + f.format}>{say.known(FORMAT_WORDS[f.format].name)}</span>
                  <span className="fmt-line" id={id + f.format + "-line"}>{say.known(FORMAT_WORDS[f.format].line)}</span>
                  <input type="radio" name="format" value={f.format} checked={chosen === f.format} aria-labelledby={id + f.format}
                         aria-describedby={id + f.format + "-line"} onChange={() => onChoose(f)} />
                </label>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}

export function LevelPicker({ level, onChange }: { level: LevelId; onChange: (level: LevelId) => void }) {
  const say = useSay();
  return (
    <fieldset className="level">
      <legend>{say("Level")}</legend>
      <div className="level-row">
        {LEVELS.map((l) => (
          <label key={l.id}>
            <input type="radio" name="level" value={l.id} checked={level === l.id} onChange={() => onChange(l.id)} />
            {say.known(l.label)}
          </label>
        ))}
      </div>
      <p className="hint">{say("Changes how much thinking a question asks for, not how hard it is to read.")}</p>
    </fieldset>
  );
}
