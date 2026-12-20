import js from "@eslint/js";
import tseslint from "typescript-eslint";
import nextPlugin from "eslint-config-next/core-web-vitals";
import prettierConfig from "eslint-config-prettier";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**", "**/.next/**", "**/dist/**", "**/.tools/**",
      ".old-workspace-node_modules/**", ".pgdata/**", ".backups/**",
      "public/sw.js", "next-env.d.ts", "dev-docs/**", "playwright-report/**", "test-results/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...nextPlugin.map((config) => ({ ...config, files: ["src/**/*.{ts,tsx}"] })),
  {
    files: ["**/*.mjs"],
    languageOptions: {
      globals: Object.fromEntries(["Buffer", "console", "process", "URL", "setInterval", "clearInterval"].map((name) => [name, "readonly"])),
    },
  },
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
  prettierConfig,
);
