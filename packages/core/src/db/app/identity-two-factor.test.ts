import { Effect, Exit } from "effect";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  type Actor,
  BUILT_IN_ROLE_PERMISSIONS,
  beginTwoFactorSetup,
  confirmTwoFactorSetup,
  deleteUser,
  disableTwoFactor,
  ensureSetupCode,
  generateTotpSecret,
  getTwoFactorStatus,
  hashRecoveryCode,
  login,
  readTwoFactorPolicy,
  regenerateRecoveryCodes,
  resolveSession,
  resolveTwoFactorChallenge,
  setTwoFactorPolicy,
  setUserStatus,
  setupFirstAdmin,
  totpCode,
  totpStep,
  USER_LOGGED_IN,
  type UserView,
  verifyTotpCode,
  verifyTwoFactor,
} from "../../identity/index.ts";
import { TARGETS, type Target, withDatabase } from "../testing/targets.ts";
import type { Database } from "./database.ts";
import { listOutbox } from "./outbox.ts";

const KEY = Buffer.alloc(32, 7);
const PASSWORD = "owner-passphrase-strong";
const admin: Actor = { userId: null, role: "admin", permissions: BUILT_IN_ROLE_PERMISSIONS.admin };

function failureTag<A, E extends { _tag: string }>(exit: Exit.Exit<A, E>): string | undefined {
  if (!Exit.isFailure(exit)) return undefined;
  const reason = exit.cause.reasons[0];
  return reason && reason._tag === "Fail" ? reason.error._tag : undefined;
}

async function createAdmin(db: Database, now: Date): Promise<UserView> {
  const setup = await Effect.runPromise(ensureSetupCode(db, now));
  const created = await Effect.runPromise(
    setupFirstAdmin(
      db,
      { code: setup.code ?? "", email: "owner@example.com", name: "Owner", password: PASSWORD },
      now,
    ),
  );
  return created.user;
}

async function enableTwoFactor(
  db: Database,
  user: UserView,
  now: Date,
): Promise<{ secret: string; recoveryCodes: string[] }> {
  const setup = await Effect.runPromise(
    beginTwoFactorSetup(db, user.id, { password: PASSWORD }, KEY, now),
  );
  const code = totpCode(setup.secret, totpStep(now) + 1);
  const confirmed = await Effect.runPromise(
    confirmTwoFactorSetup(
      db,
      { userId: user.id, code },
      KEY,
      new Date(now.getTime() + 31_000),
      undefined,
    ),
  );
  return { secret: setup.secret, recoveryCodes: confirmed.recoveryCodes };
}

describe.each(TARGETS)("identity two-factor on $name", ({ create }) => {
  let target: Target;
  const run = <A, E>(use: (db: Database) => Effect.Effect<A, E>) =>
    withDatabase(target.config, (db) => db.migrate().pipe(Effect.andThen(use(db))));

  beforeEach(async () => {
    target = await create();
  });
  afterEach(() => target.remove());

  test("computes RFC 6238 codes, accepts the window, and rejects replayed steps", () => {
    const rfcSeed = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    expect(totpCode(rfcSeed, Math.floor(59 / 30)).slice(0, 6)).toBe("287082");
    expect(totpCode(rfcSeed, Math.floor(1111111109 / 30))).toBe("081804");
    const now = new Date(1111111111 * 1000);
    const current = totpStep(now);
    expect(verifyTotpCode(rfcSeed, totpCode(rfcSeed, current), now, null)).toBe(current);
    expect(verifyTotpCode(rfcSeed, totpCode(rfcSeed, current - 1), now, null)).toBe(current - 1);
    expect(verifyTotpCode(rfcSeed, totpCode(rfcSeed, current + 2), now, null)).toBeUndefined();
    expect(verifyTotpCode(rfcSeed, totpCode(rfcSeed, current), now, current)).toBeUndefined();
    expect(generateTotpSecret()).toMatch(/^[A-Z2-7]+$/);
  });

  test("starts, confirms, and rejects expired or wrong setup codes", async () => {
    const now = new Date("2026-12-30T00:00:00.000Z");
    await run((db) =>
      Effect.gen(function* () {
        const user = yield* Effect.promise(() => createAdmin(db, now));
        const started = yield* beginTwoFactorSetup(db, user.id, { password: PASSWORD }, KEY, now);
        expect(started.otpauthUri.startsWith("otpauth://totp/Press:owner%40example.com")).toBe(
          true,
        );
        expect(started.secret).toMatch(/^[A-Z2-7]+$/);
        const wrong = yield* Effect.exit(
          confirmTwoFactorSetup(db, { userId: user.id, code: "000000" }, KEY, now, "session"),
        );
        expect(failureTag(wrong)).toBe("InvalidTwoFactorCode");
        const stillOff = yield* getTwoFactorStatus(db, user.id);
        expect(stillOff.enabled).toBe(false);

        const expired = yield* Effect.exit(
          confirmTwoFactorSetup(
            db,
            { userId: user.id, code: totpCode(started.secret, totpStep(now)) },
            KEY,
            new Date(now.getTime() + 11 * 60 * 1000),
            "session",
          ),
        );
        expect(failureTag(expired)).toBe("InvalidTwoFactorChallenge");
        expect((yield* getTwoFactorStatus(db, user.id)).enabled).toBe(false);
        expect((yield* Effect.promise(() => target.rows("SELECT id FROM two_factor"))).length).toBe(
          0,
        );

        yield* beginTwoFactorSetup(db, user.id, { password: PASSWORD }, KEY, now);
        const wrongPassword = yield* Effect.exit(
          beginTwoFactorSetup(db, user.id, { password: "wrong-password" }, KEY, now),
        );
        expect(failureTag(wrongPassword)).toBe("InvalidCredentials");
      }),
    );
  });

  test("stores secrets and recovery codes safely, shows codes once, and replaces them", async () => {
    const now = new Date("2026-12-30T00:00:00.000Z");
    await run((db) =>
      Effect.gen(function* () {
        const user = yield* Effect.promise(() => createAdmin(db, now));
        const { secret, recoveryCodes } = yield* Effect.promise(() =>
          enableTwoFactor(db, user, now),
        );
        expect(recoveryCodes).toHaveLength(10);
        const storedRows = yield* Effect.promise(() =>
          target.rows("SELECT secret_encrypted FROM two_factor"),
        );
        expect(String(storedRows[0]?.secret_encrypted)).not.toBe(secret);
        expect(String(storedRows[0]?.secret_encrypted).startsWith("v1:")).toBe(true);
        const codeRows = yield* Effect.promise(() =>
          target.rows("SELECT code_hash FROM two_factor_recovery_codes"),
        );
        expect(codeRows).toHaveLength(10);
        for (const row of codeRows) {
          expect(String(row.code_hash)).not.toContain("-");
          expect(String(row.code_hash)).toHaveLength(64);
        }
        expect(JSON.stringify(codeRows)).not.toContain(recoveryCodes[0] ?? "missing");
        const regenerated = yield* regenerateRecoveryCodes(
          db,
          user.id,
          { password: PASSWORD },
          KEY,
          now,
        );
        expect(regenerated.recoveryCodes).toHaveLength(10);
        expect(regenerated.recoveryCodes).not.toEqual(recoveryCodes);
        const afterRows = yield* Effect.promise(() =>
          target.rows("SELECT code_hash FROM two_factor_recovery_codes"),
        );
        expect(afterRows).toHaveLength(10);
        const oldHash = hashRecoveryCode(KEY, recoveryCodes[0] ?? "");
        expect(afterRows.some((row) => row.code_hash === oldHash)).toBe(false);
        const wrong = yield* Effect.exit(
          regenerateRecoveryCodes(db, user.id, { password: "wrong" }, KEY, now),
        );
        expect(failureTag(wrong)).toBe("InvalidCredentials");
      }),
    );
  });

  test("requires a second factor at login, rejects wrong or expired challenges, and rate limits", async () => {
    const now = new Date("2026-12-30T00:00:00.000Z");
    await run((db) =>
      Effect.gen(function* () {
        const user = yield* Effect.promise(() => createAdmin(db, now));
        const { secret } = yield* Effect.promise(() => enableTwoFactor(db, user, now));
        const loginAt = new Date(now.getTime() + 5 * 60 * 1000);

        const wrongPassword = yield* Effect.exit(
          login(db, { email: user.email, password: "wrong", ip: "10.0.0.1" }, loginAt),
        );
        expect(failureTag(wrongPassword)).toBe("InvalidCredentials");

        const first = yield* login(
          db,
          { email: user.email, password: PASSWORD, ip: "10.0.0.1" },
          loginAt,
        );
        expect(first.kind).toBe("challenge");
        if (first.kind !== "challenge") return;
        expect(first.action).toBe("verify");
        expect((yield* Effect.promise(() => target.rows("SELECT id FROM sessions"))).length).toBe(
          0,
        );
        const goodCode = totpCode(secret, totpStep(loginAt));
        const wrongCode = goodCode === "000000" ? "111111" : "000000";
        const declined = yield* Effect.exit(
          verifyTwoFactor(
            db,
            {
              challengeToken: first.challengeToken,
              method: "totp",
              code: wrongCode,
              ip: "10.0.0.1",
            },
            KEY,
            loginAt,
          ),
        );
        expect(failureTag(declined)).toBe("InvalidTwoFactorCode");

        const verified = yield* verifyTwoFactor(
          db,
          { challengeToken: first.challengeToken, method: "totp", code: goodCode, ip: "10.0.0.1" },
          KEY,
          loginAt,
        );
        expect(verified.user.id).toBe(user.id);
        expect(yield* resolveSession(db, verified.sessionToken, loginAt)).toBeDefined();
        const events = yield* listOutbox(db, 20);
        expect(events.filter((event) => event.type === USER_LOGGED_IN).length).toBe(2);

        // Same TOTP code cannot be replayed on a new challenge.
        const second = yield* login(
          db,
          { email: user.email, password: PASSWORD, ip: "10.0.0.1" },
          loginAt,
        );
        if (second.kind !== "challenge") throw new Error("expected challenge");
        const replay = yield* Effect.exit(
          verifyTwoFactor(
            db,
            {
              challengeToken: second.challengeToken,
              method: "totp",
              code: goodCode,
              ip: "10.0.0.1",
            },
            KEY,
            loginAt,
          ),
        );
        expect(failureTag(replay)).toBe("InvalidTwoFactorCode");

        // Expired challenge is rejected and removed.
        const expired = yield* login(
          db,
          { email: user.email, password: PASSWORD, ip: "10.0.0.2" },
          new Date(loginAt.getTime() + 6 * 60 * 1000),
        );
        if (expired.kind !== "challenge") throw new Error("expected challenge");
        const expiredExit = yield* Effect.exit(
          verifyTwoFactor(
            db,
            {
              challengeToken: expired.challengeToken,
              method: "totp",
              code: goodCode,
              ip: "10.0.0.2",
            },
            KEY,
            new Date(loginAt.getTime() + 12 * 60 * 1000),
          ),
        );
        expect(failureTag(expiredExit)).toBe("InvalidTwoFactorChallenge");

        // Five wrong codes on one challenge produce RateLimited and revoke the challenge.
        const brute = yield* login(
          db,
          { email: user.email, password: PASSWORD, ip: "10.0.0.3" },
          new Date(loginAt.getTime() + 20 * 60 * 1000),
        );
        if (brute.kind !== "challenge") throw new Error("expected challenge");
        for (let attempt = 1; attempt <= 5; attempt++) {
          const result = yield* Effect.exit(
            verifyTwoFactor(
              db,
              {
                challengeToken: brute.challengeToken,
                method: "totp",
                code: "000000",
                ip: "10.0.0.3",
              },
              KEY,
              new Date(loginAt.getTime() + 20 * 60 * 1000),
            ),
          );
          expect(failureTag(result)).toBe(attempt === 5 ? "RateLimited" : "InvalidTwoFactorCode");
        }
      }),
    );
  });

  test("consumes a recovery code once and rejects reused or unknown codes", async () => {
    const now = new Date("2026-12-30T00:00:00.000Z");
    await run((db) =>
      Effect.gen(function* () {
        const user = yield* Effect.promise(() => createAdmin(db, now));
        const { recoveryCodes } = yield* Effect.promise(() => enableTwoFactor(db, user, now));
        const loginAt = new Date(now.getTime() + 5 * 60 * 1000);
        const challenge = yield* login(
          db,
          { email: user.email, password: PASSWORD, ip: "10.0.0.1" },
          loginAt,
        );
        if (challenge.kind !== "challenge") throw new Error("expected challenge");
        const used = recoveryCodes[0] ?? "";
        const verified = yield* verifyTwoFactor(
          db,
          {
            challengeToken: challenge.challengeToken,
            method: "recovery",
            code: used,
            ip: "10.0.0.1",
          },
          KEY,
          loginAt,
        );
        expect(verified.user.id).toBe(user.id);
        const again = yield* login(
          db,
          { email: user.email, password: PASSWORD, ip: "10.0.0.1" },
          loginAt,
        );
        if (again.kind !== "challenge") throw new Error("expected challenge");
        const reused = yield* Effect.exit(
          verifyTwoFactor(
            db,
            {
              challengeToken: again.challengeToken,
              method: "recovery",
              code: used,
              ip: "10.0.0.1",
            },
            KEY,
            loginAt,
          ),
        );
        expect(failureTag(reused)).toBe("InvalidTwoFactorCode");
        const next = yield* verifyTwoFactor(
          db,
          {
            challengeToken: again.challengeToken,
            method: "recovery",
            code: recoveryCodes[1] ?? "",
            ip: "10.0.0.1",
          },
          KEY,
          loginAt,
        );
        expect(next.user.id).toBe(user.id);
      }),
    );
  });

  test("rejects a fifth wrong code across challenges with 429 and revokes the challenge", async () => {
    const now = new Date("2026-12-30T00:00:00.000Z");
    await run((db) =>
      Effect.gen(function* () {
        const user = yield* Effect.promise(() => createAdmin(db, now));
        yield* Effect.promise(() => enableTwoFactor(db, user, now));
        const loginAt = new Date(now.getTime() + 5 * 60 * 1000);
        for (let attempt = 1; attempt <= 4; attempt++) {
          const challenge = yield* login(
            db,
            { email: user.email, password: PASSWORD, ip: "10.0.0.1" },
            loginAt,
          );
          if (challenge.kind !== "challenge") throw new Error("expected challenge");
          const failed = yield* Effect.exit(
            verifyTwoFactor(
              db,
              {
                challengeToken: challenge.challengeToken,
                method: "totp",
                code: "000000",
                ip: "10.0.0.1",
              },
              KEY,
              loginAt,
            ),
          );
          expect(failureTag(failed)).toBe("InvalidTwoFactorCode");
        }
        const fifth = yield* login(
          db,
          { email: user.email, password: PASSWORD, ip: "10.0.0.1" },
          loginAt,
        );
        if (fifth.kind !== "challenge") throw new Error("expected challenge");
        const limited = yield* Effect.exit(
          verifyTwoFactor(
            db,
            {
              challengeToken: fifth.challengeToken,
              method: "totp",
              code: "000000",
              ip: "10.0.0.1",
            },
            KEY,
            loginAt,
          ),
        );
        expect(failureTag(limited)).toBe("RateLimited");
        expect(yield* resolveTwoFactorChallenge(db, fifth.challengeToken, loginAt)).toBeUndefined();
      }),
    );
  });

  test("allows only one concurrent setup confirmation and keeps ten recovery codes", async () => {
    const now = new Date("2026-12-30T00:00:00.000Z");
    await run((db) =>
      Effect.gen(function* () {
        const user = yield* Effect.promise(() => createAdmin(db, now));
        const setup = yield* beginTwoFactorSetup(db, user.id, { password: PASSWORD }, KEY, now);
        const code = totpCode(setup.secret, totpStep(now) + 1);
        const outcomes = yield* Effect.all(
          [
            Effect.exit(
              confirmTwoFactorSetup(
                db,
                { userId: user.id, code },
                KEY,
                new Date(now.getTime() + 31_000),
                "session",
              ),
            ),
            Effect.exit(
              confirmTwoFactorSetup(
                db,
                { userId: user.id, code },
                KEY,
                new Date(now.getTime() + 31_000),
                "session",
              ),
            ),
          ],
          { concurrency: "unbounded" },
        );
        expect(outcomes.filter((outcome) => Exit.isSuccess(outcome))).toHaveLength(1);
        const failure = outcomes.find((outcome) => Exit.isFailure(outcome));
        expect(failure ? failureTag(failure) : "success").toBe("TwoFactorAlreadyEnabled");
        expect(
          (yield* Effect.promise(() => target.rows("SELECT id FROM two_factor_recovery_codes")))
            .length,
        ).toBe(10);
      }),
    );
  });

  test("consumes a TOTP step only once when two requests arrive together", async () => {
    const now = new Date("2026-12-30T00:00:00.000Z");
    await run((db) =>
      Effect.gen(function* () {
        const user = yield* Effect.promise(() => createAdmin(db, now));
        const { secret } = yield* Effect.promise(() => enableTwoFactor(db, user, now));
        const loginAt = new Date(now.getTime() + 5 * 60 * 1000);
        const first = yield* login(
          db,
          { email: user.email, password: PASSWORD, ip: "10.0.0.1" },
          loginAt,
        );
        const second = yield* login(
          db,
          { email: user.email, password: PASSWORD, ip: "10.0.0.2" },
          loginAt,
        );
        if (first.kind !== "challenge" || second.kind !== "challenge") {
          throw new Error("expected challenges");
        }
        const code = totpCode(secret, totpStep(loginAt));
        const outcomes = yield* Effect.all(
          [
            Effect.exit(
              verifyTwoFactor(
                db,
                {
                  challengeToken: first.challengeToken,
                  method: "totp",
                  code,
                  ip: "10.0.0.1",
                },
                KEY,
                loginAt,
              ),
            ),
            Effect.exit(
              verifyTwoFactor(
                db,
                {
                  challengeToken: second.challengeToken,
                  method: "totp",
                  code,
                  ip: "10.0.0.2",
                },
                KEY,
                loginAt,
              ),
            ),
          ],
          { concurrency: "unbounded" },
        );
        expect(outcomes.filter((outcome) => Exit.isSuccess(outcome))).toHaveLength(1);
        const failure = outcomes.find((outcome) => Exit.isFailure(outcome));
        expect(failure ? failureTag(failure) : "success").toBe("InvalidTwoFactorCode");
        expect((yield* Effect.promise(() => target.rows("SELECT id FROM sessions"))).length).toBe(
          1,
        );
      }),
    );
  });

  test("consumes a recovery code only once when two requests arrive together", async () => {
    const now = new Date("2026-12-30T00:00:00.000Z");
    await run((db) =>
      Effect.gen(function* () {
        const user = yield* Effect.promise(() => createAdmin(db, now));
        const { recoveryCodes } = yield* Effect.promise(() => enableTwoFactor(db, user, now));
        const loginAt = new Date(now.getTime() + 5 * 60 * 1000);
        const first = yield* login(
          db,
          { email: user.email, password: PASSWORD, ip: "10.0.0.1" },
          loginAt,
        );
        const second = yield* login(
          db,
          { email: user.email, password: PASSWORD, ip: "10.0.0.2" },
          loginAt,
        );
        if (first.kind !== "challenge" || second.kind !== "challenge") {
          throw new Error("expected challenges");
        }
        const code = recoveryCodes[0] ?? "";
        const outcomes = yield* Effect.all(
          [
            Effect.exit(
              verifyTwoFactor(
                db,
                {
                  challengeToken: first.challengeToken,
                  method: "recovery",
                  code,
                  ip: "10.0.0.1",
                },
                KEY,
                loginAt,
              ),
            ),
            Effect.exit(
              verifyTwoFactor(
                db,
                {
                  challengeToken: second.challengeToken,
                  method: "recovery",
                  code,
                  ip: "10.0.0.2",
                },
                KEY,
                loginAt,
              ),
            ),
          ],
          { concurrency: "unbounded" },
        );
        expect(outcomes.filter((outcome) => Exit.isSuccess(outcome))).toHaveLength(1);
        const failure = outcomes.find((outcome) => Exit.isFailure(outcome));
        expect(failure ? failureTag(failure) : "success").toBe("InvalidTwoFactorCode");
        expect((yield* Effect.promise(() => target.rows("SELECT id FROM sessions"))).length).toBe(
          1,
        );
      }),
    );
  });

  test("disables only with password and code, blocks when required, and revokes other sessions", async () => {
    const now = new Date("2026-12-30T00:00:00.000Z");
    await run((db) =>
      Effect.gen(function* () {
        const user = yield* Effect.promise(() => createAdmin(db, now));
        const { secret, recoveryCodes } = yield* Effect.promise(() =>
          enableTwoFactor(db, user, now),
        );
        const later = new Date(now.getTime() + 5 * 60 * 1000);
        const first = yield* login(
          db,
          { email: user.email, password: PASSWORD, ip: "10.0.0.1" },
          later,
        );
        if (first.kind !== "challenge") throw new Error("expected challenge");
        const session = yield* verifyTwoFactor(
          db,
          {
            challengeToken: first.challengeToken,
            method: "totp",
            code: totpCode(secret, totpStep(later)),
            ip: "10.0.0.1",
          },
          KEY,
          later,
        );
        const second = yield* login(
          db,
          { email: user.email, password: PASSWORD, ip: "10.0.0.2" },
          new Date(later.getTime() + 31_000),
        );
        if (second.kind !== "challenge") throw new Error("expected challenge");
        const other = yield* verifyTwoFactor(
          db,
          {
            challengeToken: second.challengeToken,
            method: "totp",
            code: totpCode(secret, totpStep(new Date(later.getTime() + 31_000))),
            ip: "10.0.0.2",
          },
          KEY,
          new Date(later.getTime() + 31_000),
        );
        expect(other.sessionToken).not.toBe(session.sessionToken);

        const replayedForDisable = yield* Effect.exit(
          disableTwoFactor(
            db,
            user.id,
            { password: PASSWORD, method: "totp", code: totpCode(secret, totpStep(later)) },
            KEY,
            later,
            session.sessionToken,
          ),
        );
        expect(failureTag(replayedForDisable)).toBe("InvalidTwoFactorCode");

        const wrong = yield* Effect.exit(
          disableTwoFactor(
            db,
            user.id,
            { password: "wrong", method: "totp", code: totpCode(secret, 0) },
            KEY,
            later,
            session.sessionToken,
          ),
        );
        expect(failureTag(wrong)).toBe("InvalidCredentials");
        const wrongCode = yield* Effect.exit(
          disableTwoFactor(
            db,
            user.id,
            { password: PASSWORD, method: "recovery", code: "BAD-CODE" },
            KEY,
            later,
            session.sessionToken,
          ),
        );
        expect(failureTag(wrongCode)).toBe("InvalidTwoFactorCode");

        yield* setTwoFactorPolicy(db, admin, { requireTwoFactor: true }, now);
        const required = yield* Effect.exit(
          disableTwoFactor(
            db,
            user.id,
            {
              password: PASSWORD,
              method: "recovery",
              code: recoveryCodes[0] ?? "",
            },
            KEY,
            later,
            session.sessionToken,
          ),
        );
        expect(failureTag(required)).toBe("TwoFactorRequired");
        yield* setTwoFactorPolicy(db, admin, { requireTwoFactor: false }, now);

        const disabled = yield* disableTwoFactor(
          db,
          user.id,
          {
            password: PASSWORD,
            method: "recovery",
            code: recoveryCodes[0] ?? "",
          },
          KEY,
          later,
          session.sessionToken,
        );
        expect(disabled).toBeUndefined();
        expect((yield* getTwoFactorStatus(db, user.id)).enabled).toBe(false);
        expect(yield* resolveSession(db, other.sessionToken, later)).toBeUndefined();
        expect(yield* resolveSession(db, session.sessionToken, later)).toBeDefined();
        const again = yield* Effect.exit(
          disableTwoFactor(
            db,
            user.id,
            { password: PASSWORD, method: "totp", code: "000000" },
            KEY,
            later,
            session.sessionToken,
          ),
        );
        expect(failureTag(again)).toBe("TwoFactorNotEnabled");
        const nonAdmins: Actor[] = [
          { userId: null, role: "designer", permissions: BUILT_IN_ROLE_PERMISSIONS.designer },
          { userId: null, role: "editor", permissions: BUILT_IN_ROLE_PERMISSIONS.editor },
          { userId: null, role: "author", permissions: BUILT_IN_ROLE_PERMISSIONS.author },
          { userId: null, role: "anonymous", permissions: [] },
        ];
        for (const actor of nonAdmins) {
          const requireError = yield* Effect.exit(
            setTwoFactorPolicy(db, actor, { requireTwoFactor: true }, now),
          );
          expect(failureTag(requireError)).toBe("Forbidden");
          const readError = yield* Effect.exit(readTwoFactorPolicy(db, actor));
          expect(failureTag(readError)).toBe("Forbidden");
        }
      }),
    );
  });

  test("removes two-factor data and challenges when a user is deleted or disabled", async () => {
    const now = new Date("2026-12-30T00:00:00.000Z");
    await run((db) =>
      Effect.gen(function* () {
        const user = yield* Effect.promise(() => createAdmin(db, now));
        yield* Effect.promise(() => enableTwoFactor(db, user, now));
        const ownerRows = yield* Effect.promise(() =>
          target.rows(`SELECT password_hash FROM users WHERE id = '${user.id}'`),
        );
        const stamp = target.config.url ? `'${now.toISOString()}'` : String(now.getTime());
        const secondId = "01900000-0000-7000-8000-000000000001";
        const thirdId = "01900000-0000-7000-8000-000000000002";
        for (const [id, email] of [
          [secondId, "second@example.com"],
          [thirdId, "third@example.com"],
        ] as const) {
          yield* Effect.promise(() =>
            target.sql(
              `INSERT INTO users (id, email, name, password_hash, role, status, locale, created_at, updated_at) ` +
                `VALUES ('${id}', '${email}', '${email}', '${String(ownerRows[0]?.password_hash)}', 'admin', 'active', 'en', ${stamp}, ${stamp})`,
            ),
          );
        }
        const second: UserView = {
          id: secondId,
          email: "second@example.com",
          name: "second",
          role: "admin",
          status: "active",
          locale: "en",
          createdAt: now,
        };
        const third: UserView = {
          ...second,
          id: thirdId,
          email: "third@example.com",
          name: "third",
        };
        yield* Effect.promise(() => enableTwoFactor(db, second, now));
        yield* Effect.promise(() => enableTwoFactor(db, third, now));
        const later = new Date(now.getTime() + 5 * 60 * 1000);
        yield* login(db, { email: second.email, password: PASSWORD, ip: "10.0.0.1" }, later);
        yield* login(db, { email: third.email, password: PASSWORD, ip: "10.0.0.2" }, later);
        yield* setUserStatus(db, admin, thirdId, "disabled", later);
        for (const table of ["two_factor", "two_factor_recovery_codes", "two_factor_challenges"]) {
          const rows = yield* Effect.promise(() =>
            target.rows(`SELECT id FROM ${table} WHERE user_id = '${thirdId}'`),
          );
          expect(rows).toHaveLength(0);
        }
        yield* deleteUser(db, admin, secondId);
        for (const table of ["two_factor", "two_factor_recovery_codes", "two_factor_challenges"]) {
          const rows = yield* Effect.promise(() =>
            target.rows(`SELECT id FROM ${table} WHERE user_id = '${secondId}'`),
          );
          expect(rows).toHaveLength(0);
        }
      }),
    );
  });
});
