import { Effect, Exit } from "effect";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  ensureSetupCode,
  hasAnyUser,
  prepareSetupCode,
  setupFirstAdmin,
  USER_LOGGED_IN,
} from "../../identity/index.ts";
import { TARGETS, type Target, withDatabase } from "../testing/targets.ts";
import type { Database } from "./database.ts";
import { listOutbox } from "./outbox.ts";

function failureTag<A, E extends { _tag: string }>(exit: Exit.Exit<A, E>): string | undefined {
  if (!Exit.isFailure(exit)) return undefined;
  const reason = exit.cause.reasons[0];
  return reason && reason._tag === "Fail" ? reason.error._tag : undefined;
}

describe.each(TARGETS)("identity initial setup on $name", ({ create }) => {
  let target: Target;
  const run = <A, E>(use: (db: Database) => Effect.Effect<A, E>) =>
    withDatabase(target.config, (db) => db.migrate().pipe(Effect.andThen(use(db))));

  beforeEach(async () => {
    target = await create();
  });
  afterEach(() => target.remove());

  test("creates a hashed setup code, creates the first admin, and closes setup permanently", async () => {
    const now = new Date("2026-12-29T00:00:00.000Z");
    const password = "correct-horse-battery-staple";

    const result = await run((db) =>
      Effect.gen(function* () {
        expect(yield* hasAnyUser(db)).toBe(false);

        const missingCode = yield* Effect.exit(
          setupFirstAdmin(
            db,
            { code: "AAAA-BBBB-CCCC-DDDD", email: "Admin@Example.com", name: "Admin", password },
            now,
          ),
        );
        expect(failureTag(missingCode)).toBe("InvalidSetupCode");

        const setup = yield* ensureSetupCode(db, now);
        expect(setup.needed).toBe(true);
        expect(setup.code).toMatch(/^[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}$/);

        const code = setup.code ?? "";

        const wrong = yield* Effect.exit(
          setupFirstAdmin(
            db,
            { code: "AAAA-BBBB-CCCC-DDDD", email: "Admin@Example.com", name: "Admin", password },
            now,
          ),
        );
        expect(failureTag(wrong)).toBe("InvalidSetupCode");
        expect(yield* hasAnyUser(db)).toBe(false);

        const shortPass = yield* Effect.exit(
          setupFirstAdmin(
            db,
            { code, email: "Admin@Example.com", name: "Admin", password: "short" },
            now,
          ),
        );
        expect(failureTag(shortPass)).toBe("InvalidUserInput");

        const created = yield* setupFirstAdmin(
          db,
          {
            code: code.toLowerCase().replaceAll("-", ""),
            email: "Admin@Example.com",
            name: "Site Owner",
            password,
          },
          now,
        );
        expect(created.user.email).toBe("admin@example.com");
        expect(created.user.name).toBe("Site Owner");
        expect(created.user.role).toBe("admin");
        expect(created.user.status).toBe("active");
        expect(JSON.stringify(created.user)).not.toContain(password);
        expect(created.sessionToken.length).toBeGreaterThanOrEqual(32);

        const after = yield* ensureSetupCode(db, now);
        expect(after).toEqual({ needed: false });

        const second = yield* Effect.exit(
          setupFirstAdmin(db, { code, email: "other@example.com", name: "Other", password }, now),
        );
        expect(failureTag(second)).toBe("AlreadyInitialized");

        const events = yield* listOutbox(db, 10);
        expect(events.some((ev) => ev.type === USER_LOGGED_IN)).toBe(true);
        expect(JSON.stringify(events)).not.toContain("admin@example.com");
        expect(JSON.stringify(events)).not.toContain(password);

        return { code, sessionToken: created.sessionToken };
      }),
    );

    const userRows = await target.rows("SELECT password_hash FROM users");
    expect(userRows).toHaveLength(1);
    expect(JSON.stringify(userRows)).not.toContain(password);

    const codeRows = await target.rows("SELECT code_hash, used_at FROM setup_codes");
    expect(codeRows).toHaveLength(1);
    expect(JSON.stringify(codeRows)).not.toContain(result.code);
    expect(JSON.stringify(codeRows)).not.toContain(result.code.replaceAll("-", ""));

    const sessionRows = await target.rows("SELECT token_hash FROM sessions");
    expect(sessionRows).toHaveLength(1);
    expect(JSON.stringify(sessionRows)).not.toContain(result.sessionToken);
  });

  test("prepareSetupCode returns a setup code before initialization and a clean error on bad config", async () => {
    await run(() => Effect.void);
    const env = target.config.url
      ? { PRESS_DATA_DIR: target.config.dataDir, PRESS_DATABASE_URL: target.config.url }
      : { PRESS_DATA_DIR: target.config.dataDir };
    const ready = await prepareSetupCode(env);
    expect("error" in ready).toBe(false);
    if (!("error" in ready)) {
      expect(ready.needed).toBe(true);
      expect(ready.code).toMatch(/^[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}-[2-9A-Z]{4}$/);
    }

    const failed = await prepareSetupCode({
      PRESS_DATA_DIR: target.config.dataDir,
      PRESS_DATABASE_URL: "not-a-valid-url",
    });
    expect("error" in failed).toBe(true);
  });
});
