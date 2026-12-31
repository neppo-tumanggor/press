import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listJobs, migrateSite, openDatabase, prepareSetupCode, readConfig } from "@press/core";
import { Effect } from "effect";
import { afterEach, beforeEach, expect, test } from "vitest";
import {
  deleteRoleHandler,
  deleteUserHandler,
  getAuthSession,
  getRolesList,
  getUsersList,
  patchRole,
  patchUserRole,
  patchUserStatus,
  postAuthLogin,
  postAuthLogout,
  postAuthSetup,
  postInviteAccept,
  postPasswordResetConfirm,
  postPasswordResetRequest,
  postRole,
  postUsersInvite,
} from "./auth-handlers.ts";
import { getMailSettings, putMailSettings } from "./mail-handlers.ts";
import { resolveDashboardRedirect } from "./session.ts";

let dataDir = "";
let env: Record<string, string | undefined> = {};

function cookiePair(response: Response): string {
  const raw = response.headers.get("set-cookie") ?? "";
  return raw.split(";")[0] ?? "";
}

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), "press-auth-api-"));
  env = { PRESS_DATA_DIR: dataDir };
  expect(await migrateSite(env)).toBeUndefined();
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

test("redirects to setup before init, creates first admin with cookie, enforces CSRF, and protects APIs", async () => {
  const before = await resolveDashboardRedirect(
    "/_press",
    new Request("http://localhost/_press"),
    env,
  );
  expect(before?.status).toBe(302);
  expect(before?.headers.get("location")).toBe("/_press/setup");
  expect(before?.headers.get("cache-control")).toBe("no-store");

  const sessionBefore = await getAuthSession(
    new Request("http://localhost/_press/api/auth/session"),
    env,
  );
  expect(await sessionBefore.json()).toEqual({
    initialized: false,
    user: null,
    permissions: [],
    twoFactor: null,
    challenge: null,
  });

  const setup = await prepareSetupCode(env);
  expect("error" in setup).toBe(false);
  const code = !("error" in setup) ? (setup.code ?? "") : "";

  const created = await postAuthSetup(
    new Request("http://localhost/_press/api/auth/setup", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({
        code,
        email: "owner@example.com",
        name: "Owner",
        password: "owner-passphrase-alpha",
      }),
    }),
    env,
  );
  expect(created.status).toBe(201);
  const setCookie = created.headers.get("set-cookie") ?? "";
  expect(setCookie).toContain("press_session=");
  expect(setCookie).toContain("HttpOnly");
  expect(setCookie).toContain("SameSite=Lax");
  const adminCookie = cookiePair(created);

  // Authenticated admin can access dashboard without redirect and read mail settings.
  expect(
    await resolveDashboardRedirect(
      "/_press",
      new Request("http://localhost/_press", { headers: { cookie: adminCookie } }),
      env,
    ),
  ).toBeUndefined();

  const mailRes = await getMailSettings(
    new Request("http://localhost/_press/api/settings/email", { headers: { cookie: adminCookie } }),
    env,
  );
  expect(mailRes.status).toBe(200);

  // Unauthenticated access to /_press redirects to /_press/login.
  const anonRedirect = await resolveDashboardRedirect(
    "/_press",
    new Request("http://localhost/_press"),
    env,
  );
  expect(anonRedirect?.status).toBe(302);
  expect(anonRedirect?.headers.get("location")).toBe("/_press/login");

  // Cookie-authenticated mutation without Origin/Referer is rejected with CSRF 403.
  const missingOrigin = await postAuthLogout(
    new Request("http://localhost/_press/api/auth/logout", {
      method: "POST",
      headers: { cookie: adminCookie },
    }),
    env,
  );
  expect(missingOrigin.status).toBe(403);

  // Proper same-origin logout clears session cookie and revokes access.
  const loggedOut = await postAuthLogout(
    new Request("http://localhost/_press/api/auth/logout", {
      method: "POST",
      headers: { cookie: adminCookie, origin: "http://localhost" },
    }),
    env,
  );
  expect(loggedOut.status).toBe(204);
  expect(loggedOut.headers.get("set-cookie")).toContain("Max-Age=0");

  const afterLogout = await getMailSettings(
    new Request("http://localhost/_press/api/settings/email", { headers: { cookie: adminCookie } }),
    env,
  );
  expect(afterLogout.status).toBe(401);
});

test("invites an editor, rejects editor on admin APIs with 403, and allows admin status/delete", async () => {
  const setup = await prepareSetupCode(env);
  const code = !("error" in setup) ? (setup.code ?? "") : "";
  const created = await postAuthSetup(
    new Request("http://localhost/_press/api/auth/setup", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({
        code,
        email: "owner@example.com",
        name: "Owner",
        password: "owner-passphrase-beta",
      }),
    }),
    env,
  );
  const adminCookie = cookiePair(created);

  // Configure mail settings so invitations can be queued.
  const saveMail = await putMailSettings(
    new Request("http://localhost/_press/api/settings/email", {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        cookie: adminCookie,
        origin: "http://localhost",
      },
      body: JSON.stringify({
        host: "127.0.0.1",
        port: 2525,
        encryption: "none",
        fromAddress: "site@example.com",
      }),
    }),
    env,
  );
  expect(saveMail.status).toBe(200);

  const invited = await postUsersInvite(
    new Request("http://localhost/_press/api/users/invite", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: adminCookie,
        origin: "http://localhost",
      },
      body: JSON.stringify({ email: "editor@example.com", role: "editor" }),
    }),
    env,
  );
  expect(invited.status).toBe(201);

  // Extract invite token from queued mail job.
  const jobs = await Effect.runPromise(
    Effect.gen(function* () {
      const config = yield* readConfig(env);
      const db = yield* openDatabase(config);
      return yield* listJobs(db, 10);
    }).pipe(Effect.scoped),
  );
  const text = (jobs[0]?.payload as { text?: string } | undefined)?.text ?? "";
  const token = decodeURIComponent(/token=([^\s]+)/.exec(text)?.[1] ?? "");

  const accepted = await postInviteAccept(
    new Request("http://localhost/_press/api/auth/invite/accept", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({ token, name: "Editor", password: "editor-passphrase-gamma" }),
    }),
    env,
  );
  expect(accepted.status).toBe(201);
  const editorCookie = cookiePair(accepted);
  const editorBody = (await accepted.json()) as { user: { id: string } };

  // Editor is rejected with 403 on admin-only user and mail APIs and pages.
  expect(
    (
      await getUsersList(
        new Request("http://localhost/_press/api/users", { headers: { cookie: editorCookie } }),
        env,
      )
    ).status,
  ).toBe(403);
  expect(
    (
      await getRolesList(
        new Request("http://localhost/_press/api/roles", { headers: { cookie: editorCookie } }),
        env,
      )
    ).status,
  ).toBe(403);
  for (const page of ["/_press/users", "/_press/roles", "/_press/settings/email"]) {
    const denied = await resolveDashboardRedirect(
      page,
      new Request(`http://localhost${page}`, { headers: { cookie: editorCookie } }),
      env,
    );
    expect(denied?.status).toBe(403);
  }
  expect(
    (
      await getMailSettings(
        new Request("http://localhost/_press/api/settings/email", {
          headers: { cookie: editorCookie },
        }),
        env,
      )
    ).status,
  ).toBe(403);

  // Admin lists, disables, and deletes editor.
  const listed = await getUsersList(
    new Request("http://localhost/_press/api/users", { headers: { cookie: adminCookie } }),
    env,
  );
  expect(listed.status).toBe(200);
  const listBody = (await listed.json()) as { items: { id: string }[] };
  expect(listBody.items).toHaveLength(2);

  const customRole = await postRole(
    new Request("http://localhost/_press/api/roles", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: adminCookie,
        origin: "http://localhost",
      },
      body: JSON.stringify({
        name: "Site manager",
        permissions: ["users.manage", "site.manage"],
      }),
    }),
    env,
  );
  expect(customRole.status).toBe(201);
  const customKey = ((await customRole.json()) as { role: { key: string } }).role.key;
  const roleChanged = await patchUserRole(
    new Request(`http://localhost/_press/api/users/${editorBody.user.id}/role`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        cookie: adminCookie,
        origin: "http://localhost",
      },
      body: JSON.stringify({ role: customKey }),
    }),
    editorBody.user.id,
    env,
  );
  expect(roleChanged.status).toBe(200);
  expect(((await roleChanged.json()) as { user: { role: string } }).user.role).toBe(customKey);
  // The existing session reflects the new role immediately without signing in again.
  expect(
    (
      await getUsersList(
        new Request("http://localhost/_press/api/users", { headers: { cookie: editorCookie } }),
        env,
      )
    ).status,
  ).toBe(200);
  expect(
    (
      await getMailSettings(
        new Request("http://localhost/_press/api/settings/email", {
          headers: { cookie: editorCookie },
        }),
        env,
      )
    ).status,
  ).toBe(200);

  const disabled = await patchUserStatus(
    new Request(`http://localhost/_press/api/users/${editorBody.user.id}/status`, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        cookie: adminCookie,
        origin: "http://localhost",
      },
      body: JSON.stringify({ status: "disabled" }),
    }),
    editorBody.user.id,
    env,
  );
  expect(disabled.status).toBe(200);

  // Disabled editor cannot log in.
  const loginFail = await postAuthLogin(
    new Request("http://localhost/_press/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({
        email: "editor@example.com",
        password: "editor-passphrase-gamma",
      }),
    }),
    env,
  );
  expect(loginFail.status).toBe(401);

  const deleted = await deleteUserHandler(
    new Request(`http://localhost/_press/api/users/${editorBody.user.id}`, {
      method: "DELETE",
      headers: { cookie: adminCookie, origin: "http://localhost" },
    }),
    editorBody.user.id,
    env,
  );
  expect(deleted.status).toBe(204);
});

test("fails closed with 503 on DB error, sets Secure cookie on HTTPS, ignores untrusted X-Forwarded-Host, and handles password reset", async () => {
  // Fail-closed 503 when database config is broken.
  const broken = await resolveDashboardRedirect("/_press", new Request("http://localhost/_press"), {
    PRESS_DATA_DIR: dataDir,
    PRESS_DATABASE_URL: "not-a-url",
  });
  expect(broken?.status).toBe(503);
  expect(broken?.headers.get("cache-control")).toBe("no-store");

  const setup = await prepareSetupCode(env);
  const code = !("error" in setup) ? (setup.code ?? "") : "";
  const created = await postAuthSetup(
    new Request("https://site.example/_press/api/auth/setup", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "site.example:443",
        origin: "https://site.example",
      },
      body: JSON.stringify({
        code,
        email: "owner@example.com",
        name: "Owner",
        password: "owner-passphrase-delta",
      }),
    }),
    env,
  );
  expect(created.status).toBe(201);
  expect(created.headers.get("set-cookie")).toContain("Secure");

  // Untrusted X-Forwarded-Host is ignored; reset link uses request origin (https://site.example).
  const resetReq = await postPasswordResetRequest(
    new Request("https://site.example/_press/api/auth/password-reset/request", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "https://site.example",
        "x-forwarded-host": "evil.example",
      },
      body: JSON.stringify({ email: "owner@example.com" }),
    }),
    env,
  );
  expect(resetReq.status).toBe(202);

  const jobs = await Effect.runPromise(
    Effect.gen(function* () {
      const config = yield* readConfig(env);
      const db = yield* openDatabase(config);
      return yield* listJobs(db, 10);
    }).pipe(Effect.scoped),
  );
  const text = (jobs[0]?.payload as { text?: string } | undefined)?.text ?? "";
  expect(text).toContain("https://site.example/_press/reset-password?token=");
  expect(text).not.toContain("evil.example");
  const token = decodeURIComponent(/token=([^\s]+)/.exec(text)?.[1] ?? "");

  const resetConfirm = await postPasswordResetConfirm(
    new Request("https://site.example/_press/api/auth/password-reset/confirm", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "https://site.example" },
      body: JSON.stringify({ token, password: "owner-passphrase-epsilon" }),
    }),
    env,
  );
  expect(resetConfirm.status).toBe(200);
});

test("manages custom roles through the API and guards roles pages", async () => {
  const unauth = await getRolesList(new Request("http://localhost/_press/api/roles"), env);
  expect(unauth.status).toBe(401);

  const setup = await prepareSetupCode(env);
  const code = !("error" in setup) ? (setup.code ?? "") : "";
  const created = await postAuthSetup(
    new Request("http://localhost/_press/api/auth/setup", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://localhost" },
      body: JSON.stringify({
        code,
        email: "owner@example.com",
        name: "Owner",
        password: "owner-passphrase-zeta",
      }),
    }),
    env,
  );
  const adminCookie = cookiePair(created);
  const headers = {
    "content-type": "application/json",
    cookie: adminCookie,
    origin: "http://localhost",
  };

  expect(
    await resolveDashboardRedirect(
      "/_press/roles",
      new Request("http://localhost/_press/roles", { headers: { cookie: adminCookie } }),
      env,
    ),
  ).toBeUndefined();

  const roleRes = await postRole(
    new Request("http://localhost/_press/api/roles", {
      method: "POST",
      headers,
      body: JSON.stringify({ name: "Reviewer", permissions: ["content.write.own"] }),
    }),
    env,
  );
  expect(roleRes.status).toBe(201);
  const createdBody = (await roleRes.json()) as { role: { id: string; key: string; name: string } };
  expect(createdBody.role.name).toBe("Reviewer");

  const duplicate = await postRole(
    new Request("http://localhost/_press/api/roles", {
      method: "POST",
      headers,
      body: JSON.stringify({ name: "reviewer", permissions: ["media.manage"] }),
    }),
    env,
  );
  expect(duplicate.status).toBe(409);
  expect(((await duplicate.json()) as { error: { code: string } }).error.code).toBe(
    "role_name_taken",
  );

  const list = await getRolesList(
    new Request("http://localhost/_press/api/roles", { headers: { cookie: adminCookie } }),
    env,
  );
  expect(list.status).toBe(200);
  const listBody = (await list.json()) as { items: { id: string; key: string; name: string }[] };
  expect(listBody.items).toHaveLength(5);
  const builtIn = listBody.items.find((role) => role.key === "admin");
  expect(builtIn).toBeDefined();

  const update = await patchRole(
    new Request(`http://localhost/_press/api/roles/${createdBody.role.id}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ name: "Reviewer 2", permissions: ["media.manage"] }),
    }),
    createdBody.role.id,
    env,
  );
  expect(update.status).toBe(200);
  expect(((await update.json()) as { role: { name: string } }).role.name).toBe("Reviewer 2");

  const builtInUpdate = await patchRole(
    new Request(`http://localhost/_press/api/roles/${builtIn?.id ?? ""}`, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ name: "Nope" }),
    }),
    builtIn?.id ?? "",
    env,
  );
  expect(builtInUpdate.status).toBe(409);
  expect(((await builtInUpdate.json()) as { error: { code: string } }).error.code).toBe(
    "built_in_role_immutable",
  );

  const removed = await deleteRoleHandler(
    new Request(`http://localhost/_press/api/roles/${createdBody.role.id}`, {
      method: "DELETE",
      headers: { cookie: adminCookie, origin: "http://localhost" },
    }),
    createdBody.role.id,
    env,
  );
  expect(removed.status).toBe(204);

  // Unused user-role route rejects an unknown role for a nonexistent user first.
  const unknownUser = await patchUserRole(
    new Request("http://localhost/_press/api/users/not-a-uuid/role", {
      method: "PATCH",
      headers,
      body: JSON.stringify({ role: "editor" }),
    }),
    "not-a-uuid",
    env,
  );
  expect(unknownUser.status).toBe(404);
});
