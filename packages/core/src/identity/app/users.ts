import { and, asc, eq, gt, isNull } from "drizzle-orm";
import { Effect } from "effect";
import { z } from "zod";
import { type Database, type DatabaseError, defineTables, newId, publish } from "../../db/index.ts";
import {
  type Actor,
  enqueueMail,
  Forbidden,
  MailNotConfigured,
  readMailSettings,
} from "../../operations/index.ts";
import {
  invitations as pgInvitations,
  passwordResets as pgResets,
  sessions as pgSessions,
  users as pgUsers,
} from "../data/tables.pg.ts";
import {
  invitations as sqliteInvitations,
  passwordResets as sqliteResets,
  sessions as sqliteSessions,
  users as sqliteUsers,
} from "../data/tables.sqlite.ts";
import {
  EmailTaken,
  InvalidToken,
  InvalidUserInput,
  LastAdmin,
  UserNotFound,
} from "../domain/errors.ts";
import {
  acceptInviteInput,
  INVITE_TTL_MS,
  inviteUserInput,
  SESSION_TTL_MS,
  type UserView,
  userStatusInput,
} from "../domain/user.ts";
import { USER_LOGGED_IN } from "../events.ts";
import { generateToken, hashToken, hashUserPassword } from "./crypto.ts";
import { toUserView } from "./setup.ts";

const tables = defineTables({
  sqlite: {
    users: sqliteUsers,
    sessions: sqliteSessions,
    invitations: sqliteInvitations,
    passwordResets: sqliteResets,
  },
  pg: {
    users: pgUsers,
    sessions: pgSessions,
    invitations: pgInvitations,
    passwordResets: pgResets,
  },
});

const DEFAULT_LIST_LIMIT = 50;
const MAX_LIST_LIMIT = 100;

function refuse(actor: Actor): Effect.Effect<void, Forbidden> {
  return actor.role === "admin" ? Effect.void : Effect.fail(new Forbidden());
}

/** Invites a new user by email and queues the invitation message in the same transaction. */
export function inviteUser(
  db: Database,
  actor: Actor,
  invitedByUserId: string,
  input: unknown,
  now: Date = new Date(),
): Effect.Effect<
  { id: string },
  Forbidden | InvalidUserInput | MailNotConfigured | EmailTaken | DatabaseError
> {
  return Effect.gen(function* () {
    yield* refuse(actor);
    const parsed = inviteUserInput.safeParse(input);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((issue) => issue.path.join(".") || "form");
      return yield* Effect.fail(new InvalidUserInput({ fields }));
    }
    const mailSettings = yield* readMailSettings(db, actor);
    if (!mailSettings) {
      return yield* Effect.fail(new MailNotConfigured());
    }

    const { email, role, baseUrl } = parsed.data;
    const token = generateToken();
    const tokenHash = hashToken(token);
    const inviteId = newId();
    const expiresAt = new Date(now.getTime() + INVITE_TTL_MS);
    const inviteUrl = `${baseUrl.replace(/\/+$/, "")}/_press/invite?token=${encodeURIComponent(token)}`;

    const userTable = tables(db.dialect).users;
    const invitationTable = tables(db.dialect).invitations;

    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        const existing = yield* tx.query((q) =>
          q.select({ id: userTable.id }).from(userTable).where(eq(userTable.email, email)).limit(1),
        );
        if (existing.length > 0) {
          return yield* Effect.fail(new EmailTaken());
        }
        yield* tx.query((q) =>
          q.insert(invitationTable).values({
            id: inviteId,
            email,
            role,
            tokenHash,
            invitedBy: invitedByUserId,
            expiresAt,
            acceptedAt: null,
            createdAt: now,
          }),
        );
        yield* enqueueMail(tx, {
          to: email,
          subject: "You are invited to Press",
          text: `Open this link within 7 days to create your Press account:\n\n${inviteUrl}\n`,
        }).pipe(
          Effect.mapError((error) =>
            error._tag === "InvalidMail" || error._tag === "InvalidJob"
              ? new InvalidUserInput({ fields: ["email"] })
              : error,
          ),
        );
      }),
    );

    return { id: inviteId };
  });
}

/** Accepts a one-time invitation token, creates the active user account, and starts a session. */
export function acceptInvitation(
  db: Database,
  input: unknown,
  now: Date = new Date(),
): Effect.Effect<
  { user: UserView; sessionToken: string },
  InvalidToken | InvalidUserInput | EmailTaken | DatabaseError
> {
  return Effect.gen(function* () {
    const parsed = acceptInviteInput.safeParse(input);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((issue) => issue.path.join(".") || "form");
      return yield* Effect.fail(new InvalidUserInput({ fields }));
    }
    const { token, name, password } = parsed.data;
    const tokenHash = hashToken(token);
    const invitationTable = tables(db.dialect).invitations;

    const preRows = yield* db.read((q) =>
      q.select().from(invitationTable).where(eq(invitationTable.tokenHash, tokenHash)).limit(1),
    );
    const pre = preRows[0];
    if (!pre || pre.acceptedAt !== null || pre.expiresAt.getTime() <= now.getTime()) {
      return yield* Effect.fail(new InvalidToken());
    }

    const passwordHash = yield* Effect.promise(() => hashUserPassword(password));
    const userId = newId();
    const sessionToken = generateToken();
    const sessionTokenHash = hashToken(sessionToken);
    const sessionExpiresAt = new Date(now.getTime() + SESSION_TTL_MS);

    const userTable = tables(db.dialect).users;
    const sessionTable = tables(db.dialect).sessions;

    const user = yield* db.transaction((tx) =>
      Effect.gen(function* () {
        const rows = yield* tx.query((q) =>
          q.select().from(invitationTable).where(eq(invitationTable.tokenHash, tokenHash)).limit(1),
        );
        const current = rows[0];
        if (
          !current ||
          current.acceptedAt !== null ||
          current.expiresAt.getTime() <= now.getTime()
        ) {
          return yield* Effect.fail(new InvalidToken());
        }
        const existing = yield* tx.query((q) =>
          q
            .select({ id: userTable.id })
            .from(userTable)
            .where(eq(userTable.email, current.email))
            .limit(1),
        );
        if (existing.length > 0) {
          return yield* Effect.fail(new EmailTaken());
        }
        const claimed = yield* tx.query((q) =>
          q
            .update(invitationTable)
            .set({ acceptedAt: now })
            .where(and(eq(invitationTable.id, current.id), isNull(invitationTable.acceptedAt)))
            .returning({ id: invitationTable.id }),
        );
        if (claimed.length === 0) {
          return yield* Effect.fail(new InvalidToken());
        }

        yield* tx.query((q) =>
          q.insert(userTable).values({
            id: userId,
            email: current.email,
            name,
            passwordHash,
            role: current.role,
            status: "active",
            locale: "en",
            createdAt: now,
            updatedAt: now,
          }),
        );
        yield* tx.query((q) =>
          q.insert(sessionTable).values({
            id: newId(),
            userId,
            tokenHash: sessionTokenHash,
            expiresAt: sessionExpiresAt,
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
          email: current.email,
          name,
          role: current.role,
          status: "active",
          locale: "en",
          createdAt: now,
        });
      }),
    );

    return { user, sessionToken };
  });
}

const uuidSchema = z.uuid();

/** Lists users with cursor pagination. Admin only. */
export function listUsers(
  db: Database,
  actor: Actor,
  options: { cursor?: string; limit?: number } = {},
): Effect.Effect<
  { items: UserView[]; nextCursor?: string },
  Forbidden | InvalidUserInput | DatabaseError
> {
  return Effect.gen(function* () {
    yield* refuse(actor);
    if (options.cursor !== undefined && !uuidSchema.safeParse(options.cursor).success) {
      return yield* Effect.fail(new InvalidUserInput({ fields: ["cursor"] }));
    }
    const rawLimit =
      options.limit !== undefined && Number.isFinite(options.limit)
        ? options.limit
        : DEFAULT_LIST_LIMIT;
    const limit = Math.max(1, Math.min(MAX_LIST_LIMIT, Math.trunc(rawLimit)));
    const userTable = tables(db.dialect).users;

    const rows = yield* db.read((q) => {
      const base = q.select().from(userTable);
      const filtered = options.cursor ? base.where(gt(userTable.id, options.cursor)) : base;
      return filtered.orderBy(asc(userTable.id)).limit(limit + 1);
    });

    const hasMore = rows.length > limit;
    const slice = hasMore ? rows.slice(0, limit) : rows;
    const items = slice.map((row) => toUserView(row));
    const nextCursor = hasMore ? slice[slice.length - 1]?.id : undefined;
    return nextCursor ? { items, nextCursor } : { items };
  });
}

/** Enables or disables a user account. Disabling revokes all active sessions and protects the last active admin. */
export function setUserStatus(
  db: Database,
  actor: Actor,
  userId: string,
  status: unknown,
  now: Date = new Date(),
): Effect.Effect<
  UserView,
  Forbidden | InvalidUserInput | UserNotFound | LastAdmin | DatabaseError
> {
  return Effect.gen(function* () {
    yield* refuse(actor);
    const parsed = userStatusInput.safeParse(status);
    if (!parsed.success) {
      return yield* Effect.fail(new InvalidUserInput({ fields: ["status"] }));
    }
    if (!uuidSchema.safeParse(userId).success) {
      return yield* Effect.fail(new UserNotFound());
    }
    const nextStatus = parsed.data;
    const userTable = tables(db.dialect).users;
    const sessionTable = tables(db.dialect).sessions;

    return yield* db.transaction((tx) =>
      Effect.gen(function* () {
        const rows = yield* tx.query((q) =>
          q.select().from(userTable).where(eq(userTable.id, userId)).limit(1),
        );
        const target = rows[0];
        if (!target) {
          return yield* Effect.fail(new UserNotFound());
        }
        if (nextStatus === "disabled" && target.role === "admin" && target.status === "active") {
          const activeAdmins = yield* tx.query((q) =>
            q
              .select({ id: userTable.id })
              .from(userTable)
              .where(and(eq(userTable.role, "admin"), eq(userTable.status, "active")))
              .limit(2),
          );
          if (activeAdmins.length <= 1) {
            return yield* Effect.fail(new LastAdmin());
          }
        }

        yield* tx.query((q) =>
          q
            .update(userTable)
            .set({ status: nextStatus, updatedAt: now })
            .where(eq(userTable.id, userId)),
        );
        if (nextStatus === "disabled") {
          yield* tx.query((q) => q.delete(sessionTable).where(eq(sessionTable.userId, userId)));
        }

        return toUserView({ ...target, status: nextStatus });
      }),
    );
  });
}

/** Deletes a user and all of their sessions, reset tokens, and invitations. Refuses to delete the last active admin. */
export function deleteUser(
  db: Database,
  actor: Actor,
  userId: string,
): Effect.Effect<void, Forbidden | UserNotFound | LastAdmin | DatabaseError> {
  return Effect.gen(function* () {
    yield* refuse(actor);
    if (!uuidSchema.safeParse(userId).success) {
      return yield* Effect.fail(new UserNotFound());
    }
    const userTable = tables(db.dialect).users;
    const sessionTable = tables(db.dialect).sessions;
    const resetTable = tables(db.dialect).passwordResets;
    const invitationTable = tables(db.dialect).invitations;

    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        const rows = yield* tx.query((q) =>
          q.select().from(userTable).where(eq(userTable.id, userId)).limit(1),
        );
        const target = rows[0];
        if (!target) {
          return yield* Effect.fail(new UserNotFound());
        }
        if (target.role === "admin" && target.status === "active") {
          const activeAdmins = yield* tx.query((q) =>
            q
              .select({ id: userTable.id })
              .from(userTable)
              .where(and(eq(userTable.role, "admin"), eq(userTable.status, "active")))
              .limit(2),
          );
          if (activeAdmins.length <= 1) {
            return yield* Effect.fail(new LastAdmin());
          }
        }

        yield* tx.query((q) => q.delete(sessionTable).where(eq(sessionTable.userId, userId)));
        yield* tx.query((q) => q.delete(resetTable).where(eq(resetTable.userId, userId)));
        yield* tx.query((q) =>
          q.delete(invitationTable).where(eq(invitationTable.email, target.email)),
        );
        yield* tx.query((q) => q.delete(userTable).where(eq(userTable.id, userId)));
      }),
    );
  });
}
