// Shared ESLint config for apps/worker and packages/*.
// apps/web keeps its own config (eslint-config-next) and is ignored here.
import js from "@eslint/js";
import tseslint from "typescript-eslint";

const restrict = (paths, message) => ({
  "no-restricted-imports": ["error", { paths: paths.map((name) => ({ name, message })) }],
});

export default tseslint.config(
  { ignores: ["**/node_modules/**", "**/dist/**", "**/.next/**", "apps/web/**", "docs/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },

  // Boundary rules from the architecture (see README "Import rules").
  // Only packages/ai may import an LLM SDK.
  {
    files: ["apps/**/*.{ts,tsx}", "packages/!(ai)/**/*.{ts,tsx}"],
    rules: restrict(["@anthropic-ai/sdk"], "Only packages/ai may import an LLM SDK."),
  },
  // connectors and ai never import each other.
  {
    files: ["packages/connectors/**/*.ts"],
    rules: restrict(["@leadclaw/ai"], "connectors must not import ai."),
  },
  {
    files: ["packages/ai/**/*.ts"],
    rules: restrict(["@leadclaw/connectors"], "ai must not import connectors."),
  },
  // core is the pure domain layer: it imports no other workspace package.
  {
    files: ["packages/core/**/*.ts"],
    rules: restrict(
      ["@leadclaw/ai", "@leadclaw/db", "@leadclaw/connectors", "@leadclaw/observability"],
      "core must not import other workspace packages.",
    ),
  },
);
