import { Effect, Exit } from "effect";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { type Actor, BUILT_IN_ROLE_PERMISSIONS } from "../../identity/index.ts";
import {
  enqueueMail,
  listJobs,
  loadSecret,
  MAIL_TIMEOUT_MS,
  processOnce,
  registerMailHandler,
  resetHandlers,
  saveMailSettings,
} from "../../operations/index.ts";
import { startTestSmtp, type TestSmtp } from "../testing/smtp-server.ts";
import { TARGETS, type Target, withDatabase } from "../testing/targets.ts";
import type { Database } from "./database.ts";

const JOB_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const admin: Actor = { userId: null, role: "admin", permissions: BUILT_IN_ROLE_PERMISSIONS.admin };
const password = "mail-secret-value";
const settingsFor = (port: number) => ({
  host: "127.0.0.1",
  port,
  encryption: "none" as const,
  username: "press",
  password,
  fromAddress: "site@example.test",
  fromName: "Press",
});

async function captureStdout(run: () => Promise<void>): Promise<string> {
  const lines: string[] = [];
  const write = process.stdout.write.bind(process.stdout);
  process.stdout.write = ((chunk: string | Uint8Array) => {
    lines.push(String(chunk));
    return true;
  }) as typeof process.stdout.write;
  try {
    await run();
    return lines.join("");
  } finally {
    process.stdout.write = write;
  }
}

describe.each(TARGETS)("mail send on $name", ({ create }) => {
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

  test("queues mail with the command and drops it when the command fails", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const failed = yield* db
          .transaction((tx) =>
            Effect.gen(function* () {
              yield* enqueueMail(tx, {
                to: "a@example.test",
                subject: "Hello",
                text: "Body",
              });
              return yield* Effect.fail("cancelled");
            }),
          )
          .pipe(Effect.exit);
        expect(Exit.isFailure(failed)).toBe(true);
        expect(yield* listJobs(db)).toEqual([]);
        yield* db.transaction((tx) =>
          enqueueMail(tx, { to: "a@example.test", subject: "Hello", text: "Body" }),
        );
        const jobs = yield* listJobs(db);
        expect(jobs).toHaveLength(1);
        expect(JSON.stringify(jobs[0]?.payload)).not.toContain("password");
        expect(JSON.stringify(jobs[0]?.payload)).toContain("a@example.test");
      }),
    );
  });

  test("sends a queued message to the local mail server once", async () => {
    const output = await captureStdout(async () => {
      await run((db) =>
        Effect.gen(function* () {
          const key = yield* loadSecret(target.config.dataDir, { PRESS_SECRET: "a".repeat(64) });
          yield* saveMailSettings(db, admin, settingsFor(smtp.port), key);
          registerMailHandler(db, key);
          yield* db.transaction((tx) =>
            enqueueMail(tx, { to: "a@example.test", subject: "Hello", text: "Secret body" }),
          );
          expect(yield* processOnce(db)).toBe(true);
          expect(smtp.messages).toHaveLength(1);
          expect(smtp.messages[0]?.data).toContain("Subject: Hello");
          const id = (yield* listJobs(db))[0]?.id ?? "";
          expect(id).toMatch(JOB_ID);
          yield* Effect.promise(() =>
            target.sql(
              `update jobs set status = 'pending', attempts = 0, locked_until = null where id = '${id}'`,
            ),
          );
          expect(yield* processOnce(db)).toBe(true);
          expect(smtp.messages).toHaveLength(1);
        }),
      );
    });
    expect(output).not.toContain(password);
    expect(output).not.toContain("Secret body");
  });

  test("retries a temporary refusal and fails a permanent one", async () => {
    smtp.stop();
    smtp = startTestSmtp({ rcpt: 450 });
    const output = await captureStdout(async () => {
      await run((db) =>
        Effect.gen(function* () {
          const key = yield* loadSecret(target.config.dataDir, { PRESS_SECRET: "b".repeat(64) });
          yield* saveMailSettings(db, admin, settingsFor(smtp.port), key);
          registerMailHandler(db, key);
          yield* db.transaction((tx) =>
            enqueueMail(tx, { to: "a@example.test", subject: "Hello", text: "Body" }),
          );
          yield* processOnce(db);
          expect((yield* listJobs(db))[0]).toMatchObject({ status: "pending", attempts: 1 });
          smtp.stop();
          smtp = startTestSmtp({ rcpt: 550 });
          yield* saveMailSettings(db, admin, settingsFor(smtp.port), key);
          yield* processOnce(db);
          const job = (yield* listJobs(db))[0];
          expect(job).toMatchObject({ status: "failed", lastError: "smtp_550" });
        }),
      );
    });
    expect(output).toContain("smtp_550");
    expect(output).toContain("email.send");
    expect(output).not.toContain(password);
    expect(output).not.toContain("Body");
  });

  test("fails permanently when mail settings are missing", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const key = yield* loadSecret(target.config.dataDir, { PRESS_SECRET: "c".repeat(64) });
        registerMailHandler(db, key);
        yield* db.transaction((tx) =>
          enqueueMail(tx, { to: "a@example.test", subject: "Hello", text: "Body" }),
        );
        yield* processOnce(db);
        expect((yield* listJobs(db))[0]).toMatchObject({
          status: "failed",
          lastError: "not_configured",
        });
        expect(smtp.messages).toHaveLength(0);
      }),
    );
  });
});

test("the mail handler waits 30 seconds", () => {
  expect(MAIL_TIMEOUT_MS).toBe(30_000);
});
