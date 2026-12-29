import { execFileSync } from "node:child_process";
import type { Page } from "@playwright/test";

const ADMIN_EMAIL = "e2e-admin@example.com";
const ADMIN_PASSWORD = "e2e-admin-passphrase";

function readSetupCode(dataDir: string): { needed: boolean; code?: string } {
  const output = execFileSync(
    "bun",
    [
      "-e",
      'import { prepareSetupCode } from "./packages/core/src/index.ts"; console.log(JSON.stringify(await prepareSetupCode(process.env)));',
    ],
    {
      env: { ...process.env, PRESS_DATA_DIR: dataDir },
      encoding: "utf8",
    },
  );
  const parsed = JSON.parse(output.trim()) as { needed?: boolean; code?: string; error?: string };
  if (parsed.error) throw new Error(parsed.error);
  return { needed: Boolean(parsed.needed), code: parsed.code };
}

/** Ensures the Playwright page context has a real authenticated Admin session cookie. */
export async function signInAsAdmin(page: Page): Promise<void> {
  const dataDir = process.env.PRESS_E2E_DATA_DIR;
  if (!dataDir) throw new Error("PRESS_E2E_DATA_DIR is not set");

  const origin = "http://127.0.0.1:4400";
  for (let attempt = 0; attempt < 4; attempt++) {
    const setup = readSetupCode(dataDir);
    if (setup.needed && setup.code) {
      const res = await page.request.post("/_press/api/auth/setup", {
        headers: { origin },
        data: {
          code: setup.code,
          email: ADMIN_EMAIL,
          name: "E2E Admin",
          password: ADMIN_PASSWORD,
        },
      });
      if (res.ok()) return;
    } else {
      const loginRes = await page.request.post("/_press/api/auth/login", {
        headers: { origin },
        data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
      });
      if (loginRes.ok()) return;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("E2E admin sign-in failed after retries");
}
