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

/**
 * A system that serves every address from one place but on its own paths: the base (scheme, host and port) and a
 * path for each address. `{school}` in a path stands for the school's id, so one set of paths fits every school.
 */
export interface SystemParts {
  base: string;
  issuerPath: string;
  signInPath: string;
  rosterPath: string;
  eventsPath: string;
}

export const SCHOOL_PLACEHOLDER = "{school}";

/** The full addresses a base and its paths give, with `{school}` filled in. An empty issuer path means the base itself. */
export function addressesFromParts(parts: SystemParts, schoolId: string): SystemAddresses {
  const base = parts.base.trim().replace(/\/+$/, "");
  const join = (raw: string) => {
    const path = raw.trim();
    if (!base || !path) return "";
    return base + (path.startsWith("/") ? "" : "/") + path.split(SCHOOL_PLACEHOLDER).join(schoolId);
  };
  const issuerPath = parts.issuerPath.trim();
  return {
    issuer: base && !issuerPath ? base : join(parts.issuerPath),
    signInUrl: join(parts.signInPath),
    rosterUrl: join(parts.rosterPath),
    eventsUrl: join(parts.eventsPath),
  };
}

/**
 * The saved addresses split back into a base and paths, so the form can show them that way. Null when they are not
 * all on one origin (then only the four full addresses can describe them) or when one of them is not an address.
 */
export function partsFromAddresses(a: SystemAddresses, schoolId: string): SystemParts | null {
  const filled = [a.issuer, a.signInUrl, a.rosterUrl, a.eventsUrl].map((u) => u.trim()).filter((u) => u !== "");
  if (filled.length === 0) return null;
  let origin: string;
  try {
    origin = new URL(filled[0]).origin;
  } catch {
    return null;
  }
  const sameOrigin = (u: string) => {
    try {
      return new URL(u).origin === origin;
    } catch {
      return false;
    }
  };
  if (!filled.every(sameOrigin)) return null;
  const path = (raw: string) => {
    const u = raw.trim();
    if (u === "") return "";
    const rest = u.slice(origin.length);
    return schoolId ? rest.split(schoolId).join(SCHOOL_PLACEHOLDER) : rest;
  };
  return {
    base: origin,
    issuerPath: path(a.issuer),
    signInPath: path(a.signInUrl),
    rosterPath: path(a.rosterUrl),
    eventsPath: path(a.eventsUrl),
  };
}

/**
 * The same rule for the field's `pattern`. Browsers read a pattern with the `v` flag, where a bare "/" inside [...] is an
 * error and the whole pattern is then ignored, so every slash is escaped. Spaces around the address are trimmed on save.
 */
export const BASE_PATTERN = String.raw`\s*https?:\/\/[^\/?#\s]+\/*\s*`;

/** True when the base carries nothing but scheme, host and port: a path or a query there would double up with the paths. */
export function isBaseOnly(raw: string): boolean {
  const v = raw.trim().replace(/\/+$/, "");
  if (!v) return false;
  try {
    return new URL(v).origin === v;
  } catch {
    return false;
  }
}

/** True when the saved addresses are exactly the ones the base address gives, so one box is enough to show them. */
export function followsBase(a: { issuer: string; signInUrl: string; rosterUrl?: string | null; eventsUrl?: string | null }): boolean {
  const d = addressesFromBase(a.issuer);
  return a.signInUrl === d.signInUrl && (a.rosterUrl ?? "") === d.rosterUrl && (a.eventsUrl ?? "") === d.eventsUrl;
}
