import { and, eq, gte } from "drizzle-orm";
import { Effect } from "effect";
import { type Database, type DatabaseError, newId } from "../../db/index.ts";
import { LOGIN_WINDOW_MS, MAX_LOGIN_FAILURES } from "../domain/user.ts";
import { identityTables } from "./identity-tables.ts";

export function countRecentFailures(
  db: Database,
  scope: "email" | "ip",
  key: string,
  since: Date,
): Effect.Effect<number, DatabaseError> {
  const attemptsTable = identityTables(db.dialect).loginAttempts;
  return db
    .read((q) =>
      q
        .select({ id: attemptsTable.id })
        .from(attemptsTable)
        .where(
          and(
            eq(attemptsTable.scope, scope),
            eq(attemptsTable.key, key),
            gte(attemptsTable.attemptedAt, since),
          ),
        )
        .limit(MAX_LOGIN_FAILURES),
    )
    .pipe(Effect.map((rows) => rows.length));
}

export function isLoginRateLimited(
  db: Database,
  email: string,
  ip: string,
  now: Date,
): Effect.Effect<boolean, DatabaseError> {
  const since = new Date(now.getTime() - LOGIN_WINDOW_MS);
  return Effect.gen(function* () {
    const emailFailures = yield* countRecentFailures(db, "email", email, since);
    if (emailFailures >= MAX_LOGIN_FAILURES) return true;
    const ipFailures = yield* countRecentFailures(db, "ip", ip, since);
    return ipFailures >= MAX_LOGIN_FAILURES;
  });
}

export function recordLoginFailure(
  db: Database,
  email: string,
  ip: string,
  now: Date,
): Effect.Effect<void, DatabaseError> {
  const attemptsTable = identityTables(db.dialect).loginAttempts;
  return db.transaction((tx) =>
    tx.query((q) =>
      q.insert(attemptsTable).values([
        { id: newId(), scope: "email", key: email, attemptedAt: now },
        { id: newId(), scope: "ip", key: ip, attemptedAt: now },
      ]),
    ),
  );
}
