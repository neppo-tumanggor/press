import {
  type ConstraintKind,
  ConstraintViolation,
  DatabaseBusy,
  DatabaseUnavailable,
  QueryFailed,
} from "../domain/errors.ts";

const CONSTRAINTS: Record<string, ConstraintKind> = {
  SQLITE_CONSTRAINT_UNIQUE: "unique",
  SQLITE_CONSTRAINT_PRIMARYKEY: "unique",
  SQLITE_CONSTRAINT_FOREIGNKEY: "foreign_key",
  SQLITE_CONSTRAINT_CHECK: "check",
  SQLITE_CONSTRAINT_NOTNULL: "not_null",
  "23505": "unique",
  "23503": "foreign_key",
  "23514": "check",
  "23502": "not_null",
};

// Serialization failure and deadlock: PostgreSQL asks for the whole transaction to be run again.
const CONFLICTS = new Set(["40001", "40P01"]);

export interface Classified {
  error: ConstraintViolation | DatabaseBusy | DatabaseUnavailable | QueryFailed;
  /** Running the transaction again may succeed. */
  conflict: boolean;
}

/** The code of a driver error, which Drizzle may have wrapped. */
export function codeOf(cause: unknown): string {
  const outer = cause as { code?: unknown; cause?: { code?: unknown } } | undefined;
  const code = outer?.cause?.code ?? outer?.code;
  return typeof code === "string" ? code : "unknown";
}

/** True when the connection itself is gone, as opposed to the server refusing a statement. */
export function isConnectionLoss(cause: unknown): boolean {
  const code = codeOf(cause);
  const message = String((cause as { cause?: Error })?.cause?.message ?? (cause as Error)?.message);
  return (
    /^(08|57P)/.test(code) ||
    /^E(CONN|PIPE|TIMEDOUT|HOSTUNREACH|NOTFOUND|AI_AGAIN)/.test(code) ||
    /connection (terminated|error)|not queryable/i.test(message)
  );
}

export function classify(cause: unknown): Classified {
  const code = codeOf(cause);
  const kind = CONSTRAINTS[code];
  if (kind) return { error: new ConstraintViolation({ kind }), conflict: false };
  if (CONFLICTS.has(code)) return { error: new DatabaseBusy(), conflict: true };
  const waited = /timeout exceeded when trying to connect/.test(String((cause as Error)?.message));
  if (waited || code.startsWith("SQLITE_BUSY") || code === "55P03") {
    return { error: new DatabaseBusy(), conflict: false };
  }
  if (isConnectionLoss(cause)) {
    return { error: new DatabaseUnavailable({ reason: code }), conflict: false };
  }
  return { error: new QueryFailed({ code }), conflict: false };
}
