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

// `pg` puts no code on these, so they are recognised by their text.
const MESSAGES: [RegExp, string][] = [
  [/timeout exceeded when trying to connect/, "POOL_TIMEOUT"],
  [/connection (terminated )?due to connection timeout/i, "CONNECT_TIMEOUT"],
  [/query read timeout/i, "QUERY_TIMEOUT"],
  [/connection (terminated|error)|not queryable/i, "CONNECTION_LOST"],
];

/** The code of a driver error, which Drizzle may have wrapped. */
export function codeOf(cause: unknown): string {
  const outer = cause as { code?: unknown; cause?: { code?: unknown } } | undefined;
  const code = outer?.cause?.code ?? outer?.code;
  if (typeof code === "string") return code;
  const message = String((cause as { cause?: Error })?.cause?.message ?? (cause as Error)?.message);
  return MESSAGES.find(([pattern]) => pattern.test(message))?.[1] ?? "unknown";
}

/** True when the connection itself is gone, as opposed to the server refusing a statement. */
export function isConnectionLoss(cause: unknown): boolean {
  return /^(08|57P|CONNECT|QUERY_TIMEOUT|E(CONN|PIPE|TIMEDOUT|HOSTUNREACH|NOTFOUND|AI_AGAIN))/.test(
    codeOf(cause),
  );
}

export function classify(cause: unknown): Classified {
  const code = codeOf(cause);
  const kind = CONSTRAINTS[code];
  if (kind) return { error: new ConstraintViolation({ kind }), conflict: false };
  if (CONFLICTS.has(code)) return { error: new DatabaseBusy(), conflict: true };
  if (code === "POOL_TIMEOUT" || code === "55P03" || code.startsWith("SQLITE_BUSY")) {
    return { error: new DatabaseBusy(), conflict: false };
  }
  if (isConnectionLoss(cause)) {
    return { error: new DatabaseUnavailable({ reason: code }), conflict: false };
  }
  return { error: new QueryFailed({ code }), conflict: false };
}
