import { defineConfig } from "vitest/config";

// Next compiles the app itself; this only tells the tests to use React's automatic JSX runtime, so a test can render a
// component (tsconfig keeps "jsx": "preserve" for Next).
export default defineConfig({
  esbuild: { jsx: "automatic" },
});
