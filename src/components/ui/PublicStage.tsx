"use client";

import { createContext, type ReactNode } from "react";
import { LookScene } from "@/components/theme/LookScene";
import { Figure, Podium } from "./Toys";

/** True inside the public pages (SiteChrome's PublicShell), where a message or a form stands under a lit stage. */
export const OnPublicPage = createContext(false);

/** The stage at the top of a public page: its heading and the characters. The card that follows sits on its edge. */
export function StageHead({ title, titleId, logo, children }: { title: ReactNode; titleId?: string; logo?: ReactNode; children?: ReactNode }) {
  return (
    <div className="pub-stage">
      <LookScene at="stage" />
      {logo}
      <h1 id={titleId}>{title}</h1>
      {children}
      <Podium />
    </div>
  );
}

/** The stage over a message card, which has its own heading. */
export function StatusFigure() {
  return <div className="pub-stage is-status" aria-hidden="true"><LookScene at="stage" /><Figure character={4} className="j-solo" /></div>;
}
