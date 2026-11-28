import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    testTimeout: 15000,
    include: ["tests/**/*.{test,spec}.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "lcov"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.d.ts",
        // The root layout is exercised end to end by Playwright.
        "src/app/**/layout.tsx",
        // Type-only module: no runtime code to cover.
        "src/components/chat/types.ts",
      ],
      thresholds: {
        lines: 97,
        statements: 97,
        functions: 90,
        branches: 90,
        // The pure domain model carries the product's claims, so it is held to a higher bar.
        "src/domain/**": { lines: 98, statements: 98, functions: 100, branches: 93 },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
