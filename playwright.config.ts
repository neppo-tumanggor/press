import { defineConfig, devices } from "@playwright/test";

const port = 4400;

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  use: { baseURL: `http://127.0.0.1:${port}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "bun run build && bun packages/web/dist/server/entry.mjs",
    url: `http://127.0.0.1:${port}`,
    env: { HOST: "127.0.0.1", PORT: String(port) },
    reuseExistingServer: false,
  },
});
