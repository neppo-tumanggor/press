import type { BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";
import type { Migration } from "../domain/migrations.ts";

export type Dialect = "sqlite" | "postgres";

/**
 * The query builder that modules receive. It is typed after SQLite for both databases, so that a
 * query is written once. Use only the builder and `await`: `.all()`, `.get()` and `.run()` do not
 * exist on PostgreSQL. Drizzle's own `transaction` is left out on purpose, because with
 * `bun:sqlite` it commits before asynchronous work has finished.
 */
export type Queries = Pick<
  BunSQLiteDatabase,
  "select" | "selectDistinct" | "insert" | "update" | "delete"
>;

/** One open transaction. */
export interface Session {
  queries: Queries;
  /**
   * The first statement that failed, even one whose error the caller caught. PostgreSQL gives up
   * the whole transaction on any failure, so both databases must: no later statement is run, and
   * each one fails with this same cause.
   */
  failure(): { cause: unknown } | undefined;
  /** `queries` refuses to run from the moment commit or rollback is called. */
  commit(): Promise<void>;
  rollback(): Promise<void>;
  /** After this, `queries` refuses to run. A broken connection is thrown away. */
  end(broken: boolean): void;
}

/** What happened to the statements of one transaction or read. */
export function record(): {
  failure(): { cause: unknown } | undefined;
  /** Throws the first failure again, if there was one. */
  check(): void;
  failed(cause: unknown): void;
} {
  let first: { cause: unknown } | undefined;
  return {
    failure: () => first,
    check() {
      if (first) throw first.cause;
    },
    failed(cause) {
      first ??= { cause };
    },
  };
}

/**
 * Applies what `pending` picks from the recorded migrations, all in one database transaction, while
 * no other process can do the same. It throws what `pending` returns when that is a refusal.
 */
export type Migrate = (known: Migration[]) => Promise<string[]>;

/** How long one process waits for another that is migrating, and how long a statement may run. */
export const MIGRATION_TIMEOUT_MS = 10 * 60_000;

export interface Driver {
  migrate: Migrate;
  dialect: Dialect;
  /** How many transactions may be open at once in this process. */
  writers: number;
  read<A>(run: (queries: Queries) => PromiseLike<A>): Promise<A>;
  /** `deadline` is the time, as `Date.now()` gives it, when waiting must stop. */
  begin(deadline: number): Promise<Session>;
  close(): Promise<void>;
}

/** Work that was abandoned may wake up later. It must not run outside its transaction. */
export function guard(): { check(): void; end(): void } {
  let open = true;
  return {
    check() {
      if (!open) throw Object.assign(new Error("closed"), { code: "TRANSACTION_CLOSED" });
    },
    end() {
      open = false;
    },
  };
}
