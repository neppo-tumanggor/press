import { and, eq, gte } from "drizzle-orm";
import { Effect } from "effect";
import { type Database, type DatabaseError, defineTables, newId, publish } from "../../db/index.ts";
import {
  loginAttempts as pgAttempts,
  sessions as pgSessions,
  users as pgUsers,
} from "../data/tables.pg.ts";
import {
  loginAttempts as sqliteAttempts,
  sessions as sqliteSessions,
  users as sqliteUsers,
} from "../data/tables.sqlite.ts";
import { InvalidCredentials, RateLimited } from "../domain/errors.ts";
import {
  LOGIN_WINDOW_MS,
  loginInput,
  MAX_LOGIN_FAILURES,
  SESSION_TTL_MS,
  type UserView,
} from "../domain/user.ts";
import { USER_LOGGED_IN } from "../events.ts";
import { generateToken, hashToken, hashUserPassword, verifyUserPassword } from "./crypto.ts";
import { toUserView } from "./setup.ts";

let dummyHashPromise: Promise<string> | undefined;
function getDummyHash(): Promise<string> {
  dummyHashPromise ??= hashUserPassword("press-dummy-timing-guard");
  return dummyHashPromise;
}

const tables = defineTables({
  sqlite: { users: sqliteUsers, sessions: sqliteSessions, loginAttempts: sqliteAttempts },
  pg: { users: pgUsers, sessions: pgSessions, loginAttempts: pgAttempts },
});

function countRecentFailures(
  db: Database,
  scope: "email" | "ip",
  key: string,
  since: Date,
): Effect.Effect<number, DatabaseError> {
  const attemptsTable = tables(db.dialect).loginAttempts;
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

function recordFailure(
  db: Database,
  email: string,
  ip: string,
  now: Date,
): Effect.Effect<void, DatabaseError> {
  const attemptsTable = tables(db.dialect).loginAttempts;
  return db.transaction((tx) =>
    tx.query((q) =>
      q.insert(attemptsTable).values([
        { id: newId(), scope: "email", key: email, attemptedAt: now },
        { id: newId(), scope: "ip", key: ip, attemptedAt: now },
      ]),
    ),
  );
}

/** Authenticates an active user, enforces 5 failures / 15 min per email and IP, and creates a session. */
export function login(
  db: Database,
  input: unknown,
  now: Date = new Date(),
): Effect.Effect<
  { user: UserView; sessionToken: string },
  InvalidCredentials | RateLimited | DatabaseError
> {
  return Effect.gen(function* () {
    const parsed = loginInput.safeParse(input);
    if (!parsed.success) {
      return yield* Effect.fail(new InvalidCredentials());
    }
    const { email, password, ip } = parsed.data;
    const since = new Date(now.getTime() - LOGIN_WINDOW_MS);

    const emailFailures = yield* countRecentFailures(db, "email", email, since);
    if (emailFailures >= MAX_LOGIN_FAILURES) {
      return yield* Effect.fail(new RateLimited());
    }
    const ipFailures = yield* countRecentFailures(db, "ip", ip, since);
    if (ipFailures >= MAX_LOGIN_FAILURES) {
      return yield* Effect.fail(new RateLimited());
    }

    const userTable = tables(db.dialect).users;
    const rows = yield* db.read((q) =>
      q.select().from(userTable).where(eq(userTable.email, email)).limit(1),
    );
    const userRow = rows[0];
    if (userRow?.status !== "active") {
      yield* Effect.promise(async () => {
        await verifyUserPassword(password, await getDummyHash());
      });
      yield* recordFailure(db, email, ip, now);
      return yield* Effect.fail(new InvalidCredentials());
    }

    const valid = yield* Effect.promise(() => verifyUserPassword(password, userRow.passwordHash));
    if (!valid) {
      yield* recordFailure(db, email, ip, now);
      return yield* Effect.fail(new InvalidCredentials());
    }

    const sessionToken = generateToken();
    const tokenHash = hashToken(sessionToken);
    const sessionTable = tables(db.dialect).sessions;
    const attemptsTable = tables(db.dialect).loginAttempts;
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        yield* tx.query((q) =>
          q
            .delete(attemptsTable)
            .where(and(eq(attemptsTable.scope, "email"), eq(attemptsTable.key, email))),
        );
        yield* tx.query((q) =>
          q.insert(sessionTable).values({
            id: newId(),
            userId: userRow.id,
            tokenHash,
            expiresAt,
            createdAt: now,
          }),
        );
        yield* publish(tx, {
          type: USER_LOGGED_IN,
          version: 1,
          payload: { userId: userRow.id },
          actorId: userRow.id,
        });
      }),
    );

    return { user: toUserView(userRow), sessionToken };
  });
}

/** Resolves a session token to an active user, extending the session if past half its lifetime. */
export function resolveSession(
  db: Database,
  sessionToken: string,
  now: Date = new Date(),
): Effect.Effect<UserView | undefined, DatabaseError> {
  return Effect.gen(function* () {
    if (!sessionToken) return undefined;
    const tokenHash = hashToken(sessionToken);
    const sessionTable = tables(db.dialect).sessions;
    const userTable = tables(db.dialect).users;

    const sessionRows = yield* db.read((q) =>
      q.select().from(sessionTable).where(eq(sessionTable.tokenHash, tokenHash)).limit(1),
    );
    const session = sessionRows[0];
    if (!session || session.expiresAt.getTime() <= now.getTime()) {
      return undefined;
    }

    const userRows = yield* db.read((q) =>
      q.select().from(userTable).where(eq(userTable.id, session.userId)).limit(1),
    );
    const userRow = userRows[0];
    if (userRow?.status !== "active") {
      return undefined;
    }

    if (session.expiresAt.getTime() - now.getTime() < SESSION_TTL_MS / 2) {
      const nextExpiry = new Date(now.getTime() + SESSION_TTL_MS);
      yield* db.transaction((tx) =>
        tx.query((q) =>
          q
            .update(sessionTable)
            .set({ expiresAt: nextExpiry })
            .where(eq(sessionTable.id, session.id)),
        ),
      );
    }

    return toUserView(userRow);
  });
}

/** Revokes a single session by its raw cookie token. */
export function logout(db: Database, sessionToken: string): Effect.Effect<void, DatabaseError> {
  if (!sessionToken) return Effect.void;
  const tokenHash = hashToken(sessionToken);
  const sessionTable = tables(db.dialect).sessions;
  return db.transaction((tx) =>
    tx.query((q) => q.delete(sessionTable).where(eq(sessionTable.tokenHash, tokenHash))),
  );
}
