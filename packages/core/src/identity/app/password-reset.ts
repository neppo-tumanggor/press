import { and, eq, isNull } from "drizzle-orm";
import { Effect } from "effect";
import { type Database, type DatabaseError, defineTables, newId } from "../../db/index.ts";
import { enqueueMail } from "../../operations/index.ts";
import {
  loginAttempts as pgAttempts,
  passwordResets as pgResets,
  sessions as pgSessions,
  users as pgUsers,
} from "../data/tables.pg.ts";
import {
  loginAttempts as sqliteAttempts,
  passwordResets as sqliteResets,
  sessions as sqliteSessions,
  users as sqliteUsers,
} from "../data/tables.sqlite.ts";
import { InvalidToken, InvalidUserInput } from "../domain/errors.ts";
import { RESET_TTL_MS, resetConfirmInput, resetRequestInput } from "../domain/user.ts";
import { generateToken, hashToken, hashUserPassword } from "./crypto.ts";

const tables = defineTables({
  sqlite: {
    users: sqliteUsers,
    sessions: sqliteSessions,
    passwordResets: sqliteResets,
    loginAttempts: sqliteAttempts,
  },
  pg: {
    users: pgUsers,
    sessions: pgSessions,
    passwordResets: pgResets,
    loginAttempts: pgAttempts,
  },
});

/**
 * Queues a password reset email for an active user in the same transaction as storing the hashed token.
 * Succeeds silently for unknown or disabled emails so account existence is never disclosed.
 */
export function requestPasswordReset(
  db: Database,
  input: unknown,
  now: Date = new Date(),
): Effect.Effect<void, InvalidUserInput | DatabaseError> {
  return Effect.gen(function* () {
    const parsed = resetRequestInput.safeParse(input);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((issue) => issue.path.join(".") || "form");
      return yield* Effect.fail(new InvalidUserInput({ fields }));
    }
    const { email, baseUrl } = parsed.data;
    const userTable = tables(db.dialect).users;
    const rows = yield* db.read((q) =>
      q.select().from(userTable).where(eq(userTable.email, email)).limit(1),
    );
    const user = rows[0];
    if (user?.status !== "active") {
      return;
    }

    const token = generateToken();
    const tokenHash = hashToken(token);
    const expiresAt = new Date(now.getTime() + RESET_TTL_MS);
    const resetUrl = `${baseUrl.replace(/\/+$/, "")}/_press/reset-password?token=${encodeURIComponent(token)}`;
    const resetTable = tables(db.dialect).passwordResets;

    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        yield* tx.query((q) =>
          q.insert(resetTable).values({
            id: newId(),
            userId: user.id,
            tokenHash,
            expiresAt,
            usedAt: null,
            createdAt: now,
          }),
        );
        yield* enqueueMail(tx, {
          to: user.email,
          subject: "Reset your Press password",
          text: `Open this link within one hour to set a new password:\n\n${resetUrl}\n\nIf you did not ask for this, you can ignore this email.`,
        }).pipe(
          Effect.mapError((error) =>
            error._tag === "InvalidMail" || error._tag === "InvalidJob"
              ? new InvalidUserInput({ fields: ["email"] })
              : error,
          ),
        );
      }),
    );
  });
}

/** Sets a new password using a one-time reset token and revokes all existing sessions for that user. */
export function confirmPasswordReset(
  db: Database,
  input: unknown,
  now: Date = new Date(),
): Effect.Effect<void, InvalidToken | InvalidUserInput | DatabaseError> {
  return Effect.gen(function* () {
    const parsed = resetConfirmInput.safeParse(input);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((issue) => issue.path.join(".") || "form");
      return yield* Effect.fail(new InvalidUserInput({ fields }));
    }
    const { token, password } = parsed.data;
    const tokenHash = hashToken(token);
    const resetTable = tables(db.dialect).passwordResets;

    const preRows = yield* db.read((q) =>
      q.select().from(resetTable).where(eq(resetTable.tokenHash, tokenHash)).limit(1),
    );
    const pre = preRows[0];
    if (!pre || pre.usedAt !== null || pre.expiresAt.getTime() <= now.getTime()) {
      return yield* Effect.fail(new InvalidToken());
    }

    const passwordHash = yield* Effect.promise(() => hashUserPassword(password));
    const userTable = tables(db.dialect).users;
    const sessionTable = tables(db.dialect).sessions;
    const attemptsTable = tables(db.dialect).loginAttempts;

    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        const rows = yield* tx.query((q) =>
          q.select().from(resetTable).where(eq(resetTable.tokenHash, tokenHash)).limit(1),
        );
        const current = rows[0];
        if (!current || current.usedAt !== null || current.expiresAt.getTime() <= now.getTime()) {
          return yield* Effect.fail(new InvalidToken());
        }
        const userRows = yield* tx.query((q) =>
          q.select().from(userTable).where(eq(userTable.id, current.userId)).limit(1),
        );
        const user = userRows[0];
        if (user?.status !== "active") {
          return yield* Effect.fail(new InvalidToken());
        }

        const claimed = yield* tx.query((q) =>
          q
            .update(resetTable)
            .set({ usedAt: now })
            .where(and(eq(resetTable.id, current.id), isNull(resetTable.usedAt)))
            .returning({ id: resetTable.id }),
        );
        if (claimed.length === 0) {
          return yield* Effect.fail(new InvalidToken());
        }
        yield* tx.query((q) =>
          q
            .update(userTable)
            .set({ passwordHash, updatedAt: now })
            .where(eq(userTable.id, user.id)),
        );
        yield* tx.query((q) => q.delete(sessionTable).where(eq(sessionTable.userId, user.id)));
        yield* tx.query((q) =>
          q
            .delete(attemptsTable)
            .where(and(eq(attemptsTable.scope, "email"), eq(attemptsTable.key, user.email))),
        );
      }),
    );
  });
}
