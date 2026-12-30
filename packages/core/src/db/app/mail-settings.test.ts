import { Effect, Exit } from "effect";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { type Actor, BUILT_IN_ROLE_PERMISSIONS, ROLES } from "../../identity/index.ts";
import { loadSecret, readMailSettings, saveMailSettings } from "../../operations/index.ts";
import { TARGETS, type Target, withDatabase } from "../testing/targets.ts";
import type { Database } from "./database.ts";

const admin: Actor = { userId: null, role: "admin", permissions: BUILT_IN_ROLE_PERMISSIONS.admin };
const actorFor = (role: string): Actor => ({
  userId: null,
  role,
  permissions:
    role in BUILT_IN_ROLE_PERMISSIONS
      ? BUILT_IN_ROLE_PERMISSIONS[role as keyof typeof BUILT_IN_ROLE_PERMISSIONS]
      : [],
});
const sample = {
  host: "smtp.example.test",
  port: 587,
  encryption: "starttls" as const,
  username: "press",
  password: "s3cret-mail",
  fromAddress: "site@example.test",
  fromName: "Press",
};

describe.each(TARGETS)("mail settings on $name", ({ create }) => {
  let target: Target;
  const run = <A, E>(use: (db: Database) => Effect.Effect<A, E>) =>
    withDatabase(target.config, (db) => db.migrate().pipe(Effect.andThen(use(db))));

  beforeEach(async () => {
    target = await create();
  });
  afterEach(() => target.remove());

  test("stores settings and never returns the password", async () => {
    const lines: string[] = [];
    const write = process.stdout.write.bind(process.stdout);
    process.stdout.write = ((chunk: string | Uint8Array) => {
      lines.push(String(chunk));
      return true;
    }) as typeof process.stdout.write;
    try {
      await run((db) =>
        Effect.gen(function* () {
          const key = yield* loadSecret(target.config.dataDir, { PRESS_SECRET: "a".repeat(64) });
          const saved = yield* saveMailSettings(db, admin, sample, key);
          expect(saved).toEqual({
            host: sample.host,
            port: sample.port,
            encryption: sample.encryption,
            username: sample.username,
            fromAddress: sample.fromAddress,
            fromName: sample.fromName,
            passwordSet: true,
          });
          expect(JSON.stringify(saved)).not.toContain(sample.password);
          const read = yield* readMailSettings(db, admin);
          expect(read).toEqual(saved);
        }),
      );
      const stored = await target.rows("SELECT value FROM settings WHERE key = 'mail.password'");
      expect(stored).toHaveLength(1);
      expect(String(stored[0]?.value)).not.toBe(sample.password);
      expect(String(stored[0]?.value).startsWith("v1:")).toBe(true);
      expect(lines.join("")).not.toContain(sample.password);
      expect(lines.join("")).not.toContain("a".repeat(64));
    } finally {
      process.stdout.write = write;
    }
    expect((await target.columns("settings")).sort()).toEqual([
      "key true",
      "updated_at true",
      "value true",
    ]);
  });

  test("refuses invalid settings and keeps the stored ones", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const key = yield* loadSecret(target.config.dataDir, { PRESS_SECRET: "b".repeat(64) });
        yield* saveMailSettings(db, admin, sample, key);
        const refused = yield* saveMailSettings(
          db,
          admin,
          { ...sample, port: 0, fromAddress: "not-an-email" },
          key,
        ).pipe(Effect.exit);
        expect(Exit.isFailure(refused)).toBe(true);
        expect(yield* readMailSettings(db, admin)).toMatchObject({ host: sample.host, port: 587 });
      }),
    );
  });

  test("refuses every role except admin and leaves data unchanged", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const key = yield* loadSecret(target.config.dataDir, { PRESS_SECRET: "c".repeat(64) });
        yield* saveMailSettings(db, admin, sample, key);
        for (const role of ROLES) {
          if (role === "admin") continue;
          const actor = actorFor(role);
          const save = yield* saveMailSettings(
            db,
            actor,
            { ...sample, host: "other.test" },
            key,
          ).pipe(Effect.exit);
          const read = yield* readMailSettings(db, actor).pipe(Effect.exit);
          expect(Exit.isFailure(save)).toBe(true);
          expect(Exit.isFailure(read)).toBe(true);
        }
        expect(yield* readMailSettings(db, admin)).toMatchObject({ host: sample.host });
      }),
    );
  });

  test("allows a custom role with site.manage and rejects one without it", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const key = yield* loadSecret(target.config.dataDir, { PRESS_SECRET: "e".repeat(64) });
        const allowed: Actor = {
          userId: "custom-user",
          role: "custom-site",
          permissions: ["site.manage"],
        };
        const denied: Actor = {
          userId: "custom-user",
          role: "custom-users",
          permissions: ["users.manage"],
        };
        yield* saveMailSettings(db, allowed, { ...sample, host: "custom.test" }, key);
        expect(yield* readMailSettings(db, allowed)).toMatchObject({ host: "custom.test" });
        expect(
          Exit.isFailure(
            yield* saveMailSettings(db, denied, { ...sample, host: "denied.test" }, key).pipe(
              Effect.exit,
            ),
          ),
        ).toBe(true);
        expect(yield* readMailSettings(db, admin)).toMatchObject({ host: "custom.test" });
      }),
    );
  });

  test("round-trips any stored password", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const key = yield* loadSecret(target.config.dataDir, { PRESS_SECRET: "d".repeat(64) });
        for (let i = 0; i < 12; i++) {
          const password = `p-${i}-${Math.random().toString(36).slice(2)}`;
          yield* saveMailSettings(db, admin, { ...sample, password }, key);
          const view = yield* readMailSettings(db, admin);
          expect(JSON.stringify(view)).not.toContain(password);
        }
      }),
    );
  });
});
