import { and, asc, eq, gt, isNull } from "drizzle-orm";
import { Effect } from "effect";
import { z } from "zod";
import { type Database, type DatabaseError, newId, publish } from "../../db/index.ts";
import { enqueueMail, isMailConfigured, MailNotConfigured } from "../../operations/index.ts";
import { type Actor, authorize } from "../domain/access.ts";
import {
  EmailTaken,
  type Forbidden,
  InvalidToken,
  InvalidUserInput,
  type LastAdmin,
  RoleNotFound,
  UserNotFound,
} from "../domain/errors.ts";
import { roleKeyInput } from "../domain/role.ts";
import {
  acceptInviteInput,
  INVITE_TTL_MS,
  inviteUserInput,
  SESSION_TTL_MS,
  type UserView,
  userStatusInput,
} from "../domain/user.ts";
import { ROLE_CHANGED, USER_LOGGED_IN } from "../events.ts";
import { assertAdminRemains, lockAdminInvariant } from "./admin-invariant.ts";
import { generateToken, hashToken, hashUserPassword } from "./crypto.ts";
import { identityTables } from "./identity-tables.ts";
import { toUserView } from "./setup.ts";

const DEFAULT_LIST_LIMIT = 50;
const MAX_LIST_LIMIT = 100;
const uuidSchema = z.uuid();

function invalid(fields: string[]): Effect.Effect<never, InvalidUserInput> {
  return Effect.fail(new InvalidUserInput({ fields }));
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
  Forbidden | InvalidUserInput | MailNotConfigured | EmailTaken | RoleNotFound | DatabaseError
> {
  return Effect.gen(function* () {
    yield* authorize(actor, "users.manage");
    const parsed = inviteUserInput.safeParse(input);
    if (!parsed.success) {
      return yield* invalid(parsed.error.issues.map((issue) => issue.path.join(".") || "form"));
    }
    if (!(yield* isMailConfigured(db))) {
      return yield* Effect.fail(new MailNotConfigured());
    }

    const { email, role, baseUrl } = parsed.data;
    const token = generateToken();
    const tokenHash = hashToken(token);
    const inviteId = newId();
    const expiresAt = new Date(now.getTime() + INVITE_TTL_MS);
    const inviteUrl = `${baseUrl.replace(/\/+$/, "")}/_press/invite?token=${encodeURIComponent(token)}`;

    const tables = identityTables(db.dialect);
    const userTable = tables.users;
    const invitationTable = tables.invitations;
    const roleTable = tables.roles;

    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        const roleRows = yield* tx.query((q) =>
          q.select({ id: roleTable.id }).from(roleTable).where(eq(roleTable.key, role)).limit(1),
        );
        if (roleRows.length === 0) return yield* Effect.fail(new RoleNotFound());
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
  InvalidToken | InvalidUserInput | EmailTaken | RoleNotFound | DatabaseError
> {
  return Effect.gen(function* () {
    const parsed = acceptInviteInput.safeParse(input);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((issue) => issue.path.join(".") || "form");
      return yield* Effect.fail(new InvalidUserInput({ fields }));
    }
    const { token, name, password } = parsed.data;
    const tokenHash = hashToken(token);
    const tables = identityTables(db.dialect);
    const invitationTable = tables.invitations;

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

    const userTable = tables.users;
    const sessionTable = tables.sessions;
    const roleTable = tables.roles;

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
        const roleRows = yield* tx.query((q) =>
          q
            .select({ id: roleTable.id })
            .from(roleTable)
            .where(eq(roleTable.key, current.role))
            .limit(1),
        );
        if (roleRows.length === 0) return yield* Effect.fail(new RoleNotFound());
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

/** Lists users with cursor pagination. Requires users.manage. */
export function listUsers(
  db: Database,
  actor: Actor,
  options: { cursor?: string; limit?: number } = {},
): Effect.Effect<
  { items: UserView[]; nextCursor?: string },
  Forbidden | InvalidUserInput | DatabaseError
> {
  return Effect.gen(function* () {
    yield* authorize(actor, "users.manage");
    if (options.cursor !== undefined && !uuidSchema.safeParse(options.cursor).success) {
      return yield* invalid(["cursor"]);
    }
    const rawLimit =
      options.limit !== undefined && Number.isFinite(options.limit)
        ? options.limit
        : DEFAULT_LIST_LIMIT;
    const limit = Math.max(1, Math.min(MAX_LIST_LIMIT, Math.trunc(rawLimit)));
    const userTable = identityTables(db.dialect).users;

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

/** Enables or disables a user account. Disabling revokes sessions and protects the last admin. */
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
    yield* authorize(actor, "users.manage");
    const parsed = userStatusInput.safeParse(status);
    if (!parsed.success) return yield* invalid(["status"]);
    if (!uuidSchema.safeParse(userId).success) {
      return yield* Effect.fail(new UserNotFound());
    }
    const nextStatus = parsed.data;
    const tables = identityTables(db.dialect);
    const userTable = tables.users;
    const sessionTable = tables.sessions;

    return yield* db.transaction((tx) =>
      Effect.gen(function* () {
        yield* lockAdminInvariant(tx);
        const rows = yield* tx.query((q) =>
          q.select().from(userTable).where(eq(userTable.id, userId)).limit(1),
        );
        const target = rows[0];
        if (!target) return yield* Effect.fail(new UserNotFound());

        yield* tx.query((q) =>
          q
            .update(userTable)
            .set({ status: nextStatus, updatedAt: now })
            .where(eq(userTable.id, userId)),
        );
        if (nextStatus === "disabled") {
          yield* tx.query((q) => q.delete(sessionTable).where(eq(sessionTable.userId, userId)));
          yield* tx.query((q) =>
            q
              .delete(tables.twoFactorRecoveryCodes)
              .where(eq(tables.twoFactorRecoveryCodes.userId, userId)),
          );
          yield* tx.query((q) =>
            q.delete(tables.twoFactor).where(eq(tables.twoFactor.userId, userId)),
          );
          yield* tx.query((q) =>
            q
              .delete(tables.twoFactorChallenges)
              .where(eq(tables.twoFactorChallenges.userId, userId)),
          );
          yield* assertAdminRemains(tx);
        }

        return toUserView({ ...target, status: nextStatus });
      }),
    );
  });
}

/** Deletes a user and all of their sessions, reset tokens, and invitations. */
export function deleteUser(
  db: Database,
  actor: Actor,
  userId: string,
): Effect.Effect<void, Forbidden | UserNotFound | LastAdmin | DatabaseError> {
  return Effect.gen(function* () {
    yield* authorize(actor, "users.manage");
    if (!uuidSchema.safeParse(userId).success) {
      return yield* Effect.fail(new UserNotFound());
    }
    const tables = identityTables(db.dialect);
    const userTable = tables.users;
    const sessionTable = tables.sessions;
    const resetTable = tables.passwordResets;
    const invitationTable = tables.invitations;

    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        yield* lockAdminInvariant(tx);
        const rows = yield* tx.query((q) =>
          q.select().from(userTable).where(eq(userTable.id, userId)).limit(1),
        );
        const target = rows[0];
        if (!target) return yield* Effect.fail(new UserNotFound());

        yield* tx.query((q) => q.delete(sessionTable).where(eq(sessionTable.userId, userId)));
        yield* tx.query((q) => q.delete(resetTable).where(eq(resetTable.userId, userId)));
        yield* tx.query((q) =>
          q
            .delete(tables.twoFactorRecoveryCodes)
            .where(eq(tables.twoFactorRecoveryCodes.userId, userId)),
        );
        yield* tx.query((q) =>
          q.delete(tables.twoFactor).where(eq(tables.twoFactor.userId, userId)),
        );
        yield* tx.query((q) =>
          q.delete(tables.twoFactorChallenges).where(eq(tables.twoFactorChallenges.userId, userId)),
        );
        yield* tx.query((q) =>
          q.delete(invitationTable).where(eq(invitationTable.email, target.email)),
        );
        yield* tx.query((q) => q.delete(userTable).where(eq(userTable.id, userId)));
        yield* assertAdminRemains(tx);
      }),
    );
  });
}

/** Changes a user's role and publishes RoleChanged in the same transaction. */
export function setUserRole(
  db: Database,
  actor: Actor,
  userId: string,
  roleKey: unknown,
  now: Date = new Date(),
): Effect.Effect<
  UserView,
  Forbidden | InvalidUserInput | UserNotFound | RoleNotFound | LastAdmin | DatabaseError
> {
  return Effect.gen(function* () {
    yield* authorize(actor, "users.manage");
    if (!uuidSchema.safeParse(userId).success) {
      return yield* Effect.fail(new UserNotFound());
    }
    const parsed = roleKeyInput.safeParse(roleKey);
    if (!parsed.success) return yield* invalid(["role"]);
    const nextRoleKey = parsed.data;
    const tables = identityTables(db.dialect);
    const userTable = tables.users;
    const roleTable = tables.roles;

    return yield* db.transaction((tx) =>
      Effect.gen(function* () {
        yield* lockAdminInvariant(tx);
        const rows = yield* tx.query((q) =>
          q.select().from(userTable).where(eq(userTable.id, userId)).limit(1),
        );
        const target = rows[0];
        if (!target) return yield* Effect.fail(new UserNotFound());
        const roleRows = yield* tx.query((q) =>
          q
            .select({ id: roleTable.id })
            .from(roleTable)
            .where(eq(roleTable.key, nextRoleKey))
            .limit(1),
        );
        const role = roleRows[0];
        if (!role) return yield* Effect.fail(new RoleNotFound());
        if (target.role === nextRoleKey) return toUserView(target);

        yield* tx.query((q) =>
          q
            .update(userTable)
            .set({ role: nextRoleKey, updatedAt: now })
            .where(eq(userTable.id, userId)),
        );
        yield* assertAdminRemains(tx);
        yield* publish(tx, {
          type: ROLE_CHANGED,
          version: 1,
          payload: { userId, roleId: role.id },
          actorId: actor.userId ?? undefined,
        });
        return toUserView({ ...target, role: nextRoleKey });
      }),
    );
  });
}
