import { pageTag } from "./pageTag";

/** Gap 63: SCIM provisioning page helpers. The Quiz API makes and checks the tokens; these only shape what the admin reads. */
export interface ScimToken { tokenId: string; label: string; createdAt: string; lastUsedAt: string | null; revokedAt: string | null; token?: string | null }
export interface ScimOverview { path: string; tokens: ScimToken[] }

export const MAX_LIVE_TOKENS = 5;

/** The address an identity provider calls: where Quiz is open, plus the SCIM path. */
export function scimUrl(origin: string, path: string): string {
  return origin.replace(/\/+$/, "") + path;
}

export function liveTokens(tokens: ScimToken[]): ScimToken[] {
  return tokens.filter((t) => !t.revokedAt);
}

/** Why a token cannot be made now, or null. */
export function tokenProblem(label: string, tokens: ScimToken[]): string | null {
  const l = label.trim();
  if (!l) return "Name the token, for example the name of your identity provider.";
  if (l.length > 60) return "Use 60 characters or fewer for the name.";
  if (liveTokens(tokens).length >= MAX_LIVE_TOKENS) return "You can have " + MAX_LIVE_TOKENS + " live tokens. Revoke one first.";
  return null;
}

export function tokenState(t: ScimToken): string {
  if (t.revokedAt) return "Revoked";
  return t.lastUsedAt ? "Last used " + new Date(t.lastUsedAt).toLocaleString(pageTag()) : "Never used";
}
