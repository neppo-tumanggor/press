import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { totpCode, totpStep } from "../../packages/core/src/identity/domain/totp.ts";
import { signInAsAdmin } from "./auth-helper.ts";

const BASE_URL = "http://127.0.0.1:4400";
const USER_EMAIL = "e2e-two-factor@example.com";
const USER_LOGIN_PHRASE = "e2e-two-factor-passphrase";

function createUserWithTwoFactor(): {
  id: string;
  secret: string;
  recoveryCodes: string[];
} {
  const dataDir = process.env.PRESS_E2E_DATA_DIR;
  if (!dataDir) throw new Error("PRESS_E2E_DATA_DIR is not set");
  const script = `
    import { Database } from "bun:sqlite";
    import { hashUserPassword } from "./packages/core/src/identity/app/crypto.ts";
    import { generateTotpSecret, totpStep } from "./packages/core/src/identity/domain/totp.ts";
    import { generateRecoveryCodes, hashRecoveryCode } from "./packages/core/src/identity/domain/recovery-code.ts";
    import { createCipheriv, createHash, randomBytes } from "node:crypto";
    import { readFileSync, writeFileSync } from "node:fs";
    import { join } from "node:path";
    const dataDir = process.env.PRESS_DATA_DIR;
    const secretPath = join(dataDir, "press.secret");
    let rawSecret = process.env.PRESS_SECRET;
    if (!rawSecret) {
      try {
        rawSecret = readFileSync(secretPath, "utf8").trim();
      } catch {
        rawSecret = undefined;
      }
    }
    if (!rawSecret) {
      rawSecret = randomBytes(32).toString("hex");
      writeFileSync(secretPath, rawSecret + "\\n", { mode: 0o600 });
    }
    const key = /^[0-9a-fA-F]{64}$/.test(rawSecret)
      ? Buffer.from(rawSecret, "hex")
      : createHash("sha256").update(rawSecret, "utf8").digest();
    function encryptSecret(key, plain) {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", key, iv);
      const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
      return "v1:" + Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64");
    }
    const db = new Database(join(dataDir, "press.db"));
    const existing = db.query("SELECT id FROM users WHERE email = ?").get(process.env.TEST_EMAIL);
    if (existing) {
      const oldId = existing.id;
      for (const table of ["sessions", "two_factor", "two_factor_recovery_codes", "two_factor_challenges"]) {
        db.query("DELETE FROM " + table + " WHERE user_id = ?").run(oldId);
      }
      db.query("DELETE FROM users WHERE id = ?").run(oldId);
    }
    const id = Bun.randomUUIDv7();
    const hash = await hashUserPassword(process.env.TEST_LOGIN_PHRASE);
    const now = Date.now();
    const secret = generateTotpSecret();
    const recoveryCodes = generateRecoveryCodes();
    db.query("INSERT INTO users (id, email, name, password_hash, role, status, locale, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").run(
      id, process.env.TEST_EMAIL, "MFA User", hash, "editor", "active", "en", now, now,
    );
    db.query("INSERT INTO two_factor (id, user_id, secret_encrypted, confirmed_at, setup_expires_at, last_used_step, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
      Bun.randomUUIDv7(), id, encryptSecret(key, secret), now, null, totpStep(new Date()) - 1, now, now,
    );
    for (const code of recoveryCodes) {
      db.query("INSERT INTO two_factor_recovery_codes (id, user_id, code_hash, used_at, created_at) VALUES (?, ?, ?, ?, ?)").run(
        Bun.randomUUIDv7(), id, hashRecoveryCode(key, code), null, now,
      );
    }
    db.close();
    console.log(JSON.stringify({ id, secret, recoveryCodes }));
  `;
  const output = execFileSync("bun", ["-e", script], {
    env: {
      ...process.env,
      PRESS_DATA_DIR: dataDir,
      TEST_EMAIL: USER_EMAIL,
      TEST_LOGIN_PHRASE: USER_LOGIN_PHRASE,
    },
    encoding: "utf8",
  });
  return JSON.parse(output.trim()) as { id: string; secret: string; recoveryCodes: string[] };
}

test("two-step verification login, codes, and single-use recovery codes work end to end", async ({
  browser,
  page,
}) => {
  test.setTimeout(240000);
  await signInAsAdmin(page);
  const { id: userId, secret, recoveryCodes } = createUserWithTwoFactor();
  const userContext = await browser.newContext({ baseURL: BASE_URL });
  try {
    const userPage = await userContext.newPage();
    await userPage.goto("/_press/login");
    await userPage.getByLabel("Email").fill(USER_EMAIL);
    await userPage.getByLabel("Password").fill(USER_LOGIN_PHRASE);
    await userPage.getByRole("button", { name: "Sign in" }).click();
    await expect(userPage.getByText("Enter your verification code")).toBeVisible();
    const step = totpStep(new Date());
    const validCodes = new Set([
      totpCode(secret, step - 1),
      totpCode(secret, step),
      totpCode(secret, step + 1),
    ]);
    let wrongCode = "000000";
    while (validCodes.has(wrongCode)) {
      wrongCode = String((Number(wrongCode) + 1) % 1_000_000).padStart(6, "0");
    }
    await userPage.getByLabel("6-digit code").fill(wrongCode);
    await userPage.getByRole("button", { name: "Verify" }).click();
    await expect(userPage.getByRole("alert")).toContainText("The code is not valid");
    await userPage.getByLabel("6-digit code").fill(totpCode(secret, totpStep(new Date()) + 1));
    await userPage.getByRole("button", { name: "Verify" }).click();
    await expect(userPage).toHaveURL(/\/_press$/);
    await expect(userPage.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();

    await userPage.getByRole("button", { name: "Sign out" }).click();
    await userPage.getByLabel("Email").fill(USER_EMAIL);
    await userPage.getByLabel("Password").fill(USER_LOGIN_PHRASE);
    await userPage.getByRole("button", { name: "Sign in" }).click();
    await userPage.getByRole("button", { name: "Use a recovery code" }).click();
    await userPage.getByLabel("Recovery code").fill(recoveryCodes[0] ?? "");
    await userPage.getByRole("button", { name: "Verify" }).click();
    await expect(userPage).toHaveURL(/\/_press$/);

    await userPage.getByRole("button", { name: "Sign out" }).click();
    await userPage.getByLabel("Email").fill(USER_EMAIL);
    await userPage.getByLabel("Password").fill(USER_LOGIN_PHRASE);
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
