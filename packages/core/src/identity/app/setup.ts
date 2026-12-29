import { eq } from "drizzle-orm";
import { Effect } from "effect";
import {
  type Database,
  type DatabaseError,
  defineTables,
  newId,
  openDatabase,
  publish,
  readConfig,
} from "../../db/index.ts";
import {
  sessions as pgSessions,
  setupCodes as pgSetupCodes,
  users as pgUsers,
} from "../data/tables.pg.ts";
import {
  sessions as sqliteSessions,
  setupCodes as sqliteSetupCodes,
  users as sqliteUsers,
} from "../data/tables.sqlite.ts";
import { AlreadyInitialized, InvalidSetupCode, InvalidUserInput } from "../domain/errors.ts";
import {
  isBuiltInRole,
  isUserLocale,
  normalizeSetupCode,
  SESSION_TTL_MS,
  setupFirstAdminInput,
  type UserView,
} from "../domain/user.ts";
import { USER_LOGGED_IN } from "../events.ts";
import {
  constantTimeHashEqual,
  generateSetupCode,
  generateToken,
  hashToken,
  hashUserPassword,
} from "./crypto.ts";

const tables = defineTables({
  sqlite: { users: sqliteUsers, sessions: sqliteSessions, setupCodes: sqliteSetupCodes },
  pg: { users: pgUsers, sessions: pgSessions, setupCodes: pgSetupCodes },
});

const INITIAL_SETUP_ID = "initial";

export function toUserView(row: {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  locale: string;
  createdAt: Date;
}): UserView {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: isBuiltInRole(row.role) ? row.role : "author",
    status: row.status === "disabled" ? "disabled" : "active",
    locale: isUserLocale(row.locale) ? row.locale : "en",
    createdAt: row.createdAt,
  };
}

/** True when at least one user account exists. */
export function hasAnyUser(db: Database): Effect.Effect<boolean, DatabaseError> {
  const userTable = tables(db.dialect).users;
  return db
    .read((q) => q.select({ id: userTable.id }).from(userTable).limit(1))
    .pipe(Effect.map((rows) => rows.length > 0));
}

/**
 * Generates and stores a one-time hashed setup code when no user exists yet.
 * Returns the plain code once so the server terminal can display it.
 */
export function ensureSetupCode(
  db: Database,
  now: Date = new Date(),
): Effect.Effect<{ needed: boolean; code?: string }, DatabaseError> {
  const userTable = tables(db.dialect).users;
  const setupTable = tables(db.dialect).setupCodes;
  return db.transaction((tx) =>
    Effect.gen(function* () {
      const existing = yield* tx.query((q) =>
        q.select({ id: userTable.id }).from(userTable).limit(1),
      );
      if (existing.length > 0) return { needed: false };
      const code = generateSetupCode();
      const codeHash = hashToken(normalizeSetupCode(code));
      yield* tx.query((q) =>
        q
          .insert(setupTable)
          .values({ id: INITIAL_SETUP_ID, codeHash, usedAt: null, createdAt: now })
          .onConflictDoUpdate({
            target: setupTable.id,
            set: { codeHash, usedAt: null, createdAt: now },
          }),
      );
      return { needed: true, code };
    }),
  );
}

/** Creates the first admin account using the server-printed setup code. */
export function setupFirstAdmin(
  db: Database,
  input: unknown,
  now: Date = new Date(),
): Effect.Effect<
  { user: UserView; sessionToken: string },
  InvalidSetupCode | InvalidUserInput | AlreadyInitialized | DatabaseError
> {
  return Effect.gen(function* () {
    const parsed = setupFirstAdminInput.safeParse(input);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((issue) => issue.path.join(".") || "form");
      return yield* Effect.fail(new InvalidUserInput({ fields }));
    }
    const data = parsed.data;
    const submittedHash = hashToken(normalizeSetupCode(data.code));

    // Fast pre-check before spending CPU hashing the password.
    if (yield* hasAnyUser(db)) {
      return yield* Effect.fail(new AlreadyInitialized());
    }
    const setupTable = tables(db.dialect).setupCodes;
    const preRows = yield* db.read((q) =>
      q.select().from(setupTable).where(eq(setupTable.id, INITIAL_SETUP_ID)).limit(1),
    );
    const preRow = preRows[0];
    if (
      !preRow ||
      preRow.usedAt !== null ||
      !constantTimeHashEqual(preRow.codeHash, submittedHash)
    ) {
      return yield* Effect.fail(new InvalidSetupCode());
    }

    const passwordHash = yield* Effect.promise(() => hashUserPassword(data.password));
    const userId = newId();
    const sessionId = newId();
    const sessionToken = generateToken();
    const sessionTokenHash = hashToken(sessionToken);
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

    const userTable = tables(db.dialect).users;
    const sessionTable = tables(db.dialect).sessions;

    const user = yield* db.transaction((tx) =>
      Effect.gen(function* () {
        const existingUsers = yield* tx.query((q) =>
          q.select({ id: userTable.id }).from(userTable).limit(1),
        );
        if (existingUsers.length > 0) {
          return yield* Effect.fail(new AlreadyInitialized());
        }
        const rows = yield* tx.query((q) =>
          q.select().from(setupTable).where(eq(setupTable.id, INITIAL_SETUP_ID)).limit(1),
        );
        const current = rows[0];
        if (
          !current ||
          current.usedAt !== null ||
          !constantTimeHashEqual(current.codeHash, submittedHash)
        ) {
          return yield* Effect.fail(new InvalidSetupCode());
        }

        yield* tx.query((q) =>
          q.insert(userTable).values({
            id: userId,
            email: data.email,
            name: data.name,
            passwordHash,
            role: "admin",
            status: "active",
            locale: "en",
            createdAt: now,
            updatedAt: now,
          }),
        );
        yield* tx.query((q) =>
          q.update(setupTable).set({ usedAt: now }).where(eq(setupTable.id, INITIAL_SETUP_ID)),
        );
        yield* tx.query((q) =>
          q.insert(sessionTable).values({
            id: sessionId,
            userId,
            tokenHash: sessionTokenHash,
            expiresAt,
            createdAt: now,
          }),
        );
        yield* publish(tx, {
          type: USER_LOGGED_IN,
          version: 1,
          payload: { userId },
          actorId: userId,
        });

        return toUserView({
          id: userId,
          email: data.email,
          name: data.name,
          role: "admin",
          status: "active",
          locale: "en",
          createdAt: now,
        });
      }),
    );

    return { user, sessionToken };
  });
}

/** CLI helper: opens the site database and creates a setup code if no user exists yet. */
export async function prepareSetupCode(
  env: Record<string, string | undefined> = process.env,
): Promise<{ needed: boolean; code?: string } | { error: string }> {
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    return yield* ensureSetupCode(db);
  }).pipe(Effect.scoped);
  const exit = await Effect.runPromiseExit(program);
  if (exit._tag === "Success") return exit.value;
  const reason = exit.cause.reasons[0];
  const error = reason && reason._tag === "Fail" ? reason.error : undefined;
  if (error && typeof error === "object" && "message" in error) {
    return { error: String(error.message) };
  }
  return { error: "Could not prepare the setup code" };
}
