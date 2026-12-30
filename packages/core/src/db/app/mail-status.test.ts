import { Cause, Duration, Effect, Exit } from "effect";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { type Actor, BUILT_IN_ROLE_PERMISSIONS, ROLES } from "../../identity/index.ts";
import {
  listJobs,
  loadSecret,
  MAIL_JOB,
  MAX_ATTEMPTS,
  processOnce,
  RetryableJobFailure,
  readMailStatus,
  registerJob,
  registerMailHandler,
  resetHandlers,
  saveMailSettings,
  sendTestEmail,
  TEST_SUBJECT,
} from "../../operations/index.ts";
import { startTestSmtp, type TestSmtp } from "../testing/smtp-server.ts";
import { TARGETS, type Target, withDatabase } from "../testing/targets.ts";
import type { Database } from "./database.ts";

const JOB_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const admin: Actor = { userId: null, role: "admin", permissions: BUILT_IN_ROLE_PERMISSIONS.admin };
const actorFor = (role: string): Actor => ({
  userId: null,
  role,
  permissions:
    role in BUILT_IN_ROLE_PERMISSIONS
      ? BUILT_IN_ROLE_PERMISSIONS[role as keyof typeof BUILT_IN_ROLE_PERMISSIONS]
      : [],
});
const password = "mail-secret-value";
const testBody = "This is a test email from Press. If you received it, mail settings work.";
const settingsFor = (port: number) => ({
  host: "127.0.0.1",
  port,
  encryption: "none" as const,
  username: "press",
  password,
  fromAddress: "site@example.test",
  fromName: "Press",
});
const tag = (exit: Exit.Exit<unknown, unknown>) => {
  const error = Exit.isFailure(exit) ? Cause.squash(exit.cause) : undefined;
  return typeof error === "object" && error && "_tag" in error ? String(error._tag) : undefined;
};

describe.each(TARGETS)("mail status on $name", ({ create }) => {
  let target: Target;
  let smtp: TestSmtp;
  const run = <A, E>(use: (db: Database) => Effect.Effect<A, E>) =>
    withDatabase(target.config, (db) => db.migrate().pipe(Effect.andThen(use(db))));
  beforeEach(async () => {
    resetHandlers();
    target = await create();
    smtp = startTestSmtp();
  });
  afterEach(async () => {
    smtp.stop();
    await target.remove();
  });

  test("sends a test email and refuses a bad address or missing settings", async () => {
    await run((db) =>
      Effect.gen(function* () {
        expect(tag(yield* sendTestEmail(db, admin, "a@example.test").pipe(Effect.exit))).toBe(
          "MailNotConfigured",
        );
        const key = yield* loadSecret(target.config.dataDir, { PRESS_SECRET: "c".repeat(64) });
        yield* saveMailSettings(db, admin, settingsFor(smtp.port), key);
        expect(tag(yield* sendTestEmail(db, admin, "bad").pipe(Effect.exit))).toBe("InvalidMail");
        expect(yield* listJobs(db)).toEqual([]);
        registerMailHandler(db, key);
        yield* sendTestEmail(db, admin, "a@example.test");
        expect(yield* listJobs(db)).toHaveLength(1);
        yield* processOnce(db);
        expect(smtp.messages[0]?.data).toContain(`Subject: ${TEST_SUBJECT}`);
        const sent = yield* readMailStatus(db, admin);
        expect(sent).toMatchObject({ outcome: "sent", errorCode: null });
        expect(sent?.updatedAt).toBeInstanceOf(Date);
        for (const role of ROLES.filter((role) => role !== "admin")) {
          const actor = actorFor(role);
          const before = yield* listJobs(db);
          expect(tag(yield* sendTestEmail(db, actor, "a@example.test").pipe(Effect.exit))).toBe(
            "Forbidden",
          );
          expect(tag(yield* readMailStatus(db, actor).pipe(Effect.exit))).toBe("Forbidden");
          expect(yield* listJobs(db)).toEqual(before);
        }
      }),
    );
  });

  test("records failed status on permanent and fifth temporary refusal", async () => {
    smtp.stop();
    smtp = startTestSmtp({ rcpt: 550 });
    await run((db) =>
      Effect.gen(function* () {
        const key = yield* loadSecret(target.config.dataDir, { PRESS_SECRET: "d".repeat(64) });
        yield* saveMailSettings(db, admin, settingsFor(smtp.port), key);
        registerMailHandler(db, key);
        yield* sendTestEmail(db, admin, "a@example.test");
        yield* processOnce(db);
        const failed = yield* readMailStatus(db, admin);
        expect(failed).toMatchObject({ outcome: "failed", errorCode: "smtp_550" });
        expect(failed?.updatedAt).toBeInstanceOf(Date);
        expect(JSON.stringify(failed)).not.toContain(password);
        expect(JSON.stringify(failed)).not.toContain(testBody);
        smtp.stop();
        smtp = startTestSmtp({ rcpt: 450 });
        yield* saveMailSettings(db, admin, settingsFor(smtp.port), key);
        yield* sendTestEmail(db, admin, "b@example.test");
        for (let attempt = 1; attempt < MAX_ATTEMPTS; attempt++) yield* processOnce(db);
        expect(yield* readMailStatus(db, admin)).toMatchObject({ errorCode: "smtp_550" });
        yield* processOnce(db);
        const fifth = yield* readMailStatus(db, admin);
        expect(fifth).toMatchObject({ outcome: "failed", errorCode: "smtp_450" });
        expect(fifth?.updatedAt).toBeInstanceOf(Date);
      }),
    );
  });

  test("keeps sent status after a recorded send, and stores timeout failure", async () => {
    smtp.stop();
    smtp = startTestSmtp({ rcpt: 550 });
    await run((db) =>
      Effect.gen(function* () {
        const key = yield* loadSecret(target.config.dataDir, { PRESS_SECRET: "f".repeat(64) });
        yield* saveMailSettings(db, admin, settingsFor(smtp.port), key);
        registerMailHandler(db, key);
        yield* sendTestEmail(db, admin, "a@example.test");
        yield* processOnce(db);
        smtp.stop();
        smtp = startTestSmtp();
        yield* saveMailSettings(db, admin, settingsFor(smtp.port), key);
        yield* sendTestEmail(db, admin, "a@example.test");
        yield* processOnce(db);
        const sentId = (yield* listJobs(db)).find((job) => job.status === "done")?.id ?? "";
        expect(sentId).toMatch(JOB_ID);
        resetHandlers();
        registerJob(MAIL_JOB, {
          timeout: Duration.millis(1_000),
          run: () => Effect.fail(new RetryableJobFailure({ code: "timeout" })),
        });
        yield* Effect.promise(() =>
          target.sql(
            `update jobs set status = 'pending', attempts = 4, locked_until = null where id = '${sentId}'`,
          ),
        );
        yield* processOnce(db);
        expect(yield* readMailStatus(db, admin)).toMatchObject({
          outcome: "sent",
          errorCode: null,
        });
        yield* sendTestEmail(db, admin, "a@example.test");
        for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) yield* processOnce(db);
        expect(yield* readMailStatus(db, admin)).toMatchObject({
          outcome: "failed",
          errorCode: "timeout",
        });
      }),
    );
  });
});
