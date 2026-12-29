import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig, devices } from "@playwright/test";

const port = 4400;
const dataDir = process.env.PRESS_E2E_DATA_DIR || mkdtempSync(join(tmpdir(), "press-e2e-"));
process.env.PRESS_E2E_DATA_DIR = dataDir;

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  use: { baseURL: `http://127.0.0.1:${port}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "bun run build && bun run db:migrate && bun packages/web/dist/server/entry.mjs",
    url: `http://127.0.0.1:${port}`,
    env: { HOST: "127.0.0.1", PORT: String(port), PRESS_DATA_DIR: dataDir },
    reuseExistingServer: false,
  },
});
