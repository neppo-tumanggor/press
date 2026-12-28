import { eq } from "drizzle-orm";
import { Duration, Effect } from "effect";
import { z } from "zod";
import {
  type Database,
  type DatabaseError,
  defineTables,
  type Transaction,
} from "../../db/index.ts";
import { emailSends as pgSends } from "../data/tables.pg.ts";
import { emailSends as sqliteSends } from "../data/tables.sqlite.ts";
import {
  type InvalidJob,
  InvalidMail,
  PermanentJobFailure,
  RetryableJobFailure,
} from "../domain/errors.ts";
import { MAIL_JOB, MAIL_TIMEOUT_MS, type MailMessage, mailMessageInput } from "../domain/mail.ts";
import { enqueue } from "./enqueue.ts";
import { log } from "./log.ts";
import { readMailPassword, readMailSettings } from "./mail-settings.ts";
import { registerJob } from "./registry.ts";
import { SmtpError, sendSmtp } from "./smtp.ts";

const tables = defineTables({
  sqlite: { emailSends: sqliteSends },
  pg: { emailSends: pgSends },
});

const SYSTEM = { role: "admin" as const };

const payload = z.object({
  to: z.string(),
  subject: z.string(),
  text: z.string(),
});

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

function alreadySent(db: Database, jobId: string): Effect.Effect<boolean, DatabaseError> {
  const table = tables(db.dialect).emailSends;
  return db
    .read((q) =>
      q.select({ jobId: table.jobId }).from(table).where(eq(table.jobId, jobId)).limit(1),
    )
    .pipe(Effect.map((rows) => rows.length > 0));
}

function recordSend(db: Database, jobId: string): Effect.Effect<void, DatabaseError> {
  const table = tables(db.dialect).emailSends;
  return db.transaction((tx) =>
    tx.query((q) => q.insert(table).values({ jobId, sentAt: new Date() }).onConflictDoNothing()),
  );
}

function failSend(
  jobId: string,
  error: PermanentJobFailure | RetryableJobFailure,
): PermanentJobFailure | RetryableJobFailure {
  log("error", { jobId, type: MAIL_JOB, code: error.code });
  return error;
}

/** Registers the background sender. Call this before the worker loop starts. */
export function registerMailHandler(db: Database, key: Buffer): void {
  registerJob(MAIL_JOB, {
    timeout: Duration.millis(MAIL_TIMEOUT_MS),
    run: (item, signal) =>
      Effect.gen(function* () {
        if (yield* alreadySent(db, item.id)) return;
        const parsed = payload.safeParse(item.payload);
        if (!parsed.success) {
          return yield* Effect.fail(
            failSend(item.id, new PermanentJobFailure({ code: "invalid" })),
          );
        }
        const settings = yield* readMailSettings(db, SYSTEM).pipe(
          Effect.mapError(() => failSend(item.id, new PermanentJobFailure({ code: "settings" }))),
        );
        if (!settings) {
          return yield* Effect.fail(
            failSend(item.id, new PermanentJobFailure({ code: "not_configured" })),
          );
        }
        const password =
          (yield* readMailPassword(db, key).pipe(
            Effect.mapError(() => failSend(item.id, new RetryableJobFailure({ code: "secret" }))),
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
            return failSend(
              item.id,
              smtp.permanent
                ? new PermanentJobFailure({ code: smtp.code })
                : new RetryableJobFailure({ code: smtp.code }),
            );
          },
        });
        yield* recordSend(db, item.id);
      }).pipe(
        Effect.mapError((error) =>
          error._tag === "PermanentJobFailure" || error._tag === "RetryableJobFailure"
            ? error
            : failSend(item.id, new RetryableJobFailure({ code: "store" })),
        ),
      ),
  });
}
