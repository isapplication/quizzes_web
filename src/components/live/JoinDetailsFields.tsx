"use client";

import { GRADE_CHOICES, courseInput, showsGrade, type JoinPrompt, type TypedDetails } from "@/lib/joinDetails";

/**
 * What a game's teacher asked players for on the join page: a grade, a course, an extra key. All optional, and only
 * what the school does not already know is shown, so a signed-in student is never asked twice. Nothing here stops
 * anyone joining: every box can stay empty.
 */
export function JoinDetailsFields({ prompt, value, onChange }: {
  prompt: JoinPrompt;
  value: TypedDetails;
  onChange: (next: TypedDetails) => void;
}) {
  const grade = showsGrade(prompt);
  const course = courseInput(prompt);
  const keyLabel = prompt.ask.keyLabel;
  if (!grade && course === "none" && keyLabel === null) return null;
  const set = (part: Partial<TypedDetails>) => onChange({ ...value, ...part });

  return (
    <fieldset className="gl-field gl-details">
      <legend>About you</legend>
      <span id="jd-hint" className="hint">Optional. Only your teacher sees this. You can leave any of it empty.</span>
      {grade && (
        <div className="gl-field">
          <label htmlFor="jd-grade">Your grade</label>
          <select id="jd-grade" value={value.grade} aria-describedby="jd-hint" onChange={(e) => set({ grade: e.target.value })}>
            <option value="">Not now</option>
            {GRADE_CHOICES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
          </select>
        </div>
      )}
      {course === "pick" && (
        <div className="gl-field">
          <label htmlFor="jd-course">Your course</label>
          <select id="jd-course" value={value.course} aria-describedby="jd-hint" onChange={(e) => set({ course: e.target.value })}>
            <option value="">Not now</option>
            {prompt.knownCourses.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      )}
      {course === "type" && (
        <div className="gl-field">
          <label htmlFor="jd-course">Your course</label>
          <input id="jd-course" type="text" autoComplete="off" maxLength={120} value={value.course}
                 aria-describedby="jd-hint" placeholder="e.g. Maths" onChange={(e) => set({ course: e.target.value })} />
        </div>
      )}
      {keyLabel !== null && (
        <div className="gl-field">
          <label htmlFor="jd-key">{keyLabel}</label>
          <input id="jd-key" type="text" autoComplete="off" maxLength={60} value={value.key}
                 aria-describedby="jd-hint" onChange={(e) => set({ key: e.target.value })} />
        </div>
      )}
    </fieldset>
  );
}
