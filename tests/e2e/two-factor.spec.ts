import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { totpCode, totpStep } from "../../packages/core/src/identity/domain/totp.ts";
import { signInAsAdmin } from "./auth-helper.ts";

const BASE_URL = "http://127.0.0.1:4400";
const USER_EMAIL = "e2e-two-factor@example.com";
const USER_PASSWORD = "e2e-two-factor-passphrase";

function createUser(): string {
  const dataDir = process.env.PRESS_E2E_DATA_DIR;
  if (!dataDir) throw new Error("PRESS_E2E_DATA_DIR is not set");
  const script = `
    import { Database } from "bun:sqlite";
    import { hashUserPassword } from "./packages/core/src/identity/app/crypto.ts";
    import { join } from "node:path";
    const db = new Database(join(process.env.PRESS_DATA_DIR, "press.db"));
    const existing = db.query("SELECT id FROM users WHERE email = ?").get(process.env.TEST_EMAIL);
    if (existing) db.query("DELETE FROM users WHERE email = ?").run(process.env.TEST_EMAIL);
    const id = crypto.randomUUID();
    const hash = await hashUserPassword(process.env.TEST_PASSWORD);
    const now = Date.now();
    db.query("INSERT INTO users (id, email, name, password_hash, role, status, locale, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(
      id, process.env.TEST_EMAIL, "MFA User", hash, "editor", "active", "en", now, now,
    );
    db.close();
    console.log(JSON.stringify({ id }));
  `;
  const output = execFileSync("bun", ["-e", script], {
    env: {
      ...process.env,
      PRESS_DATA_DIR: dataDir,
      TEST_EMAIL: USER_EMAIL,
      TEST_PASSWORD: USER_PASSWORD,
    },
    encoding: "utf8",
  });
  return (JSON.parse(output.trim()) as { id: string }).id;
}

test("two-step verification setup, login codes, and single-use recovery codes work end to end", async ({
  browser,
  page,
}) => {
  test.setTimeout(180000);
  await signInAsAdmin(page);
  const userId = createUser();
  const userContext = await browser.newContext({ baseURL: BASE_URL });
  try {
    const loginResponse = await userContext.request.post("/_press/api/auth/login", {
      headers: { origin: BASE_URL },
      data: { email: USER_EMAIL, password: USER_PASSWORD },
    });
    expect(loginResponse.ok()).toBe(true);
    const setupResponse = await userContext.request.post("/_press/api/auth/two-factor/setup", {
      headers: { origin: BASE_URL },
      data: { password: USER_PASSWORD },
    });
    expect(setupResponse.ok()).toBe(true);
    const { secret } = (await setupResponse.json()) as { secret: string };
    const confirmResponse = await userContext.request.post("/_press/api/auth/two-factor/confirm", {
      headers: { origin: BASE_URL },
      data: { code: totpCode(secret, totpStep(new Date())) },
    });
    expect(confirmResponse.ok()).toBe(true);
    const { recoveryCodes } = (await confirmResponse.json()) as { recoveryCodes: string[] };
    expect(recoveryCodes).toHaveLength(10);
    await userContext.request.post("/_press/api/auth/logout", {
      headers: { origin: BASE_URL },
    });

    const userPage = await userContext.newPage();
    await userPage.goto("/_press/login");
    await userPage.getByLabel("Email").fill(USER_EMAIL);
    await userPage.getByLabel("Password").fill(USER_PASSWORD);
    await userPage.getByRole("button", { name: "Sign in" }).click();
    await expect(userPage.getByText("Enter your verification code")).toBeVisible();
    await userPage.getByLabel("6-digit code").fill("000000");
    await userPage.getByRole("button", { name: "Verify" }).click();
    await expect(userPage.getByRole("alert")).toContainText("The code is not valid");
    await userPage.getByLabel("6-digit code").fill(totpCode(secret, totpStep(new Date()) + 1));
    await userPage.getByRole("button", { name: "Verify" }).click();
    await expect(userPage).toHaveURL(/\/_press$/);
    await expect(userPage.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();

    await userPage.getByRole("button", { name: "Sign out" }).click();
    await expect(userPage).toHaveURL(/\/_press\/login$/);
    await userPage.getByLabel("Email").fill(USER_EMAIL);
    await userPage.getByLabel("Password").fill(USER_PASSWORD);
    await userPage.getByRole("button", { name: "Sign in" }).click();
    await userPage.getByRole("button", { name: "Use a recovery code" }).click();
    await userPage.getByLabel("Recovery code").fill(recoveryCodes[0] ?? "");
    await userPage.getByRole("button", { name: "Verify" }).click();
    await expect(userPage).toHaveURL(/\/_press$/);

    await userPage.getByRole("button", { name: "Sign out" }).click();
    await userPage.getByLabel("Email").fill(USER_EMAIL);
    await userPage.getByLabel("Password").fill(USER_PASSWORD);
    await userPage.getByRole("button", { name: "Sign in" }).click();
    await userPage.getByRole("button", { name: "Use a recovery code" }).click();
    await userPage.getByLabel("Recovery code").fill(recoveryCodes[0] ?? "");
    await userPage.getByRole("button", { name: "Verify" }).click();
    await expect(userPage.getByRole("alert")).toContainText("The code is not valid");
    await userPage.getByLabel("Recovery code").fill(recoveryCodes[1] ?? "");
    await userPage.getByRole("button", { name: "Verify" }).click();
    await expect(userPage).toHaveURL(/\/_press$/);
  } finally {
    await userContext.close();
    await page.request.delete(`/_press/api/users/${userId}`, {
      headers: { origin: BASE_URL },
    });
  }
});
