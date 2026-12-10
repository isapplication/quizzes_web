/**
 * Gap 61, what a teacher pastes into an AI assistant (Claude Desktop and other MCP clients) so it can read their quizzes. The
 * token itself is never put in the sample: the teacher pastes their own, once, where the assistant keeps its settings.
 */
export function mcpConfig(origin: string, scriptPath = "/path/to/quizplayo-mcp.mjs"): string {
  return JSON.stringify({
    mcpServers: {
      quizplayo: {
        command: "node",
        args: [scriptPath],
        env: { QUIZPLAYO_URL: origin.replace(/\/+$/, ""), QUIZPLAYO_TOKEN: "PASTE_YOUR_TOKEN_HERE" },
      },
    },
  }, null, 2);
}
