import { and, asc, eq, gt, inArray, isNull } from "drizzle-orm";
import { Effect } from "effect";
import { z } from "zod";
import {
  ConstraintViolation,
  type Database,
  type DatabaseError,
  newId,
  publish,
  type Queries,
} from "../../db/index.ts";
import { authorize, PERMISSION_KEYS, type Permission } from "../domain/access.ts";
import {
  BuiltInRoleImmutable,
  type Forbidden,
  InvalidUserInput,
  type LastAdmin,
  RoleInUse,
  RoleNameTaken,
  RoleNotFound,
} from "../domain/errors.ts";
import {
  createRoleInput,
  normalizeRoleName,
  type RoleView,
  uniquePermissions,
  updateRoleInput,
} from "../domain/role.ts";
import { ROLE_CHANGED } from "../events.ts";
import { assertAdminRemains, lockAdminInvariant } from "./admin-invariant.ts";
import { identityTables } from "./identity-tables.ts";

const DEFAULT_LIST_LIMIT = 50;
const MAX_LIST_LIMIT = 100;
const uuidSchema = z.uuid();

type RoleRow = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isBuiltIn: boolean;
  createdAt: Date;
  updatedAt: Date;
};

function toRoleView(row: RoleRow, permissions: readonly string[]): RoleView {
  const view: RoleView = {
    id: row.id,
    key: row.key,
    name: row.name,
    builtIn: row.isBuiltIn,
    permissions: uniquePermissions(
      permissions.filter((value): value is Permission =>
        (PERMISSION_KEYS as readonly string[]).includes(value),
      ),
    ),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
  if (row.description !== null) view.description = row.description;
  return view;
}

function invalid(fields: string[]): Effect.Effect<never, InvalidUserInput> {
  return Effect.fail(new InvalidUserInput({ fields }));
}

function permissionsFor(
  run: <A>(f: (q: Queries) => PromiseLike<A>) => Effect.Effect<A, DatabaseError>,
  dialect: Database["dialect"],
  roleIds: string[],
): Effect.Effect<Map<string, string[]>, DatabaseError> {
  const tables = identityTables(dialect);
  if (roleIds.length === 0) return Effect.succeed(new Map());
  return run((q) =>
    q
      .select({
        roleId: tables.rolePermissions.roleId,
        permission: tables.rolePermissions.permission,
      })
      .from(tables.rolePermissions)
      .where(
        and(
          inArray(tables.rolePermissions.roleId, roleIds),
          inArray(tables.rolePermissions.permission, [...PERMISSION_KEYS]),
        ),
      )
      .limit(roleIds.length * PERMISSION_KEYS.length),
  ).pipe(
    Effect.map((rows) => {
      const map = new Map<string, string[]>();
      for (const row of rows) {
        const list = map.get(row.roleId) ?? [];
        list.push(row.permission);
        map.set(row.roleId, list);
      }
      return map;
    }),
  );
}

/** Lists roles with cursor pagination. Requires users.manage. */
export function listRoles(
  db: Database,
  actor: { userId: string | null; role: string; permissions: readonly string[] },
  options: { cursor?: string; limit?: number } = {},
): Effect.Effect<
  { items: RoleView[]; nextCursor?: string },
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
    const tables = identityTables(db.dialect);
    const rows = yield* db.read((q) => {
      const base = q.select().from(tables.roles);
      const filtered = options.cursor ? base.where(gt(tables.roles.id, options.cursor)) : base;
      return filtered.orderBy(asc(tables.roles.id)).limit(limit + 1);
    });
    const hasMore = rows.length > limit;
    const slice = hasMore ? rows.slice(0, limit) : rows;
    const map = yield* permissionsFor(
      (run) => db.read(run),
      db.dialect,
      slice.map((r) => r.id),
    );
    const items = slice.map((row) => toRoleView(row, map.get(row.id) ?? []));
    const nextCursor = hasMore ? slice[slice.length - 1]?.id : undefined;
    return nextCursor ? { items, nextCursor } : { items };
  });
}

/** Creates a custom role. Requires users.manage. */
export function createRole(
  db: Database,
  actor: { userId: string | null; role: string; permissions: readonly string[] },
  input: unknown,
  now: Date = new Date(),
): Effect.Effect<RoleView, Forbidden | InvalidUserInput | RoleNameTaken | DatabaseError> {
  return Effect.gen(function* () {
    yield* authorize(actor, "users.manage");
    const parsed = createRoleInput.safeParse(input);
    if (!parsed.success)
      return yield* invalid(parsed.error.issues.map((i) => i.path.join(".") || "form"));
    const { name, description, permissions } = parsed.data;
    const nameKey = normalizeRoleName(name);
    const tables = identityTables(db.dialect);
    const id = newId();
    const key = newId();
    const sorted = uniquePermissions(permissions);
    const role = yield* db
      .transaction((tx) =>
        Effect.gen(function* () {
          const duplicate = yield* tx.query((q) =>
            q
              .select({ id: tables.roles.id })
              .from(tables.roles)
              .where(eq(tables.roles.nameKey, nameKey))
              .limit(1),
          );
          if (duplicate.length > 0) return yield* Effect.fail(new RoleNameTaken());
          yield* tx.query((q) =>
            q.insert(tables.roles).values({
              id,
              key,
              name,
              nameKey,
              description: description ?? null,
              isBuiltIn: false,
              createdAt: now,
              updatedAt: now,
            }),
          );
          yield* tx.query((q) =>
            q
              .insert(tables.rolePermissions)
              .values(sorted.map((permission) => ({ roleId: id, permission }))),
          );
          yield* publish(tx, {
            type: ROLE_CHANGED,
            version: 1,
            payload: { roleId: id },
            actorId: actor.userId ?? undefined,
          });
          return toRoleView(
            {
              id,
              key,
              name,
              description: description ?? null,
              isBuiltIn: false,
              createdAt: now,
              updatedAt: now,
            },
            sorted,
          );
        }),
      )
      .pipe(
        Effect.catchIf(
          (error) => error instanceof ConstraintViolation && error.kind === "unique",
          () => Effect.fail(new RoleNameTaken()),
        ),
      );
    return role;
  });
}

/** Updates a custom role. Requires users.manage. */
export function updateRole(
  db: Database,
  actor: { userId: string | null; role: string; permissions: readonly string[] },
  roleId: string,
  input: unknown,
  now: Date = new Date(),
): Effect.Effect<
  RoleView,
  | Forbidden
  | InvalidUserInput
  | RoleNotFound
  | BuiltInRoleImmutable
  | RoleNameTaken
  | LastAdmin
  | DatabaseError
> {
  return Effect.gen(function* () {
    yield* authorize(actor, "users.manage");
    if (!uuidSchema.safeParse(roleId).success) return yield* Effect.fail(new RoleNotFound());
    const parsed = updateRoleInput.safeParse(input);
    if (!parsed.success)
      return yield* invalid(parsed.error.issues.map((i) => i.path.join(".") || "form"));
    const data = parsed.data;
    const tables = identityTables(db.dialect);
    return yield* db
      .transaction((tx) =>
        Effect.gen(function* () {
          yield* lockAdminInvariant(tx);
          const rows = yield* tx.query((q) =>
            q.select().from(tables.roles).where(eq(tables.roles.id, roleId)).limit(1),
          );
          const current = rows[0];
          if (!current) return yield* Effect.fail(new RoleNotFound());
          if (current.isBuiltIn) return yield* Effect.fail(new BuiltInRoleImmutable());
          const nextName = data.name ?? current.name;
          const nextNameKey = normalizeRoleName(nextName);
          if (nextNameKey !== current.nameKey) {
            const duplicate = yield* tx.query((q) =>
              q
                .select({ id: tables.roles.id })
                .from(tables.roles)
                .where(eq(tables.roles.nameKey, nextNameKey))
                .limit(1),
            );
            if (duplicate.length > 0 && duplicate[0]?.id !== roleId) {
              return yield* Effect.fail(new RoleNameTaken());
            }
          }
          const nextDescription =
            data.description === undefined ? current.description : data.description;
          yield* tx.query((q) =>
            q
              .update(tables.roles)
              .set({
                name: nextName,
                nameKey: nextNameKey,
                description: nextDescription,
                updatedAt: now,
              })
              .where(eq(tables.roles.id, roleId)),
          );
          if (data.permissions !== undefined) {
            const sorted = uniquePermissions(data.permissions);
            yield* tx.query((q) =>
              q.delete(tables.rolePermissions).where(eq(tables.rolePermissions.roleId, roleId)),
            );
            yield* tx.query((q) =>
              q
                .insert(tables.rolePermissions)
                .values(sorted.map((permission) => ({ roleId, permission }))),
            );
          }
          yield* assertAdminRemains(tx);
          const permissions = yield* permissionsFor((run) => tx.query(run), tx.dialect, [roleId]);
          yield* publish(tx, {
            type: ROLE_CHANGED,
            version: 1,
            payload: { roleId },
            actorId: actor.userId ?? undefined,
          });
          return toRoleView(
            {
              id: roleId,
              key: current.key,
              name: nextName,
              description: nextDescription,
              isBuiltIn: false,
              createdAt: current.createdAt,
              updatedAt: now,
            },
            permissions.get(roleId) ?? [],
          );
        }),
      )
      .pipe(
        Effect.catchIf(
          (error) => error instanceof ConstraintViolation && error.kind === "unique",
          () => Effect.fail(new RoleNameTaken()),
        ),
      );
  });
}

/** Deletes a custom role that is not in use. Requires users.manage. */
export function deleteRole(
  db: Database,
  actor: { userId: string | null; role: string; permissions: readonly string[] },
  roleId: string,
  now: Date = new Date(),
): Effect.Effect<
  void,
  Forbidden | InvalidUserInput | RoleNotFound | BuiltInRoleImmutable | RoleInUse | DatabaseError
> {
  return Effect.gen(function* () {
    yield* authorize(actor, "users.manage");
    if (!uuidSchema.safeParse(roleId).success) return yield* Effect.fail(new RoleNotFound());
    const tables = identityTables(db.dialect);
    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        yield* lockAdminInvariant(tx);
        const rows = yield* tx.query((q) =>
          q.select().from(tables.roles).where(eq(tables.roles.id, roleId)).limit(1),
        );
        const current = rows[0];
        if (!current) return yield* Effect.fail(new RoleNotFound());
        if (current.isBuiltIn) return yield* Effect.fail(new BuiltInRoleImmutable());
        const users = yield* tx.query((q) =>
          q
            .select({ id: tables.users.id })
            .from(tables.users)
            .where(eq(tables.users.role, current.key))
            .limit(1),
        );
        if (users.length > 0) return yield* Effect.fail(new RoleInUse());
        const invites = yield* tx.query((q) =>
          q
            .select({ id: tables.invitations.id })
            .from(tables.invitations)
            .where(
              and(
                eq(tables.invitations.role, current.key),
                isNull(tables.invitations.acceptedAt),
                gt(tables.invitations.expiresAt, now),
              ),
            )
            .limit(1),
        );
        if (invites.length > 0) return yield* Effect.fail(new RoleInUse());
        yield* tx.query((q) =>
          q.delete(tables.rolePermissions).where(eq(tables.rolePermissions.roleId, roleId)),
        );
        yield* tx.query((q) => q.delete(tables.roles).where(eq(tables.roles.id, roleId)));
        yield* publish(tx, {
          type: ROLE_CHANGED,
          version: 1,
          payload: { roleId },
          actorId: actor.userId ?? undefined,
        });
      }),
    );
  });
}
