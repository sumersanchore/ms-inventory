import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
  },
  test: {
    globals: true,
    environment: "node",
    include: process.env.MS_TEST_DB === "1" ? ["tests/db/**/*.test.ts"] : ["src/**/*.test.ts", "tests/unit/**/*.test.ts"],
    exclude: ["**/node_modules/**", "**/.next/**", "**/dist/**",  "tests/e2e/**"],
  },
});
