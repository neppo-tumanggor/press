import { Database, type SQLQueryBindings } from "bun:sqlite";
import { chmodSync, closeSync, existsSync, mkdirSync, openSync } from "node:fs";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/bun-sqlite";
import type { DatabaseConfig } from "../domain/config.ts";
import { MigrationFailed } from "../domain/errors.ts";
import { type Applied, type Migration, pending } from "../domain/migrations.ts";
import { codeOf } from "./classify.ts";
import {
  type Driver,
  guard,
  MIGRATION_TIMEOUT_MS,
  type Queries,
  record,
  type Session,
} from "./driver.ts";

/** The part of the connection that Drizzle uses. `check` refuses a statement by throwing. */
function guarded(
  connection: Database,
  check: () => void,
  statements: ReturnType<typeof record>,
): Database {
  const watch = <T>(run: () => T): T => {
    check();
    statements.check();
    try {
      return run();
    } catch (cause) {
      statements.failed(cause);
      throw cause;
    }
  };
  return {
    prepare(text: string) {
      const statement = watch(() => connection.prepare(text));
      const call =
        (method: "run" | "all" | "get" | "values") =>
        (...params: SQLQueryBindings[]) =>
          watch(() => statement[method](...params));
      return { run: call("run"), all: call("all"), get: call("get"), values: call("values") };
    },
  } as unknown as Database;
}

/** BEGIN IMMEDIATE takes the write lock. Another process may hold it, so wait without blocking. */
async function lock(connection: Database, deadline: number): Promise<void> {
  for (;;) {
    try {
      connection.run("BEGIN IMMEDIATE");
      return;
    } catch (error) {
      if (!codeOf(error).startsWith("SQLITE_BUSY") || Date.now() >= deadline) throw error;
      await Bun.sleep(20);
    }
  }
}

async function migrate(connection: Database, known: Migration[]): Promise<string[]> {
  // Rebuilding a table would otherwise delete the rows that point to it. The setting has no
  // effect inside a transaction, so it is changed here and the links are checked before COMMIT.
  connection.run("PRAGMA foreign_keys = OFF");
  try {
    await lock(connection, Date.now() + MIGRATION_TIMEOUT_MS);
    connection.run(
      "CREATE TABLE IF NOT EXISTS migrations " +
        "(name text PRIMARY KEY, hash text NOT NULL, applied_at integer NOT NULL)",
    );
    const applied = connection.query<Applied, []>("SELECT name, hash FROM migrations").all();
    const todo = pending(known, applied);
    if (!Array.isArray(todo)) throw todo;
    for (const { name, hash, statements } of todo) {
      try {
        for (const statement of statements) connection.run(statement);
        if (!connection.inTransaction) throw new Error("ended the transaction");
        if (connection.query("PRAGMA foreign_key_check").get()) {
          throw Object.assign(new Error("broken links"), { code: "SQLITE_CONSTRAINT_FOREIGNKEY" });
        }
      } catch (error) {
        throw new MigrationFailed({ name, code: codeOf(error) });
      }
      connection.run("INSERT INTO migrations VALUES (?, ?, ?)", [name, hash, Date.now()]);
    }
    connection.run("COMMIT");
    return todo.map(({ name }) => name);
  } finally {
    if (connection.inTransaction) connection.run("ROLLBACK");
    connection.run("PRAGMA foreign_keys = ON");
  }
}

export function openSqlite(config: DatabaseConfig): Driver {
  // Only the account that runs Press may read the data. SQLite gives its side files the same mode.
  mkdirSync(config.dataDir, { recursive: true, mode: 0o700 });
  const file = join(config.dataDir, "press.db");
  // Only when it is missing: closing a descriptor of an open database drops its file locks.
  if (!existsSync(file)) closeSync(openSync(file, "a", 0o600));
  chmodSync(file, 0o600);

  const writer = new Database(file);
  // Another process may be migrating while this one opens.
  writer.run("PRAGMA busy_timeout = 5000");
  writer.run("PRAGMA journal_mode = WAL");
  writer.run("PRAGMA synchronous = FULL");
  writer.run("PRAGMA foreign_keys = ON");
  // From here on `lock` does the waiting: SQLite's own wait would freeze the whole process.
  writer.run("PRAGMA busy_timeout = 0");
  // A second connection never sees what the writer has not committed yet.
  const reader = new Database(file, { readonly: true });
  reader.run("PRAGMA busy_timeout = 1000");

  return {
    dialect: "sqlite",
    writers: 1,
    migrate: (known) => migrate(writer, known),
    async read<A>(run: (queries: Queries) => PromiseLike<A>): Promise<A> {
      const statements = record();
      const result = await run(drizzle(guarded(reader, () => undefined, statements)));
      // A failure that the caller caught still fails the read, as it does on PostgreSQL.
      statements.check();
      return result;
    },
    async begin(deadline: number): Promise<Session> {
      await lock(writer, deadline);
      const open = guard();
      const statements = record();
      // Some errors, such as a full disk, end the transaction by themselves. A statement sent
      // after that would be stored on its own.
      const check = (): void => {
        open.check();
        statements.check();
        if (!writer.inTransaction) {
          throw Object.assign(new Error("closed"), { code: "TRANSACTION_CLOSED" });
        }
      };
      return {
        queries: drizzle(guarded(writer, check, statements)),
        failure: statements.failure,
        async commit() {
          open.end();
          writer.run("COMMIT");
        },
        async rollback() {
          open.end();
          // Some errors, such as a full disk, already end the transaction.
          if (writer.inTransaction) writer.run("ROLLBACK");
        },
        end() {
          open.end();
          if (writer.inTransaction) writer.run("ROLLBACK");
        },
      };
    },
    async close() {
      reader.close();
      writer.close();
    },
  };
}
