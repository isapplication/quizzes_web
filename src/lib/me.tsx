"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { api, ApiError } from "./api";
import type { ClassGroup } from "./classGroups";
import { clearTabKey, onSignedOutEverywhere, setTabKey, tabKey } from "./tab";
import { useSay } from "@/lib/say";
import { ErrorState, LoadingState } from "@/components/ui/States";
import { useThemeSwitch } from "@/theme/ThemeProvider";

/** How the page where students join a live game looks (the Quiz API's JoinLook), picked by the platform team. */
export type JoinLook = "SIDE_PANEL" | "CENTRE_STAGE";

/** A school's own branding (Brand settings): file addresses are null when the school has not uploaded one. */
export interface SchoolBrand {
  colors: { primary?: string; secondary?: string; accent?: string };
  logoUrl: string | null;
  iconUrl: string | null;
  termsUrl: string | null;
  termsName: string | null;
  /** The school's picture behind live game screens (wave2-plan.md, W27). */
  backgroundUrl?: string | null;
  /** Missing means the side panel. */
  joinLook?: JoinLook;
  /** The theme the platform team gave this school alone; null follows the platform's. */
  siteTheme?: string | null;
}

/** PLATFORM: a platform console session (no school, no other role). */
export type Role = "STUDENT" | "PARENT" | "CONTENT_REVIEWER" | "TEACHER" | "SCHOOL_ADMIN" | "PLATFORM";

export interface Me {
  /** Null for a platform console session. */
  userId: string | null;
  name: string;
  role: Role;
  roles: Role[];
  grade: number | null;
  /** The codes of this person's classes; show their names with {@code myGroups}. */
  classes: string[];
  /** The same classes with their names; missing on an older server. */
  classGroups?: ClassGroup[];
  locale: string;
  /** The workspace; for a platform console session a stand-in with id null, kind PLATFORM and no brand. */
  school: {
    id: string | null;
    name: string;
    theme: Record<string, string>;
    status: string;
    code: string | null;
    /** SCHOOL, or INDEPENDENT: a teacher's personal workspace (no school page, no student accounts). */
    kind: "SCHOOL" | "INDEPENDENT" | "PLATFORM";
    brand: SchoolBrand | null;
    /** How the school's people sign in: SCHOOL_PORTAL, EMAIL_CODE (staff), PASSWORD (students). */
    signInMethods: string[];
    /** The grades it teaches; empty for a personal workspace whose teacher hasn't picked them yet. */
    grades: number[];
    /** Part run P44: the arcade games this school allows in assignments and solo practice. */
    arcadeGames: string[];
    /** The school has switched its houses on. */
    houses?: boolean;
  };
  /** For someone who came from their school's own system: where to go back to; otherwise null. */
  schoolSystemUrl: string | null;
  devTools: boolean;
  /** Signed in to the platform console (an email on its allowlist, then the emailed code), and still on the list. */
  platformTeam: boolean;
  /** How this person signed in this time: SSO, PASSWORD, EMAIL_CODE, SIGN_UP, PLATFORM or SWITCH. */
  signedInWith: string;
  /** Their IS Quiz account (teachers and admins); null for students and school-portal sign-ins. */
  account: { email: string; verified: boolean; workspaces: number } | null;
  /** The server sends emails. False: they are only stored (Communication), so screens never say "we emailed". */
  mailOn: boolean;
  /** Staff of a server that has folders, favourites and the trash switched on (missing from an older server). */
  quizFolders?: boolean;
  /** Word lists (language learning) are switched on and are for this person: staff or a student of a school. */
  wordLists?: boolean;
  /** Cube Lines is switched on and this person teaches, so they may host it (missing from an older server). */
  cubeLines?: boolean;
  /** Turn and find is switched on and this person teaches: 3D objects in the editor, and the 3D maths sets. */
  turnAndFind?: boolean;
  /** This teacher may add skill games to a quiz; false also on an older server. */
  skillGames?: boolean;
  /** The same for Tower teams. */
  towerTeams?: boolean;
  /** The same for Globe Trek. */
  globeTrek?: boolean;
  /** A teacher's list of first steps on the home page; null or missing when this person has none. */
  firstSteps?: "SHOWN" | "HIDDEN" | null;
  /** This teacher may write stories; false also on an older server. */
  stories?: boolean;
  /** This teacher makes courses in the course builder instead of the older form. */
  courseBuilder?: boolean;
  /** This teacher may give a quiz its own theme; false also on an older server. */
  quizThemes?: boolean;
  /** Ready for revision is switched on and this person teaches in a school; missing on an older server. */
  revision?: boolean;
  /** Teachers and admins of a school whose server has staff groups and shared folders switched on. */
  staffGroups?: boolean;
  /** The grades this person said they teach, from the workspace's grades; empty until they have chosen. */
  teachGrades: number[];
}

/** A platform console session: it belongs to no school and opens only the console. */
export function isConsoleSession(me: Me): boolean {
  return me.role === "PLATFORM";
}

export function isIndependent(me: Me): boolean {
  return me.school.kind === "INDEPENDENT";
}

export function isSchoolAdmin(me: Me): boolean {
  return me.roles.includes("SCHOOL_ADMIN");
}

export function isStaff(me: Me): boolean {
  return me.roles.some((r) => r === "TEACHER" || r === "SCHOOL_ADMIN" || r === "CONTENT_REVIEWER");
}

const MeContext = createContext<Me | null>(null);

/** Who is signed in, or null on a page anyone can open. */
export function useMeIfSignedIn(): Me | null {
  return useContext(MeContext);
}

export function useMe(): Me {
  const me = useContext(MeContext);
  if (!me) throw new Error("useMe outside a signed-in page");
  return me;
}

/**
 * Whose look a screen shows (the Quiz API's ShownBrand): your own pages follow your school; a game follows the
 * school hosting it. "quiz" means IS Quiz's own look.
 */
export interface ShownBrand {
  owner: "school" | "quiz";
  name: string | null;
  logoUrl: string | null;
  iconUrl: string | null;
  theme: Record<string, string>;
  /** The school's picture behind live game screens; null shows the look's own art. */
  backgroundUrl?: string | null;
  /** Missing means the side panel. */
  joinLook?: JoinLook;
  /** The theme the platform team gave this school alone; null follows the platform's. */
  siteTheme?: string | null;
}

const THEME_VARIABLES = /^--(pc|plc|pgc|sc|slc|tc|tlc|fc|flc|success|warning|danger)$/;

/** Your own school's look, for screens that follow you rather than what is on them. */
export function ownBrand(me: Me): ShownBrand {
  return {
    owner: "school",
    name: me.school.name,
    logoUrl: me.school.brand?.logoUrl ?? null,
    iconUrl: me.school.brand?.iconUrl ?? null,
    theme: me.school.theme ?? {},
    joinLook: me.school.brand?.joinLook,
    siteTheme: me.school.brand?.siteTheme,
  };
}

/** Back to IS Quiz's own colours (drops every school colour set by applyTheme). */
export function resetTheme() {
  const style = document.documentElement.style;
  for (const name of Array.from(style)) {
    if (THEME_VARIABLES.test(name)) style.removeProperty(name);
  }
}

/** Applies the school's School Setup colours over the IS Quiz defaults (only known theme variables). */
export function applyTheme(theme: Record<string, string>) {
  const allowed = THEME_VARIABLES;
  for (const [name, value] of Object.entries(theme)) {
    if (allowed.test(name) && /^[#(),.%\w\s-]+$/.test(value)) {
      document.documentElement.style.setProperty(name, value);
    }
  }
}

/** Uses the school's own browser icon, or IS Quiz's when it has none. */
export function applyIcon(iconUrl: string | null | undefined) {
  let link = document.querySelector<HTMLLinkElement>("link[rel='icon'][data-school]");
  if (!iconUrl) {
    link?.remove();
    return;
  }
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    link.dataset.school = "1";
    document.head.appendChild(link);
  }
  link.href = iconUrl;
}

/** Loads the signed-in person; sends anyone not signed in to the sign-in page, then back here. */
/**
 * Gap 60: a guest host has no account, so this is a stand-in for the host screen's few uses of the signed-in person (a language
 * and a school name). It grants nothing: the server alone decides what a request may do, and the guest's only key is the host link.
 */
export function GuestMeProvider({ children }: { children: React.ReactNode }) {
  const me: Me = {
    userId: null, name: "Guest host", role: "TEACHER", roles: [], grade: null, classes: [],
    locale: typeof navigator === "undefined" ? "en" : navigator.language || "en",
    school: { id: null, name: "", theme: {}, status: "ACTIVE", code: null, kind: "INDEPENDENT", brand: null, signInMethods: [], grades: [], arcadeGames: ["OASIS", "PEARL_DIVE"] },
    schoolSystemUrl: null, devTools: false, platformTeam: false, signedInWith: "GUEST", account: null, mailOn: false, teachGrades: [],
  };
  return <MeContext.Provider value={me}>{children}</MeContext.Provider>;
}

export function MeProvider({ children }: { children: React.ReactNode }) {
  const say = useSay();
  const [me, setMe] = useState<Me | null>(null);
  const { forSchool } = useThemeSwitch();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => onSignedOutEverywhere(() => {
    clearTabKey();
    window.location.href = "/";
  }), []);

  useEffect(() => {
    // A tab opened without a key (a new tab, a bookmark) takes the cookie's session as its own, so it stays this
    // person when someone else signs in from another tab.
    const claim = tabKey()
      ? Promise.resolve()
      : api<{ key: string }>("/api/v1/auth/tab", { method: "POST" }).then((r) => setTabKey(r.key)).catch(() => undefined);
    claim
      .then(() => api<Me>("/api/v1/me"))
      .then((m) => {
        // A console session opens nothing but the console.
        if (isConsoleSession(m) && !window.location.pathname.startsWith("/platform")) {
          window.location.href = "/platform";
          return;
        }
        applyTheme(m.school.theme ?? {});
        applyIcon(m.school.brand?.iconUrl);
        forSchool(m.school.brand?.siteTheme);
        setMe(m);
      })
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.status === 401) {
          if (window.location.pathname.startsWith("/platform")) {
            window.location.href = "/platform/sign-in";
            return;
          }
          const next = window.location.pathname + window.location.search;
          window.location.href = "/sign-in?next=" + encodeURIComponent(next);
          return;
        }
        setError(e instanceof Error ? e.message : "IS Quiz could not load your account.");
      });
  }, [forSchool]);

  if (error) {
    return (
      <main className="page">
        <ErrorState message={say.known(error)} onRetry={() => window.location.reload()} />
      </main>
    );
  }
  if (!me) {
    return (
      <main className="page">
        <LoadingState label={say("Loading your account")} />
      </main>
    );
  }
  return <MeContext.Provider value={me}>{children}</MeContext.Provider>;
}
