import { configDefaults, defineConfig } from "vitest/config";

const code = "{ts,tsx,mts,cts,js,jsx,mjs,cjs}";

export default defineConfig({
  test: {
    include: [`packages/**/*.{test,spec}.${code}`, `scripts/**/*.{test,spec}.${code}`],
    exclude: [...configDefaults.exclude, "**/dist/**"],
    allowOnly: !process.env.CI,
    coverage: {
      provider: "v8",
      // Naming the files makes those without any test count as uncovered.
      include: [`packages/core/src/**/*.${code}`],
      exclude: [`**/*.{test,spec}.${code}`],
      thresholds: { lines: 80 },
    },
  },
});
