import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Actor, BUILT_IN_ROLE_PERMISSIONS, migrateSite, ROLES } from "@press/core";
import { afterEach, beforeEach, expect, test } from "vitest";
import { getMailSettings, getMailStatus, postTestEmail, putMailSettings } from "./mail-handlers.ts";

const ADMIN: Actor = { userId: null, role: "admin", permissions: BUILT_IN_ROLE_PERMISSIONS.admin };
const actorFor = (role: string): Actor => ({
  userId: null,
  role,
  permissions:
    role in BUILT_IN_ROLE_PERMISSIONS
      ? BUILT_IN_ROLE_PERMISSIONS[role as keyof typeof BUILT_IN_ROLE_PERMISSIONS]
      : [],
});
const GET_SETTINGS = new Request("http://localhost/_press/api/settings/email");
const GET_STATUS = new Request("http://localhost/_press/api/settings/email/status");

let dataDir = "";
let env: Record<string, string | undefined> = {};

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), "press-mail-api-"));
  env = { PRESS_DATA_DIR: dataDir };
  const err = await migrateSite(env);
  expect(err).toBeUndefined();
});

async function removeTempDir(dir: string): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    Bun.gc(true);
    try {
      await rm(dir, { recursive: true, force: true });
      return;
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code !== "EBUSY" || attempt >= 20) throw error;
      await Bun.sleep(25);
    }
  }
}

afterEach(async () => {
  if (dataDir) await removeTempDir(dataDir);
});

test("unauthenticated requests return 401 and cross-origin mutations return 403 CSRF", async () => {
  expect((await getMailSettings(GET_SETTINGS, env)).status).toBe(401);
  expect((await getMailStatus(GET_STATUS, env)).status).toBe(401);

  const crossOrigin = await putMailSettings(
    new Request("http://localhost/_press/api/settings/email", {
      method: "PUT",
      headers: { "content-type": "application/json", origin: "https://evil.example" },
      body: JSON.stringify({}),
    }),
    env,
    ADMIN,
  );
  expect(crossOrigin.status).toBe(403);
  expect(await crossOrigin.json()).toEqual({
    error: { code: "csrf_rejected", message: "Cross-site request rejected." },
  });
});

test("GET and PUT /_press/api/settings/email save settings and never return the password", async () => {
  const empty = await getMailSettings(GET_SETTINGS, env, ADMIN);
  expect(empty.status).toBe(200);
  expect(await empty.json()).toEqual({ settings: null });

  const secret = "mail-test-pass-alpha";
  const put = await putMailSettings(
    new Request("http://localhost/_press/api/settings/email", {
      method: "PUT",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({
        host: "127.0.0.1",
        port: 2525,
        encryption: "none",
        username: "mailer",
        password: secret,
        fromAddress: "site@example.com",
        fromName: "Press Site",
      }),
    }),
    env,
    ADMIN,
  );
  expect(put.status).toBe(200);
  const putText = await put.text();
  expect(putText).not.toContain(secret);
  expect(JSON.parse(putText)).toEqual({
    settings: {
      host: "127.0.0.1",
      port: 2525,
      encryption: "none",
      username: "mailer",
      fromAddress: "site@example.com",
      fromName: "Press Site",
      passwordSet: true,
    },
  });

  const get = await getMailSettings(GET_SETTINGS, env, ADMIN);
  expect(get.status).toBe(200);
  const getText = await get.text();
  expect(getText).not.toContain(secret);
  expect(JSON.parse(getText)).toEqual({
    settings: {
      host: "127.0.0.1",
      port: 2525,
      encryption: "none",
      username: "mailer",
      fromAddress: "site@example.com",
      fromName: "Press Site",
      passwordSet: true,
    },
  });
});

test("invalid settings, invalid JSON, and test email errors follow the API error shape", async () => {
  const badJson = await putMailSettings(
    new Request("http://localhost/_press/api/settings/email", {
      method: "PUT",
      headers: { origin: "http://localhost" },
      body: "{not-json",
    }),
    env,
    ADMIN,
  );
  expect(badJson.status).toBe(400);
  expect(await badJson.json()).toEqual({
    error: { code: "invalid_json", message: "Request body must be valid JSON." },
  });

  const invalid = await putMailSettings(
    new Request("http://localhost/_press/api/settings/email", {
      method: "PUT",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({
        host: "",
        port: 0,
        encryption: "none",
        fromAddress: "not-an-email",
      }),
    }),
    env,
    ADMIN,
  );
  expect(invalid.status).toBe(400);
  const invalidBody = (await invalid.json()) as {
    error: { code: string; message: string; fields?: Record<string, string> };
  };
  expect(invalidBody.error.code).toBe("invalid_mail_settings");
  expect(invalidBody.error.fields?.host).toBe("invalid");
  expect(invalidBody.error.fields?.port).toBe("invalid");
  expect(invalidBody.error.fields?.fromAddress).toBe("invalid");

  const unconfigured = await postTestEmail(
    new Request("http://localhost/_press/api/settings/email/test", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({ to: "admin@example.com" }),
    }),
    env,
    ADMIN,
  );
  expect(unconfigured.status).toBe(409);
  expect(await unconfigured.json()).toEqual({
    error: { code: "mail_not_configured", message: "Mail settings have not been saved yet." },
  });

  const badAddress = await postTestEmail(
    new Request("http://localhost/_press/api/settings/email/test", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({ to: "bad-address" }),
    }),
    env,
    ADMIN,
  );
  expect(badAddress.status).toBe(400);
  expect(await badAddress.json()).toEqual({
    error: {
      code: "invalid_mail",
      message: "Recipient address is invalid.",
      fields: { to: "invalid" },
    },
  });
});

test("POST /_press/api/settings/email/test queues a job after settings exist and status reads cleanly", async () => {
  const statusBefore = await getMailStatus(GET_STATUS, env, ADMIN);
  expect(statusBefore.status).toBe(200);
  expect(await statusBefore.json()).toEqual({ status: null });

  const saved = await putMailSettings(
    new Request("http://localhost/_press/api/settings/email", {
      method: "PUT",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({
        host: "127.0.0.1",
        port: 2525,
        encryption: "starttls",
        fromAddress: "site@example.com",
      }),
    }),
    env,
    ADMIN,
  );
  expect(saved.status).toBe(200);

  const queued = await postTestEmail(
    new Request("http://localhost/_press/api/settings/email/test", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({ to: "admin@example.com" }),
    }),
    env,
    ADMIN,
  );
  expect(queued.status).toBe(202);
  const body = (await queued.json()) as { jobId: string };
  expect(body.jobId.length).toBeGreaterThan(0);
});

test("a custom role with site.manage can manage mail settings", async () => {
  const siteManager: Actor = {
    userId: "custom-user",
    role: "custom-site-manager",
    permissions: ["site.manage"],
  };
  const empty = await getMailSettings(GET_SETTINGS, env, siteManager);
  expect(empty.status).toBe(200);
  const saved = await putMailSettings(
    new Request("http://localhost/_press/api/settings/email", {
      method: "PUT",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({
        host: "127.0.0.1",
        port: 2525,
        encryption: "none",
        fromAddress: "site@example.com",
      }),
    }),
    env,
    siteManager,
  );
  expect(saved.status).toBe(200);
  const queued = await postTestEmail(
    new Request("http://localhost/_press/api/settings/email/test", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({ to: "admin@example.com" }),
    }),
    env,
    siteManager,
  );
  expect(queued.status).toBe(202);
  const usersOnly: Actor = {
    userId: "custom-user",
    role: "custom-user-manager",
    permissions: ["users.manage"],
  };
  expect((await getMailSettings(GET_SETTINGS, env, usersOnly)).status).toBe(403);
});

test("non-admin roles are rejected with 403 across all mail endpoints", async () => {
  for (const role of ROLES) {
    if (role === "admin") continue;
    const actor = actorFor(role);
    expect((await getMailSettings(GET_SETTINGS, env, actor)).status).toBe(403);
    expect((await getMailStatus(GET_STATUS, env, actor)).status).toBe(403);
    expect(
      (
        await putMailSettings(
          new Request("http://localhost/_press/api/settings/email", {
            method: "PUT",
            headers: { "content-type": "application/json", origin: "http://localhost" },
            body: JSON.stringify({
              host: "127.0.0.1",
              port: 2525,
              encryption: "none",
              fromAddress: "site@example.com",
            }),
          }),
          env,
          actor,
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await postTestEmail(
          new Request("http://localhost/_press/api/settings/email/test", {
            method: "POST",
            headers: { "content-type": "application/json", origin: "http://localhost" },
            body: JSON.stringify({ to: "admin@example.com" }),
          }),
          env,
          actor,
        )
      ).status,
    ).toBe(403);
  }
});
