import { describe, expect, it } from "vitest";
import { mcpConfig } from "../../lib/assistantConfig";

describe("assistant config", () => {
  it("names the server, the address and a placeholder, never a token", () => {
    const parsed = JSON.parse(mcpConfig("https://app.example.org/"));
    expect(parsed.mcpServers.quizplayo.env.QUIZPLAYO_URL).toBe("https://app.example.org");
    expect(parsed.mcpServers.quizplayo.env.QUIZPLAYO_TOKEN).toBe("PASTE_YOUR_TOKEN_HERE");
    expect(JSON.stringify(parsed)).not.toMatch(/qpai_/);
  });
});
