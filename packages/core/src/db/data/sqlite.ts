import { Database, type SQLQueryBindings } from "bun:sqlite";
import { chmodSync, closeSync, existsSync, mkdirSync, openSync } from "node:fs";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/bun-sqlite";
import type { DatabaseConfig } from "../domain/config.ts";
import { codeOf } from "./classify.ts";
import { type Driver, guard, type Queries, type Session } from "./driver.ts";

/** The part of the connection that Drizzle uses, closed off once the transaction has ended. */
function guarded(
  connection: Database,
  check: () => void,
  failed: (cause: unknown) => void,
): Database {
  const watch = <T>(run: () => T): T => {
    check();
    try {
      return run();
    } catch (cause) {
      failed(cause);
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

export function openSqlite(config: DatabaseConfig): Driver {
  // Only the account that runs Press may read the data. SQLite gives its side files the same mode.
  mkdirSync(config.dataDir, { recursive: true, mode: 0o700 });
  const file = join(config.dataDir, "press.db");
  // Only when it is missing: closing a descriptor of an open database drops its file locks.
  if (!existsSync(file)) closeSync(openSync(file, "a", 0o600));
  chmodSync(file, 0o600);

  const writer = new Database(file);
  writer.run("PRAGMA busy_timeout = 100");
  writer.run("PRAGMA journal_mode = WAL");
  writer.run("PRAGMA synchronous = FULL");
  writer.run("PRAGMA foreign_keys = ON");
  // From here on `lock` does the waiting: SQLite's own wait would freeze the whole process.
  writer.run("PRAGMA busy_timeout = 0");
  // A second connection never sees what the writer has not committed yet.
  const reader = new Database(file, { readonly: true });
  reader.run("PRAGMA busy_timeout = 1000");
  const reading = drizzle(reader);

  return {
    dialect: "sqlite",
    writers: 1,
    async read<A>(run: (queries: Queries) => PromiseLike<A>): Promise<A> {
      return await run(reading);
    },
    async begin(deadline: number): Promise<Session> {
      await lock(writer, deadline);
      const open = guard();
      let failure: { cause: unknown } | undefined;
      const failed = (cause: unknown): void => {
        failure ??= { cause };
      };
      return {
        queries: drizzle(guarded(writer, open.check, failed)),
        failure: () => failure,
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
