/**
 * Gap 61, what a teacher pastes into an AI assistant (Claude Desktop and other MCP clients) so it can read their quizzes. The
 * token itself is never put in the sample: the teacher pastes their own, once, where the assistant keeps its settings.
 */
export function mcpConfig(origin: string, scriptPath = "/path/to/quiz-mcp.mjs"): string {
  return JSON.stringify({
    mcpServers: {
      quiz: {
        command: "node",
        args: [scriptPath],
        env: { QUIZ_URL: origin.replace(/\/+$/, ""), QUIZ_TOKEN: "PASTE_YOUR_TOKEN_HERE" },
      },
    },
  }, null, 2);
}
