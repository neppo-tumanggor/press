import { Database, type SQLQueryBindings } from "bun:sqlite";
import { chmodSync, closeSync, mkdirSync, openSync } from "node:fs";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/bun-sqlite";
import type { DatabaseConfig } from "../domain/config.ts";
import { codeOf } from "./classify.ts";
import { type Driver, guard, type Queries, type Session } from "./driver.ts";

/** The part of the connection that Drizzle uses, closed off once the transaction has ended. */
function guarded(connection: Database, check: () => void): Database {
  return {
    prepare(text: string) {
      check();
      const statement = connection.prepare(text);
      const call =
        (method: "run" | "all" | "get" | "values") =>
        (...params: SQLQueryBindings[]) => {
          check();
          return statement[method](...params);
        };
      return { run: call("run"), all: call("all"), get: call("get"), values: call("values") };
    },
  } as unknown as Database;
}

/** BEGIN IMMEDIATE takes the write lock. Another process may hold it, so wait without blocking. */
async function lock(connection: Database, timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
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
  closeSync(openSync(file, "a", 0o600));
  chmodSync(file, 0o600);

  const writer = new Database(file);
  writer.run("PRAGMA busy_timeout = 100");
  writer.run("PRAGMA journal_mode = WAL");
  writer.run("PRAGMA synchronous = FULL");
  writer.run("PRAGMA foreign_keys = ON");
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
    async begin(): Promise<Session> {
      await lock(writer, config.busyTimeoutMs);
      const open = guard();
      return {
        queries: drizzle(guarded(writer, open.check)),
        async commit() {
          writer.run("COMMIT");
        },
        async rollback() {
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
