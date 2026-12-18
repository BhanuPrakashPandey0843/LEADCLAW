import { defineConfig } from "vitest/config";

/**
 * Unit tests only. The e2e folder holds Playwright specs, which run with `pnpm test:e2e`,
 * so Vitest must not load them.
 */
export default defineConfig({
  test: {
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["**/node_modules/**", "**/.next/**", "e2e/**"],
  },
});
