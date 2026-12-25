import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts"],
    allowOnly: !process.env.CI,
    coverage: {
      provider: "v8",
      // Naming the files makes those without any test count as uncovered.
      include: ["packages/core/src/**/*.{ts,tsx}"],
      exclude: ["**/*.test.{ts,tsx}"],
      thresholds: { lines: 80 },
    },
  },
});
