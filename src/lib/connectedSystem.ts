/**
 * A school system's addresses, all built from its one base address (the issuer it signs with). These are the paths
 * the International Schooling SMS serves; another system sets each address separately instead.
 */
export interface SystemAddresses {
  issuer: string;
  signInUrl: string;
  rosterUrl: string;
  eventsUrl: string;
}

export function addressesFromBase(raw: string): SystemAddresses {
  const base = raw.trim().replace(/\/+$/, "");
  if (!base) return { issuer: "", signInUrl: "", rosterUrl: "", eventsUrl: "" };
  return {
    issuer: base,
    signInUrl: base + "/quizzes-games/launch",
    rosterUrl: base + "/api/v1/quizzes-games/roster",
    eventsUrl: base + "/api/v1/quizzes-games/events",
  };
}

/** True when the saved addresses are exactly the ones the base address gives, so one box is enough to show them. */
export function followsBase(a: { issuer: string; signInUrl: string; rosterUrl?: string | null; eventsUrl?: string | null }): boolean {
  const d = addressesFromBase(a.issuer);
  return a.signInUrl === d.signInUrl && (a.rosterUrl ?? "") === d.rosterUrl && (a.eventsUrl ?? "") === d.eventsUrl;
}
