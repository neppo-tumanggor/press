import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  listJobs,
  migrateSite,
  openDatabase,
  prepareSetupCode,
  readConfig,
  totpCode,
  totpStep,
} from "@press/core";
import { Effect } from "effect";
import { afterEach, beforeEach, expect, test } from "vitest";
import {
  getAuthSession,
  getSecuritySettings,
  getTwoFactorStatusHandler,
  postAuthLogin,
  postAuthLogout,
  postAuthSetup,
  postInviteAccept,
  postTwoFactorConfirm,
  postTwoFactorDisable,
  postTwoFactorRecoveryCodes,
  postTwoFactorSetup,
  postTwoFactorVerify,
  postUsersInvite,
  putSecuritySettings,
} from "./auth-handlers.ts";
import { putMailSettings } from "./mail-handlers.ts";
import { resolveDashboardRedirect, twoFactorGateResponse } from "./session.ts";

let dataDir = "";
let env: Record<string, string | undefined> = {};

function cookiesOf(response: Response): string[] {
  const headers = response.headers as Headers & { getSetCookie?: () => string[] };
  if (typeof headers.getSetCookie === "function") return headers.getSetCookie();
  const raw = response.headers.get("set-cookie");
  return raw ? [raw] : [];
}

function cookieValue(response: Response, name: string): string | undefined {
  for (const raw of cookiesOf(response)) {
    const first = raw.split(";")[0]?.trim() ?? "";
    if (first.startsWith(`${name}=`)) return first;
  }
  return undefined;
}

function cookiePair(response: Response, name = "press_session"): string {
  return cookieValue(response, name) ?? "";
}

function jsonRequest(url: string, body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost", ...headers },
    body: JSON.stringify(body),
  });
}

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), "press-2fa-api-"));
  env = { PRESS_DATA_DIR: dataDir };
  expect(await migrateSite(env)).toBeUndefined();
});

afterEach(async () => {
  if (!dataDir) return;
  for (let attempt = 0; ; attempt++) {
    Bun.gc(true);
    try {
      await rm(dataDir, { recursive: true, force: true });
      return;
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code !== "EBUSY" || attempt >= 20) throw error;
      await Bun.sleep(25);
    }
  }
});

async function createAdmin(
  email = "owner@example.com",
  password = "owner-passphrase-two-factor",
): Promise<{ cookie: string; user: { id: string; email: string; role: string } }> {
  const setup = await prepareSetupCode(env);
  const code = !("error" in setup) ? (setup.code ?? "") : "";
  const created = await postAuthSetup(
    jsonRequest("http://localhost/_press/api/auth/setup", {
      code,
      email,
      name: "Owner",
      password,
    }),
    env,
  );
  expect(created.status).toBe(201);
  const body = (await created.json()) as { user: { id: string; email: string; role: string } };
  return { cookie: cookiePair(created), user: body.user };
}

test("enables, logs in, recovers, disables, and protects all two-factor API routes", async () => {
  const { cookie, user } = await createAdmin();
  const password = "owner-passphrase-two-factor";

  const initialSession = await getAuthSession(
    new Request("http://localhost/_press/api/auth/session", { headers: { cookie } }),
    env,
  );
  expect(await initialSession.json()).toMatchObject({
    user: { id: user.id },
    twoFactor: { enabled: false, required: false },
    challenge: null,
  });

  for (const [handler, path, body] of [
    [postTwoFactorSetup, "/_press/api/auth/two-factor/setup", { password }],
    [postTwoFactorConfirm, "/_press/api/auth/two-factor/confirm", { code: "123456" }],
    [
      postTwoFactorDisable,
      "/_press/api/auth/two-factor/disable",
      { password, method: "totp", code: "123456" },
    ],
    [postTwoFactorRecoveryCodes, "/_press/api/auth/two-factor/recovery-codes", { password }],
  ] as const) {
    const response = await handler(
      new Request(`http://localhost${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify(body),
      }),
      env,
    );
    expect(response.status).toBe(403);
    expect(((await response.json()) as { error: { code: string } }).error.code).toBe(
      "csrf_rejected",
    );
  }
  const noCsrfPolicy = await putSecuritySettings(
    new Request("http://localhost/_press/api/settings/security", {
      method: "PUT",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ requireTwoFactor: true }),
    }),
    env,
  );
  expect(noCsrfPolicy.status).toBe(403);

  expect(
    (
      await postTwoFactorSetup(
        jsonRequest(
          "http://localhost/_press/api/auth/two-factor/setup",
          { password: "wrong" },
          { cookie },
        ),
        env,
      )
    ).status,
  ).toBe(401);

  const setupRes = await postTwoFactorSetup(
    jsonRequest("http://localhost/_press/api/auth/two-factor/setup", { password }, { cookie }),
    env,
  );
  expect(setupRes.status).toBe(200);
  const setupBody = (await setupRes.json()) as { secret: string; otpauthUri: string };
  expect(setupBody.otpauthUri).toContain("otpauth://totp/");

  const confirmRes = await postTwoFactorConfirm(
    jsonRequest(
      "http://localhost/_press/api/auth/two-factor/confirm",
      { code: totpCode(setupBody.secret, totpStep(new Date())) },
      { cookie },
    ),
    env,
  );
  expect(confirmRes.status).toBe(200);
  const confirmed = (await confirmRes.json()) as { recoveryCodes: string[] };
  expect(confirmed.recoveryCodes).toHaveLength(10);

  const statusRes = await getTwoFactorStatusHandler(
    new Request("http://localhost/_press/api/auth/two-factor", { headers: { cookie } }),
    env,
  );
  expect(await statusRes.json()).toMatchObject({
    enabled: true,
    required: false,
    recoveryCodeCount: 10,
  });

  const logoutRes = await postAuthLogout(
    new Request("http://localhost/_press/api/auth/logout", {
      method: "POST",
      headers: { origin: "http://localhost", cookie },
    }),
    env,
  );
  expect(logoutRes.status).toBe(204);

  const loginRes = await postAuthLogin(
    jsonRequest("http://localhost/_press/api/auth/login", {
      email: "owner@example.com",
      password,
    }),
    env,
  );
  expect(loginRes.status).toBe(200);
  expect(await loginRes.json()).toEqual({ twoFactor: { action: "verify" } });
  const challengeCookie = cookiePair(loginRes, "press_2fa");
  expect(challengeCookie).toContain("press_2fa=");
  expect(cookieValue(loginRes, "press_session")).toBeUndefined();

  const sessionWithChallenge = await getAuthSession(
    new Request("http://localhost/_press/api/auth/session", {
      headers: { cookie: challengeCookie },
    }),
    env,
  );
  expect(await sessionWithChallenge.json()).toMatchObject({
    user: null,
    twoFactor: null,
    challenge: "verify",
  });
  const malformed = await postTwoFactorVerify(
    jsonRequest(
      "http://localhost/_press/api/auth/two-factor/verify",
      { method: "bogus", code: "123456" },
      { cookie: challengeCookie },
    ),
    env,
  );
  expect(malformed.status).toBe(400);
  expect(((await malformed.json()) as { error: { code: string } }).error.code).toBe(
    "invalid_input",
  );
  expect(cookiesOf(malformed)).toHaveLength(0);

  // CSRF must reject a mutating request carrying only the press_2fa cookie.
  const noOrigin = new Request("http://localhost/_press/api/auth/two-factor/verify", {
    method: "POST",
    headers: { "content-type": "application/json", cookie: challengeCookie },
    body: JSON.stringify({ method: "recovery", code: confirmed.recoveryCodes[0] }),
  });
  expect((await postTwoFactorVerify(noOrigin, env)).status).toBe(403);

  const verifyRes = await postTwoFactorVerify(
    jsonRequest(
      "http://localhost/_press/api/auth/two-factor/verify",
      { method: "recovery", code: confirmed.recoveryCodes[0] },
      { cookie: challengeCookie },
    ),
    env,
  );
  expect(verifyRes.status).toBe(200);
  const newSessionCookie = cookiePair(verifyRes);
  expect(newSessionCookie).toContain("press_session=");
  expect(cookieValue(verifyRes, "press_2fa")).toBe("press_2fa=");
  expect(((await verifyRes.json()) as { user: { id: string } }).user.id).toBe(user.id);

  // Reusing the same recovery code fails and keeps the challenge usable for another attempt.
  const loginAgain = await postAuthLogin(
    jsonRequest("http://localhost/_press/api/auth/login", {
      email: "owner@example.com",
      password,
    }),
    env,
  );
  const challengeAgain = cookiePair(loginAgain, "press_2fa");
  const reused = await postTwoFactorVerify(
    jsonRequest(
      "http://localhost/_press/api/auth/two-factor/verify",
      { method: "recovery", code: confirmed.recoveryCodes[0] },
      { cookie: challengeAgain },
    ),
    env,
  );
  expect(reused.status).toBe(401);
  expect(((await reused.json()) as { error: { code: string } }).error.code).toBe(
    "invalid_two_factor_code",
  );

  const regenWrong = await postTwoFactorRecoveryCodes(
    jsonRequest(
      "http://localhost/_press/api/auth/two-factor/recovery-codes",
      { password: "wrong" },
      { cookie: newSessionCookie },
    ),
    env,
  );
  expect(regenWrong.status).toBe(401);
  const regenerated = await postTwoFactorRecoveryCodes(
    jsonRequest(
      "http://localhost/_press/api/auth/two-factor/recovery-codes",
      { password },
      { cookie: newSessionCookie },
    ),
    env,
  );
  expect(regenerated.status).toBe(200);
  const newCodes = ((await regenerated.json()) as { recoveryCodes: string[] }).recoveryCodes;
  expect(newCodes).not.toEqual(confirmed.recoveryCodes);

  const policyRes = await putSecuritySettings(
    new Request("http://localhost/_press/api/settings/security", {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost",
        cookie: newSessionCookie,
      },
      body: JSON.stringify({ requireTwoFactor: true }),
    }),
    env,
  );
  expect(policyRes.status).toBe(200);
  expect(await policyRes.json()).toEqual({ requireTwoFactor: true });
  const blockedDisable = await postTwoFactorDisable(
    jsonRequest(
      "http://localhost/_press/api/auth/two-factor/disable",
      { password, method: "recovery", code: newCodes[0] },
      { cookie: newSessionCookie },
    ),
    env,
  );
  expect(blockedDisable.status).toBe(409);
  expect(((await blockedDisable.json()) as { error: { code: string } }).error.code).toBe(
    "two_factor_required",
  );

  const disablePolicy = await putSecuritySettings(
    new Request("http://localhost/_press/api/settings/security", {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost",
        cookie: newSessionCookie,
      },
      body: JSON.stringify({ requireTwoFactor: false }),
    }),
    env,
  );
  expect(disablePolicy.status).toBe(200);
  const disabled = await postTwoFactorDisable(
    jsonRequest(
      "http://localhost/_press/api/auth/two-factor/disable",
      { password, method: "recovery", code: newCodes[0] },
      { cookie: newSessionCookie },
    ),
    env,
  );
  expect(disabled.status).toBe(204);
});

test("clears a stale two-factor cookie when setup, status, or confirm rejects the challenge", async () => {
  const staleCookie = "press_2fa=stale-token";
  const statusRes = await getTwoFactorStatusHandler(
    new Request("http://localhost/_press/api/auth/two-factor", {
      headers: { cookie: staleCookie },
    }),
    env,
  );
  expect(statusRes.status).toBe(401);
  expect(cookiesOf(statusRes).some((cookie) => cookie.startsWith("press_2fa=;"))).toBe(true);

  const setupRes = await postTwoFactorSetup(
    jsonRequest("http://localhost/_press/api/auth/two-factor/setup", {}, { cookie: staleCookie }),
    env,
  );
  expect(setupRes.status).toBe(401);
  expect(cookiesOf(setupRes).some((cookie) => cookie.startsWith("press_2fa=;"))).toBe(true);

  const confirmRes = await postTwoFactorConfirm(
    jsonRequest(
      "http://localhost/_press/api/auth/two-factor/confirm",
      { code: "123456" },
      { cookie: staleCookie },
    ),
    env,
  );
  expect(confirmRes.status).toBe(401);
  expect(cookiesOf(confirmRes).some((cookie) => cookie.startsWith("press_2fa=;"))).toBe(true);
});

test("enforces the site policy for existing and new sessions, redirects pages, and gates APIs", async () => {
  const { cookie: adminCookie } = await createAdmin();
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
    jsonRequest(
      "http://localhost/_press/api/users/invite",
      { email: "editor@example.com", role: "editor" },
      { cookie: adminCookie },
    ),
    env,
  );
  expect(invited.status).toBe(201);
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
    jsonRequest("http://localhost/_press/api/auth/invite/accept", {
      token,
      name: "Editor",
      password: "editor-passphrase-gamma",
    }),
    env,
  );
  expect(accepted.status).toBe(201);
  const editorCookie = cookiePair(accepted);

  const editorPolicy = await getSecuritySettings(
    new Request("http://localhost/_press/api/settings/security", {
      headers: { cookie: editorCookie },
    }),
    env,
  );
  expect(editorPolicy.status).toBe(403);

  const setPolicy = await putSecuritySettings(
    new Request("http://localhost/_press/api/settings/security", {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        origin: "http://localhost",
        cookie: adminCookie,
      },
      body: JSON.stringify({ requireTwoFactor: true }),
    }),
    env,
  );
  expect(setPolicy.status).toBe(200);

  const redirect = await resolveDashboardRedirect(
    "/_press",
    new Request("http://localhost/_press", { headers: { cookie: editorCookie } }),
    env,
  );
  expect(redirect?.status).toBe(302);
  expect(redirect?.headers.get("location")).toBe("/_press/profile?setup=2fa");
  const profileRedirect = await resolveDashboardRedirect(
    "/_press/profile",
    new Request("http://localhost/_press/profile", { headers: { cookie: editorCookie } }),
    env,
  );
  expect(profileRedirect).toBeUndefined();

  const gated = await twoFactorGateResponse(
    new Request("http://localhost/_press/api/users", { headers: { cookie: editorCookie } }),
    env,
  );
  expect(gated?.status).toBe(403);
  const gatedBody = gated ? ((await gated.json()) as { error: { code: string } }) : undefined;
  expect(gatedBody?.error.code).toBe("two_factor_setup_required");
  const allowedStatus = await twoFactorGateResponse(
    new Request("http://localhost/_press/api/auth/two-factor", {
      headers: { cookie: editorCookie },
    }),
    env,
  );
  expect(allowedStatus).toBeUndefined();

  const enrollLogin = await postAuthLogin(
    jsonRequest("http://localhost/_press/api/auth/login", {
      email: "editor@example.com",
      password: "editor-passphrase-gamma",
    }),
    env,
  );
  expect(await enrollLogin.json()).toEqual({ twoFactor: { action: "enroll" } });
  const enrollChallenge = cookiePair(enrollLogin, "press_2fa");
  const enrollRedirect = await resolveDashboardRedirect(
    "/_press/login",
    new Request("http://localhost/_press/login", { headers: { cookie: enrollChallenge } }),
    env,
  );
  expect(enrollRedirect?.headers.get("location")).toBe("/_press/profile?setup=2fa");
  const enrollProfile = await resolveDashboardRedirect(
    "/_press/profile",
    new Request("http://localhost/_press/profile", { headers: { cookie: enrollChallenge } }),
    env,
  );
  expect(enrollProfile).toBeUndefined();

  const setupRes = await postTwoFactorSetup(
    jsonRequest(
      "http://localhost/_press/api/auth/two-factor/setup",
      {},
      { cookie: enrollChallenge },
    ),
    env,
  );
  expect(setupRes.status).toBe(200);
  const setupBody = (await setupRes.json()) as { secret: string };
  const confirmRes = await postTwoFactorConfirm(
    jsonRequest(
      "http://localhost/_press/api/auth/two-factor/confirm",
      { code: totpCode(setupBody.secret, totpStep(new Date())) },
      { cookie: enrollChallenge },
    ),
    env,
  );
  expect(confirmRes.status).toBe(200);
  const enrolledCookie = cookiePair(confirmRes);
  expect(enrolledCookie).toContain("press_session=");
  const afterEnroll = await resolveDashboardRedirect(
    "/_press",
    new Request("http://localhost/_press", { headers: { cookie: enrolledCookie } }),
    env,
  );
  expect(afterEnroll).toBeUndefined();
});
