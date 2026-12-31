import { Effect, Exit } from "effect";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  confirmPasswordReset,
  ensureSetupCode,
  LOGIN_WINDOW_MS,
  type LoginResult,
  login,
  logout,
  RESET_TTL_MS,
  requestPasswordReset,
  resolveSession,
  SESSION_TTL_MS,
  setupFirstAdmin,
  USER_LOGGED_IN,
} from "../../identity/index.ts";
import { listJobs, MAIL_JOB } from "../../operations/index.ts";
import { TARGETS, type Target, withDatabase } from "../testing/targets.ts";
import type { Database } from "./database.ts";
import { listOutbox } from "./outbox.ts";

function failureTag<A, E extends { _tag: string }>(exit: Exit.Exit<A, E>): string | undefined {
  if (!Exit.isFailure(exit)) return undefined;
  const reason = exit.cause.reasons[0];
  return reason && reason._tag === "Fail" ? reason.error._tag : undefined;
}

function sessionOf(result: LoginResult): Extract<LoginResult, { kind: "session" }> {
  if (result.kind !== "session") throw new Error("expected session");
  return result;
}

describe.each(TARGETS)("identity auth, rate limit, and password reset on $name", ({ create }) => {
  let target: Target;
  const run = <A, E>(use: (db: Database) => Effect.Effect<A, E>) =>
    withDatabase(target.config, (db) => db.migrate().pipe(Effect.andThen(use(db))));

  beforeEach(async () => {
    target = await create();
  });
  afterEach(() => target.remove());

  test("logs in, resolves sliding session, logs out, and rejects unknown or wrong credentials", async () => {
    const start = new Date("2026-12-29T00:00:00.000Z");
    const password = "very-strong-passphrase";

    await run((db) =>
      Effect.gen(function* () {
        const setup = yield* ensureSetupCode(db, start);
        yield* setupFirstAdmin(
          db,
          { code: setup.code ?? "", email: "owner@example.com", name: "Owner", password },
          start,
        );

        const wrongPass = yield* Effect.exit(
          login(
            db,
            { email: "owner@example.com", password: "wrong-password", ip: "10.0.0.1" },
            start,
          ),
        );
        expect(failureTag(wrongPass)).toBe("InvalidCredentials");

        const missingEmail = yield* Effect.exit(
          login(db, { email: "nobody@example.com", password, ip: "10.0.0.1" }, start),
        );
        expect(failureTag(missingEmail)).toBe("InvalidCredentials");

        const signedIn = sessionOf(
          yield* login(db, { email: "OWNER@example.com", password, ip: "10.0.0.1" }, start),
        );
        expect(signedIn.user.email).toBe("owner@example.com");
        expect(JSON.stringify(signedIn.user)).not.toContain(password);

        // Session resolves immediately and extends when past half lifetime.
        const resolved = yield* resolveSession(db, signedIn.sessionToken, start);
        expect(resolved?.user.id).toBe(signedIn.user.id);
        expect(resolved?.actor.permissions).toContain("users.manage");

        const day5 = new Date(start.getTime() + SESSION_TTL_MS * 0.7);
        const extended = yield* resolveSession(db, signedIn.sessionToken, day5);
        expect(extended?.user.id).toBe(signedIn.user.id);

        // After original 7-day mark, sliding session is still valid.
        const day8 = new Date(start.getTime() + SESSION_TTL_MS + 60_000);
        const stillValid = yield* resolveSession(db, signedIn.sessionToken, day8);
        expect(stillValid?.user.id).toBe(signedIn.user.id);

        // Logout revokes the session immediately.
        yield* logout(db, signedIn.sessionToken);
        expect(yield* resolveSession(db, signedIn.sessionToken, day8)).toBeUndefined();

        const events = yield* listOutbox(db, 10);
        expect(events.filter((ev) => ev.type === USER_LOGGED_IN).length).toBeGreaterThanOrEqual(2);
      }),
    );
  });

  test("enforces 5 failed login attempts per 15 minutes per account and per IP", async () => {
    const start = new Date("2026-12-29T00:00:00.000Z");
    const password = "test-passphrase-alpha";

    await run((db) =>
      Effect.gen(function* () {
        const setup = yield* ensureSetupCode(db, start);
        yield* setupFirstAdmin(
          db,
          { code: setup.code ?? "", email: "owner@example.com", name: "Owner", password },
          start,
        );

        // 5 failed attempts from different IPs hit the per-email limit.
        for (let i = 0; i < 5; i++) {
          const fail = yield* Effect.exit(
            login(
              db,
              { email: "owner@example.com", password: "wrong", ip: `192.0.2.${i + 1}` },
              new Date(start.getTime() + i * 1000),
            ),
          );
          expect(failureTag(fail)).toBe("InvalidCredentials");
        }

        // 6th attempt fails with RateLimited even with the right password and a new IP.
        const blocked = yield* Effect.exit(
          login(
            db,
            { email: "owner@example.com", password, ip: "198.51.100.1" },
            new Date(start.getTime() + 10_000),
          ),
        );
        expect(failureTag(blocked)).toBe("RateLimited");

        // After 15 minutes, login succeeds again.
        const afterWindow = new Date(start.getTime() + LOGIN_WINDOW_MS + 10_000);
        const recovered = sessionOf(
          yield* login(
            db,
            { email: "owner@example.com", password, ip: "198.51.100.1" },
            afterWindow,
          ),
        );
        expect(recovered.user.email).toBe("owner@example.com");

        // 5 failed attempts from one IP across different emails hit the per-IP limit.
        for (let i = 0; i < 5; i++) {
          const fail = yield* Effect.exit(
            login(
              db,
              { email: `unknown${i}@example.com`, password: "wrong", ip: "203.0.113.9" },
              new Date(afterWindow.getTime() + i * 1000),
            ),
          );
          expect(failureTag(fail)).toBe("InvalidCredentials");
        }
        const ipBlocked = yield* Effect.exit(
          login(
            db,
            { email: "owner@example.com", password, ip: "203.0.113.9" },
            new Date(afterWindow.getTime() + 10_000),
          ),
        );
        expect(failureTag(ipBlocked)).toBe("RateLimited");
      }),
    );
  });

  test("queues password reset email, hides unknown emails, rotates password, and revokes old sessions", async () => {
    const start = new Date("2026-12-29T00:00:00.000Z");
    const oldPassword = "old-secret-passphrase";
    const newPassword = "new-secret-passphrase";

    const resetToken = await run((db) =>
      Effect.gen(function* () {
        const setup = yield* ensureSetupCode(db, start);
        const created = yield* setupFirstAdmin(
          db,
          {
            code: setup.code ?? "",
            email: "owner@example.com",
            name: "Owner",
            password: oldPassword,
          },
          start,
        );

        // Unknown email succeeds silently without queuing any mail job.
        yield* requestPasswordReset(
          db,
          { email: "ghost@example.com", baseUrl: "https://site.example" },
          start,
        );
        expect(yield* listJobs(db, 10)).toHaveLength(0);

        // Active user queues one mail job containing the reset link.
        yield* requestPasswordReset(
          db,
          { email: "owner@example.com", baseUrl: "https://site.example" },
          start,
        );
        const jobs = yield* listJobs(db, 10);
        expect(jobs).toHaveLength(1);
        expect(jobs[0]?.type).toBe(MAIL_JOB);
        const payload = jobs[0]?.payload as { to: string; text: string };
        expect(payload.to).toBe("owner@example.com");
        const match = /token=([^\s]+)/.exec(payload.text);
        expect(match?.[1]).toBeTruthy();
        const token = decodeURIComponent(match?.[1] ?? "");

        // Expired token is rejected.
        const expired = yield* Effect.exit(
          confirmPasswordReset(
            db,
            { token, password: newPassword },
            new Date(start.getTime() + RESET_TTL_MS + 1000),
          ),
        );
        expect(failureTag(expired)).toBe("InvalidToken");

        // Valid token updates password and revokes existing session.
        yield* confirmPasswordReset(
          db,
          { token, password: newPassword },
          new Date(start.getTime() + 1000),
        );
        expect(
          yield* resolveSession(db, created.sessionToken, new Date(start.getTime() + 2000)),
        ).toBeUndefined();

        // Reusing token fails.
        const reused = yield* Effect.exit(
          confirmPasswordReset(
            db,
            { token, password: "another-valid-pass" },
            new Date(start.getTime() + 2000),
          ),
        );
        expect(failureTag(reused)).toBe("InvalidToken");

        // Old password fails; new password works.
        const oldLogin = yield* Effect.exit(
          login(
            db,
            { email: "owner@example.com", password: oldPassword, ip: "10.0.0.1" },
            new Date(start.getTime() + 3000),
          ),
        );
        expect(failureTag(oldLogin)).toBe("InvalidCredentials");

        const newLogin = sessionOf(
          yield* login(
            db,
            { email: "owner@example.com", password: newPassword, ip: "10.0.0.1" },
            new Date(start.getTime() + 3000),
          ),
        );
        expect(newLogin.user.email).toBe("owner@example.com");
        return token;
      }),
    );

    // P2: Raw reset token is never stored in password_resets.
    const resetRows = await target.rows("SELECT token_hash FROM password_resets");
    expect(resetRows).toHaveLength(1);
    expect(JSON.stringify(resetRows)).not.toContain(resetToken);
  });

  test("rejects disabled accounts, short reset passwords, unknown tokens, and stores only hashed login tokens", async () => {
    const start = new Date("2026-12-29T00:00:00.000Z");
    const password = "test-passphrase-beta";

    const loginToken = await run((db) =>
      Effect.gen(function* () {
        const setup = yield* ensureSetupCode(db, start);
        yield* setupFirstAdmin(
          db,
          { code: setup.code ?? "", email: "owner@example.com", name: "Owner", password },
          start,
        );
        const signedIn = sessionOf(
          yield* login(db, { email: "owner@example.com", password, ip: "10.0.0.1" }, start),
        );

        const badScheme = yield* Effect.exit(
          requestPasswordReset(
            db,
            { email: "owner@example.com", baseUrl: "javascript:alert(1)" },
            start,
          ),
        );
        expect(failureTag(badScheme)).toBe("InvalidUserInput");

        const shortReset = yield* Effect.exit(
          confirmPasswordReset(db, { token: "any-token", password: "short" }, start),
        );
        expect(failureTag(shortReset)).toBe("InvalidUserInput");

        const unknownToken = yield* Effect.exit(
          confirmPasswordReset(
            db,
            { token: "unknown-token", password: "new-valid-password" },
            start,
          ),
        );
        expect(failureTag(unknownToken)).toBe("InvalidToken");

        return signedIn.sessionToken;
      }),
    );

    // P2: Login session token is stored only as a hash.
    const sessionRows = await target.rows("SELECT token_hash FROM sessions");
    expect(JSON.stringify(sessionRows)).not.toContain(loginToken);

    // Disable the user and verify login, resolveSession, and password reset all reject/ignore.
    await target.rows("UPDATE users SET status = 'disabled'");

    await run((db) =>
      Effect.gen(function* () {
        expect(yield* resolveSession(db, loginToken, start)).toBeUndefined();

        const disabledLogin = yield* Effect.exit(
          login(db, { email: "owner@example.com", password, ip: "10.0.0.2" }, start),
        );
        expect(failureTag(disabledLogin)).toBe("InvalidCredentials");

        yield* requestPasswordReset(
          db,
          { email: "owner@example.com", baseUrl: "https://site.example" },
          start,
        );
        expect(yield* listJobs(db, 10)).toHaveLength(0);
      }),
    );
  });
});
