import path from "node:path";
import { defineConfig } from "vitest/config";

// Next compiles the app itself; this only tells the tests to use React's automatic JSX runtime, so a test can render a
// component (tsconfig keeps "jsx": "preserve" for Next). The alias matches tsconfig's "@/*" so a test can import a
// component that uses it (most use relative imports instead, so this previously went unneeded).
export default defineConfig({
  esbuild: { jsx: "automatic" },
  // Every language's words are loaded before a test, so sayIn("fr") speaks French at once.
  test: { setupFiles: ["src/test/loadWords.ts"] },
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
});
