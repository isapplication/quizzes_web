"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import type { SkillChecked } from "@/lib/skillGames/round";
import type { SkillRoundProps } from "./SkillRound";

/** Fetched when the first skill game comes up: a quiz without one never downloads it. */
export const SkillRoundLazy = dynamic(() => import("./SkillRound"), {
  ssr: false,
  loading: () => <div aria-busy="true" style={{ minHeight: 420 }} />,
}) as <Checked extends SkillChecked>(props: SkillRoundProps<Checked>) => ReactNode;
