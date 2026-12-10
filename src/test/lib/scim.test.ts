import { describe, expect, it } from "vitest";
import { liveTokens, scimUrl, tokenProblem, tokenState, ScimToken } from "../../lib/scim";

const t = (over: Partial<ScimToken> = {}): ScimToken => ({ tokenId: "1", label: "Directory", createdAt: "2026-01-01T00:00:00Z", lastUsedAt: null, revokedAt: null, ...over });

describe("scim page helpers", () => {
  it("joins the origin and the path with one slash", () => {
    expect(scimUrl("https://quiz.example.org/", "/api/v1/scim/v2")).toBe("https://quiz.example.org/api/v1/scim/v2");
  });
  it("counts only live tokens", () => {
    expect(liveTokens([t(), t({ revokedAt: "2026-02-01T00:00:00Z" })])).toHaveLength(1);
  });
  it("explains why a token cannot be made", () => {
    expect(tokenProblem("  ", [])).toContain("Name the token");
    expect(tokenProblem("x".repeat(61), [])).toContain("60");
    expect(tokenProblem("ok", Array.from({ length: 5 }, () => t()))).toContain("Revoke");
    expect(tokenProblem("ok", Array.from({ length: 5 }, () => t({ revokedAt: "2026-02-01T00:00:00Z" })))).toBeNull();
  });
  it("says what became of a token", () => {
    expect(tokenState(t({ revokedAt: "2026-02-01T00:00:00Z" }))).toBe("Revoked");
    expect(tokenState(t())).toBe("Never used");
    expect(tokenState(t({ lastUsedAt: "2026-02-01T00:00:00Z" }))).toContain("Last used");
  });
});
