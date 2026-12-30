import { and, eq, sql } from "drizzle-orm";
import { Effect } from "effect";
import type { DatabaseError, Transaction } from "../../db/index.ts";
import { LastAdmin } from "../domain/errors.ts";
import { identityTables } from "./identity-tables.ts";

/**
 * Serializes changes that can remove the last active admin. On PostgreSQL this takes a row lock
 * on the built-in admin role; on SQLite the write transaction is already serialized.
 */
export function lockAdminInvariant(tx: Transaction): Effect.Effect<void, DatabaseError> {
  const tables = identityTables(tx.dialect);
  return tx
    .query((q) =>
      q
        .update(tables.roles)
        .set({ updatedAt: sql`"updated_at"` })
        .where(eq(tables.roles.key, "admin")),
    )
    .pipe(Effect.asVoid);
}

/** Fails with LastAdmin when no active user has the users.manage permission. */
export function assertAdminRemains(
  tx: Transaction,
): Effect.Effect<void, LastAdmin | DatabaseError> {
  const tables = identityTables(tx.dialect);
  return Effect.gen(function* () {
    const rows = yield* tx.query((q) =>
      q
        .select({ id: tables.users.id })
        .from(tables.users)
        .innerJoin(tables.roles, eq(tables.users.role, tables.roles.key))
        .innerJoin(tables.rolePermissions, eq(tables.rolePermissions.roleId, tables.roles.id))
        .where(
          and(
            eq(tables.users.status, "active"),
            eq(tables.rolePermissions.permission, "users.manage"),
          ),
        )
        .limit(2),
    );
    if (rows.length === 0) return yield* Effect.fail(new LastAdmin());
  });
}
