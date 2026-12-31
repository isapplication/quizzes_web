"use client";

import { Minus, Plus } from "lucide-react";
import { type ReactNode, useId } from "react";
import type { Say } from "@/lib/say";

/*
 * The buttons the skill games share. A locked button is aria-disabled and not disabled, so a keyboard reader does not lose
 * their place each time the server is asked.
 */

export function SkButton({ onPress, isLocked, isPressed, label, className = "", children }: {
  onPress: (button: HTMLButtonElement) => void; isLocked: boolean; isPressed?: boolean; label?: string; className?: string; children: ReactNode;
}) {
  return (
    <button type="button" className={"sk-btn " + className} aria-disabled={isLocked || undefined} aria-pressed={isPressed} aria-label={label}
            onClick={(e) => { if (!isLocked) onPress(e.currentTarget); }}>
      {children}
    </button>
  );
}

/** A number with − on the left and + on the right, also in languages written from right to left. */
export function Counter({ name, value, least, most, isLocked, onSet, say, shown }: {
  name: string; value: number; least: number; most: number; isLocked: boolean; onSet: (value: number) => void; say: Say; shown?: string;
}) {
  return (
    <div className="sk-counter" role="group" aria-label={name}>
      <span className="sk-name">{name}</span>
      <span className="sk-steps" dir="ltr">
        <SkButton isLocked={isLocked || value <= least} label={say("{name}: one less", { name })} onPress={() => onSet(value - 1)}><Minus aria-hidden="true" /></SkButton>
        <output aria-live="polite">{shown ?? value}</output>
        <SkButton isLocked={isLocked || value >= most} label={say("{name}: one more", { name })} onPress={() => onSet(value + 1)}><Plus aria-hidden="true" /></SkButton>
      </span>
    </div>
  );
}

/** A slider with − and + beside it: a finger drags, a keyboard steps. */
export function SkSlider({ name, value, least, most, step = 1, isLocked, onSet, say, shown }: {
  name: string; value: number; least: number; most: number; step?: number; isLocked: boolean; onSet: (value: number) => void; say: Say; shown: string;
}) {
  const id = useId();
  return (
    <div className="sk-slider">
      <label htmlFor={id}>{name}</label>
      <span className="sk-steps" dir="ltr">
        <SkButton isLocked={isLocked || value <= least} label={say("{name}: one less", { name })} onPress={() => onSet(Math.max(least, value - step))}><Minus aria-hidden="true" /></SkButton>
        <input id={id} type="range" min={least} max={most} step={step} value={value} aria-valuetext={shown} disabled={isLocked}
               onChange={(e) => onSet(Number(e.target.value))} />
        <SkButton isLocked={isLocked || value >= most} label={say("{name}: one more", { name })} onPress={() => onSet(Math.min(most, value + step))}><Plus aria-hidden="true" /></SkButton>
        <output htmlFor={id}>{shown}</output>
      </span>
    </div>
  );
}
