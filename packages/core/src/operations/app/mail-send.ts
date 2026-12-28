import { eq } from "drizzle-orm";
import { Duration, Effect } from "effect";
import { z } from "zod";
import {
  type Database,
  type DatabaseError,
  defineTables,
  type Transaction,
} from "../../db/index.ts";
import {
  jobs as pgJobs,
  emailSends as pgSends,
  mailStatus as pgStatus,
} from "../data/tables.pg.ts";
import {
  jobs as sqliteJobs,
  emailSends as sqliteSends,
  mailStatus as sqliteStatus,
} from "../data/tables.sqlite.ts";
import { type Actor, isAdmin } from "../domain/actor.ts";
import {
  Forbidden,
  type InvalidJob,
  InvalidMail,
  MailNotConfigured,
  PermanentJobFailure,
  RetryableJobFailure,
} from "../domain/errors.ts";
import { MAX_ATTEMPTS } from "../domain/job.ts";
import {
  MAIL_JOB,
  MAIL_TIMEOUT_MS,
  type MailMessage,
  type MailStatus,
  mailAddress,
  mailMessageInput,
  TEST_BODY,
  TEST_SUBJECT,
} from "../domain/mail.ts";
import { enqueue } from "./enqueue.ts";
import { log } from "./log.ts";
import { readMailPassword, readMailSettings } from "./mail-settings.ts";
import { registerJob } from "./registry.ts";
import { SmtpError, sendSmtp } from "./smtp.ts";

const tables = defineTables({
  sqlite: { emailSends: sqliteSends, jobs: sqliteJobs, mailStatus: sqliteStatus },
  pg: { emailSends: pgSends, jobs: pgJobs, mailStatus: pgStatus },
});

const SYSTEM = { role: "admin" as const };

const payload = z.object({
  to: z.string(),
  subject: z.string(),
  text: z.string(),
});

function refuse(actor: Actor): Effect.Effect<void, Forbidden> {
  return isAdmin(actor) ? Effect.void : Effect.fail(new Forbidden());
}

/** Queues a message in the same transaction as the command that asked for it. */
export function enqueueMail(
  tx: Transaction,
  message: unknown,
): Effect.Effect<string, InvalidMail | InvalidJob | DatabaseError> {
  const parsed = mailMessageInput.safeParse(message);
  if (!parsed.success) {
    return Effect.fail(
      new InvalidMail({
        fields: parsed.error.issues.map((issue) => issue.path.join(".") || "form"),
      }),
    );
  }
  const body: MailMessage = parsed.data;
  return enqueue(tx, { type: MAIL_JOB, payload: body });
}

export function sendTestEmail(
  db: Database,
  actor: Actor,
  to: unknown,
): Effect.Effect<string, Forbidden | InvalidMail | MailNotConfigured | InvalidJob | DatabaseError> {
  return Effect.gen(function* () {
    yield* refuse(actor);
    const address = mailAddress.safeParse(to);
    if (!address.success) return yield* Effect.fail(new InvalidMail({ fields: ["to"] }));
    const settings = yield* readMailSettings(db, actor);
    if (!settings) return yield* Effect.fail(new MailNotConfigured());
    return yield* db.transaction((tx) =>
      enqueueMail(tx, { to: address.data, subject: TEST_SUBJECT, text: TEST_BODY }),
    );
  });
}

export function readMailStatus(
  db: Database,
  actor: Actor,
): Effect.Effect<MailStatus | undefined, Forbidden | DatabaseError> {
  return Effect.gen(function* () {
    yield* refuse(actor);
    const table = tables(db.dialect).mailStatus;
    const rows = yield* db.read((q) =>
      q.select().from(table).where(eq(table.id, "current")).limit(1),
    );
    const row = rows[0];
    if (!row) return undefined;
    return {
      outcome: row.outcome === "failed" ? "failed" : "sent",
      errorCode: row.errorCode,
      updatedAt: row.updatedAt,
    };
  });
}

function alreadySent(db: Database, jobId: string): Effect.Effect<boolean, DatabaseError> {
  const table = tables(db.dialect).emailSends;
  return db
    .read((q) =>
      q.select({ jobId: table.jobId }).from(table).where(eq(table.jobId, jobId)).limit(1),
    )
    .pipe(Effect.map((rows) => rows.length > 0));
}

function recordStatus(
  db: Database,
  outcome: "sent" | "failed",
  code?: string,
): Effect.Effect<void, DatabaseError> {
  const table = tables(db.dialect).mailStatus;
  const now = new Date();
  return db.transaction((tx) =>
    tx.query((q) =>
      q
        .insert(table)
        .values({
          id: "current",
          outcome,
          errorCode: code ?? null,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: table.id,
          set: { outcome, errorCode: code ?? null, updatedAt: now },
        }),
    ),
  );
}

function recordSend(db: Database, jobId: string): Effect.Effect<void, DatabaseError> {
  const sends = tables(db.dialect).emailSends;
  const status = tables(db.dialect).mailStatus;
  const now = new Date();
  return db.transaction((tx) =>
    tx.query(async (q) => {
      await q.insert(sends).values({ jobId, sentAt: now }).onConflictDoNothing();
      await q
        .insert(status)
        .values({ id: "current", outcome: "sent", errorCode: null, updatedAt: now })
        .onConflictDoUpdate({
          target: status.id,
          set: { outcome: "sent", errorCode: null, updatedAt: now },
        });
    }),
  );
}

export function recordMailFailure(
  db: Database,
  jobId: string,
  code: string,
): Effect.Effect<void, DatabaseError> {
  return alreadySent(db, jobId).pipe(
    Effect.andThen((sent) => recordStatus(db, sent ? "sent" : "failed", sent ? undefined : code)),
  );
}

function jobAttempts(db: Database, jobId: string): Effect.Effect<number, DatabaseError> {
  const table = tables(db.dialect).jobs;
  return db
    .read((q) =>
      q.select({ attempts: table.attempts }).from(table).where(eq(table.id, jobId)).limit(1),
    )
    .pipe(Effect.map((rows) => rows[0]?.attempts ?? 0));
}

function failSend(
  db: Database,
  jobId: string,
  error: PermanentJobFailure | RetryableJobFailure,
): Effect.Effect<never, PermanentJobFailure | RetryableJobFailure | DatabaseError> {
  return Effect.gen(function* () {
    log("error", { jobId, type: MAIL_JOB, code: error.code });
    const attempts = yield* jobAttempts(db, jobId);
    if (error._tag === "PermanentJobFailure" || attempts + 1 >= MAX_ATTEMPTS) {
      yield* recordStatus(db, "failed", error.code);
    }
    return yield* Effect.fail(error);
  });
}

/** Registers the background sender. Call this before the worker loop starts. */
export function registerMailHandler(db: Database, key: Buffer): void {
  registerJob(MAIL_JOB, {
    timeout: Duration.millis(MAIL_TIMEOUT_MS),
    run: (item, signal) =>
      Effect.gen(function* () {
        if (yield* alreadySent(db, item.id)) {
          const current = yield* db.read((q) => {
            const table = tables(db.dialect).mailStatus;
            return q.select({ id: table.id }).from(table).where(eq(table.id, "current")).limit(1);
          });
          if (current.length === 0) yield* recordStatus(db, "sent");
          return;
        }
        const parsed = payload.safeParse(item.payload);
        if (!parsed.success) {
          return yield* failSend(db, item.id, new PermanentJobFailure({ code: "invalid" }));
        }
        const settings = yield* readMailSettings(db, SYSTEM).pipe(
          Effect.mapError(() => new PermanentJobFailure({ code: "settings" })),
          Effect.catch((error) => failSend(db, item.id, error)),
        );
        if (!settings) {
          return yield* failSend(db, item.id, new PermanentJobFailure({ code: "not_configured" }));
        }
        const password =
          (yield* readMailPassword(db, key).pipe(
            Effect.mapError(() => new RetryableJobFailure({ code: "secret" })),
            Effect.catch((error) => failSend(db, item.id, error)),
          )) ?? "";
        yield* Effect.tryPromise({
          try: () =>
            sendSmtp(
              {
                host: settings.host,
                port: settings.port,
                encryption: settings.encryption,
                username: settings.username,
                password,
              },
              {
                from: settings.fromAddress,
                to: parsed.data.to,
                subject: parsed.data.subject,
                text: parsed.data.text,
              },
              signal,
            ),
          catch: (cause) => {
            const smtp =
              cause instanceof SmtpError
                ? cause
                : new SmtpError(signal.aborted ? "timeout" : "connect", false);
            return smtp.permanent
              ? new PermanentJobFailure({ code: smtp.code })
              : new RetryableJobFailure({ code: smtp.code });
          },
        }).pipe(Effect.catch((error) => failSend(db, item.id, error)));
        yield* recordSend(db, item.id).pipe(
          Effect.catch(() => failSend(db, item.id, new RetryableJobFailure({ code: "store" }))),
        );
      }).pipe(
        Effect.mapError((error) =>
          error._tag === "PermanentJobFailure" || error._tag === "RetryableJobFailure"
            ? error
            : new RetryableJobFailure({ code: "store" }),
        ),
      ),
  });
}
