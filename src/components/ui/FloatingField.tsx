"use client";

import { useSay } from "@/lib/say";
import { useId, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

/**
 * A text-style field whose label sits inside the box until the field is focused or filled, then floats to a
 * small caption above the border (the look approved in the floating-label prototype). Built on the site's own
 * `.ffield` rules in globals.css, which use the same colour tokens as every other control.
 */
function Shell({ icon, floated, trailing, children }: { icon?: ReactNode; floated?: boolean; trailing?: ReactNode; children: ReactNode }) {
  return (
    <div className={"ffield" + (icon ? " ffield-icon" : "") + (floated ? " floated" : "")}>
      {icon && <span className="ffield-icon-slot" aria-hidden="true">{icon}</span>}
      {children}
      {trailing}
    </div>
  );
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "placeholder"> & {
  label: string;
  icon?: ReactNode;
  id?: string;
  /** Pass true for inputs that always carry a visible value (type="date", type="datetime-local") so the label stays floated. */
  floated?: boolean;
};

/** A floating-label `<input>` — every type except password (use `FloatingPasswordInput`) and checkbox/radio/file/range/color, which keep their plain inline label. */
export function FloatingInput({ label, icon, id, required, floated, ...rest }: InputProps) {
  const say = useSay();
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <Shell icon={icon} floated={floated}>
      <input id={fieldId} placeholder=" " required={required} {...rest} />
      <label htmlFor={fieldId}>{say.known(label)}{required && <span className="ffield-req" aria-hidden="true"> *</span>}</label>
    </Shell>
  );
}

type PasswordProps = {
  label?: string;
  id?: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: "current-password" | "new-password";
  required?: boolean;
  describedBy?: string;
  icon?: ReactNode;
};

/** A floating-label password field with a working show/hide toggle (mirrors `PasswordInput`'s a11y pattern). */
export function FloatingPasswordInput({ label = "Password", id, value, onChange, autoComplete, required = true, describedBy, icon }: PasswordProps) {
  const say = useSay();
  const autoId = useId();
  const fieldId = id ?? autoId;
  const [shown, setShown] = useState(false);
  return (
    <Shell icon={icon}>
      <input id={fieldId} type={shown ? "text" : "password"} placeholder=" " autoComplete={autoComplete} required={required}
             value={value} aria-describedby={describedBy} onChange={(e) => onChange(e.target.value)} />
      <label htmlFor={fieldId}>{say.known(label)}{required && <span className="ffield-req" aria-hidden="true"> *</span>}</label>
      <button type="button" className="ffield-eye" aria-label={shown ? say("Hide password") : say("Show password")} aria-pressed={shown}
              onClick={() => setShown((s) => !s)}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          {shown ? (
            <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                  d="M3 3l18 18M10.6 5.1A10.6 10.6 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1M6.6 6.6C3.9 8.4 2 12 2 12s3.5 7 10 7a9.8 9.8 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2" />
          ) : (
            <>
              <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                    d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
            </>
          )}
        </svg>
      </button>
    </Shell>
  );
}

type TextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id" | "placeholder"> & {
  label: string;
  id?: string;
};

/** A floating-label `<textarea>`. */
export function FloatingTextarea({ label, id, required, ...rest }: TextareaProps) {
  const say = useSay();
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <Shell>
      <textarea id={fieldId} placeholder=" " required={required} {...rest} />
      <label htmlFor={fieldId}>{say.known(label)}{required && <span className="ffield-req" aria-hidden="true"> *</span>}</label>
    </Shell>
  );
}

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> & {
  label: string;
  icon?: ReactNode;
  id?: string;
};

/** A floating-label `<select>`. A select always carries a value, so its label stays floated, like a date input. */
export function FloatingSelect({ label, icon, id, required, children, ...rest }: SelectProps) {
  const say = useSay();
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <Shell icon={icon} floated trailing={
      <span className="ffield-chev" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
      </span>
    }>
      <select id={fieldId} required={required} {...rest}>{children}</select>
      <label htmlFor={fieldId}>{say.known(label)}{required && <span className="ffield-req" aria-hidden="true"> *</span>}</label>
    </Shell>
  );
}
