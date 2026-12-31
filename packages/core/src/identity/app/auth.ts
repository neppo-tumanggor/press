import { and, eq, inArray } from "drizzle-orm";
import { Effect } from "effect";
import { type Database, type DatabaseError, newId, publish } from "../../db/index.ts";
import { type Actor, filterPermissions, PERMISSION_KEYS } from "../domain/access.ts";
import { InvalidCredentials, RateLimited } from "../domain/errors.ts";
import { TWO_FACTOR_CHALLENGE_TTL_MS } from "../domain/two-factor.ts";
import { loginInput, SESSION_TTL_MS, type UserView } from "../domain/user.ts";
import { USER_LOGGED_IN } from "../events.ts";
import { generateToken, hashToken, hashUserPassword, verifyUserPassword } from "./crypto.ts";
import { identityTables } from "./identity-tables.ts";
import { isLoginRateLimited, recordLoginFailure } from "./login-attempts.ts";
import { toUserView } from "./setup.ts";
import { getTwoFactorStatus } from "./two-factor.ts";

let dummyHashPromise: Promise<string> | undefined;
function getDummyHash(): Promise<string> {
  dummyHashPromise ??= hashUserPassword("press-dummy-timing-guard");
  return dummyHashPromise;
}

export type LoginResult =
  | { kind: "session"; user: UserView; sessionToken: string }
  | { kind: "challenge"; action: "verify" | "enroll"; challengeToken: string };

/** Authenticates an active user, enforces 5 failures / 15 min per email and IP, and starts a session or two-factor challenge. */
export function login(
  db: Database,
  input: unknown,
  now: Date = new Date(),
): Effect.Effect<LoginResult, InvalidCredentials | RateLimited | DatabaseError> {
  return Effect.gen(function* () {
    const parsed = loginInput.safeParse(input);
    if (!parsed.success) {
      return yield* Effect.fail(new InvalidCredentials());
    }
    const { email, password, ip } = parsed.data;
    if (yield* isLoginRateLimited(db, email, ip, now)) {
      return yield* Effect.fail(new RateLimited());
    }

    const identity = identityTables(db.dialect);
    const userTable = identity.users;
    const rows = yield* db.read((q) =>
      q.select().from(userTable).where(eq(userTable.email, email)).limit(1),
    );
    const userRow = rows[0];
    if (userRow?.status !== "active") {
      yield* Effect.promise(async () => {
        await verifyUserPassword(password, await getDummyHash());
      });
      yield* recordLoginFailure(db, email, ip, now);
      return yield* Effect.fail(new InvalidCredentials());
    }

    const valid = yield* Effect.promise(() => verifyUserPassword(password, userRow.passwordHash));
    if (!valid) {
      yield* recordLoginFailure(db, email, ip, now);
      return yield* Effect.fail(new InvalidCredentials());
    }

    const status = yield* getTwoFactorStatus(db, userRow.id);
    if (status.enabled || status.required) {
      const action = status.enabled ? "verify" : "enroll";
      const challengeToken = generateToken();
      const challengeTable = identity.twoFactorChallenges;
      yield* db.transaction((tx) =>
        tx.query((q) =>
          q.insert(challengeTable).values({
            id: newId(),
            userId: userRow.id,
            purpose: action,
            tokenHash: hashToken(challengeToken),
            attempts: 0,
            expiresAt: new Date(now.getTime() + TWO_FACTOR_CHALLENGE_TTL_MS),
            createdAt: now,
          }),
        ),
      );
      return { kind: "challenge" as const, action, challengeToken };
    }

    const sessionToken = generateToken();
    const tokenHash = hashToken(sessionToken);
    const sessionTable = identity.sessions;
    const attemptsTable = identity.loginAttempts;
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

    return { kind: "session" as const, user: toUserView(userRow), sessionToken };
  });
}

export interface SessionView {
  user: UserView;
  actor: Actor;
}

/** Resolves a session token to an active user and their current role permissions. */
export function resolveSession(
  db: Database,
  sessionToken: string,
  now: Date = new Date(),
): Effect.Effect<SessionView | undefined, DatabaseError> {
  return Effect.gen(function* () {
    if (!sessionToken) return undefined;
    const tokenHash = hashToken(sessionToken);
    const identity = identityTables(db.dialect);
    const sessionTable = identity.sessions;
    const userTable = identity.users;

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

    const roleRows = yield* db.read((q) =>
      q
        .select({ id: identity.roles.id })
        .from(identity.roles)
        .where(eq(identity.roles.key, userRow.role))
        .limit(1),
    );
    const role = roleRows[0];
    let permissions: string[] = [];
    if (role) {
      const permissionRows = yield* db.read((q) =>
        q
          .select({ permission: identity.rolePermissions.permission })
          .from(identity.rolePermissions)
          .where(
            and(
              eq(identity.rolePermissions.roleId, role.id),
              inArray(identity.rolePermissions.permission, [...PERMISSION_KEYS]),
            ),
          )
          .limit(PERMISSION_KEYS.length),
      );
      permissions = permissionRows.map((row) => row.permission);
    }

    return {
      user: toUserView(userRow),
      actor: {
        userId: userRow.id,
        role: userRow.role,
        permissions: filterPermissions(permissions),
      },
    };
  });
}

/** Revokes a single session by its raw cookie token. */
export function logout(db: Database, sessionToken: string): Effect.Effect<void, DatabaseError> {
  if (!sessionToken) return Effect.void;
  const tokenHash = hashToken(sessionToken);
  const sessionTable = identityTables(db.dialect).sessions;
  return db.transaction((tx) =>
    tx.query((q) => q.delete(sessionTable).where(eq(sessionTable.tokenHash, tokenHash))),
  );
}
