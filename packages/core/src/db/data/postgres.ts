import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import type { DatabaseConfig } from "../domain/config.ts";
import { MigrationFailed } from "../domain/errors.ts";
import { type Applied, type Migration, pending } from "../domain/migrations.ts";
import { codeOf, isConnectionLoss } from "./classify.ts";
import {
  type Driver,
  guard,
  MIGRATION_TIMEOUT_MS,
  type Queries,
  record,
  type Session,
} from "./driver.ts";

/** Version 14 is no longer supported by its authors. */
const MINIMUM_VERSION = 150000;
const CONNECTIONS = 5;
// The type numbers of `json` and `jsonb`.
const JSON_TYPES = new Set([114, 3802]);

/**
 * `pg` reads JSON into values, and Drizzle then reads a string among them a second time, so that
 * "123" comes back as a number. Handing Drizzle the text makes it read once.
 */
function readJsonOnce(config: unknown): unknown {
  const query = config as { types?: pg.CustomTypesConfig };
  const types = query.types;
  if (!types) return config;
  const asText = (text: string): string => text;
  return {
    ...query,
    types: {
      getTypeParser: (type: number, format?: "text" | "binary") =>
        JSON_TYPES.has(type) ? asText : types.getTypeParser(type, format as "text"),
    },
  };
}

/** Any fixed number: processes that migrate the same database wait for each other on it. */
const MIGRATION_LOCK = 7_376_101;

export function isSupported(versionNumber: number): boolean {
  return versionNumber >= MINIMUM_VERSION;
}

function handledElsewhere(): void {
  // The failure is also reported where the connection or the statement is used next.
}

export async function openPostgres(config: DatabaseConfig & { url: string }): Promise<Driver> {
  const pool = new pg.Pool({
    connectionString: config.url,
    max: CONNECTIONS,
    connectionTimeoutMillis: config.busyTimeoutMs,
    statement_timeout: 30_000,
    // The server's limit cannot help when the network stops delivering, so there is one here too.
    query_timeout: 35_000,
    keepAlive: true,
    idle_in_transaction_session_timeout: 60_000,
  });
  // Without listeners, a server restart would crash the process.
  pool.on("error", handledElsewhere);
  pool.on("connect", (client) => client.on("error", handledElsewhere));

  try {
    const { rows } = await pool.query("SHOW server_version_num");
    if (!isSupported(Number(rows[0]?.server_version_num))) {
      throw Object.assign(new Error("too old"), { code: "POSTGRES_OLDER_THAN_15" });
    }
  } catch (error) {
    await pool.end();
    throw error;
  }

  /** A connection that arrives after the deadline goes straight back. */
  async function connect(deadline: number): Promise<pg.PoolClient> {
    const arriving = pool.connect();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<undefined>((resolve) => {
      timer = setTimeout(resolve, Math.max(0, deadline - Date.now()), undefined);
    });
    try {
      const client = await Promise.race([arriving, late]);
      if (client) return client;
    } finally {
      // A timer left running would keep a finished program alive.
      clearTimeout(timer);
    }
    arriving.then((client) => client.release(), handledElsewhere);
    throw Object.assign(new Error("no connection in time"), { code: "POOL_TIMEOUT" });
  }

  async function begin(statement: string, deadline: number): Promise<Session> {
    const client = await connect(deadline);
    const open = guard();
    const statements = record();
    try {
      await client.query(statement);
    } catch (error) {
      client.release(true);
      throw error;
    }
    // One connection runs one statement at a time; the next waits here.
    let idle: Promise<unknown> = Promise.resolve();
    const guardedClient = {
      query(...args: Parameters<typeof client.query>) {
        const result = idle.then(() => {
          // Checked when the statement is sent, not when it was asked for.
          open.check();
          statements.check();
          const [config, ...values] = args as unknown[];
          const send = client.query.bind(client) as (...all: unknown[]) => Promise<unknown>;
          return send(readJsonOnce(config), ...values).catch((cause: unknown) => {
            statements.failed(cause);
            throw cause;
          });
        });
        idle = result.catch(handledElsewhere);
        return result;
      },
    } as unknown as pg.PoolClient;
    return {
      // The only place where PostgreSQL is presented with SQLite's types.
      queries: drizzle(guardedClient) as unknown as Queries,
      failure: statements.failure,
      async commit() {
        open.end();
        await idle;
        // An aborted transaction answers COMMIT with a rollback, not with an error.
        const { command } = await client.query("COMMIT");
        if (command !== "COMMIT") {
          throw Object.assign(new Error("not stored"), { code: "TRANSACTION_ABORTED" });
        }
      },
      async rollback() {
        open.end();
        await idle;
        // On a dead connection ROLLBACK would only wait for the time limit once more.
        const failure = statements.failure();
        if (failure && isConnectionLoss(failure.cause)) throw failure.cause;
        await client.query("ROLLBACK");
      },
      end(broken) {
        open.end();
        client.release(broken);
      },
    };
  }

  async function migrate(known: Migration[]): Promise<string[]> {
    const client = await pool.connect();
    // Waiting for another process and changing a large table both take longer than a query may.
    const run = (text: string, values: unknown[] = []) =>
      client.query({ text, values, query_timeout: MIGRATION_TIMEOUT_MS } as pg.QueryConfig);
    let done = false;
    try {
      // Read committed, so that the list read after the lock includes what the other one did.
      await run("BEGIN ISOLATION LEVEL READ COMMITTED; SET LOCAL synchronous_commit = on");
      await run(`SET LOCAL statement_timeout = ${MIGRATION_TIMEOUT_MS}`);
      await run(`SELECT pg_advisory_xact_lock(${MIGRATION_LOCK})`);
      await run(
        "CREATE TABLE IF NOT EXISTS migrations " +
          "(name text PRIMARY KEY, hash text NOT NULL, applied_at timestamptz(3) NOT NULL)",
      );
      const { rows } = await run("SELECT name, hash FROM migrations");
      const todo = pending(known, rows as Applied[]);
      if (!Array.isArray(todo)) throw todo;
      for (const { name, hash, statements } of todo) {
        try {
          // Releasing it fails if a statement ended the transaction in a way that was not noticed.
          await run("SAVEPOINT migration");
          for (const statement of statements) await run(statement);
          // Rules that wait until COMMIT are checked here, where the migration can be named.
          await run("SET CONSTRAINTS ALL IMMEDIATE");
          // Otherwise deferred links would be checked at once in the next migration, and a new site,
          // which runs them all together, would behave differently.
          await run("SET CONSTRAINTS ALL DEFERRED");
          await run("RELEASE SAVEPOINT migration");
          await run("INSERT INTO migrations VALUES ($1, $2, now())", [name, hash]);
        } catch (error) {
          throw new MigrationFailed({ name, code: codeOf(error) });
        }
      }
      await run("COMMIT");
      done = true;
      return todo.map(({ name }) => name);
    } finally {
      // Closing the connection rolls back whatever is still open.
      client.release(!done);
    }
  }

  return {
    migrate,
    dialect: "postgres",
    // One connection stays free for reading.
    writers: CONNECTIONS - 1,
    async read<A>(run: (queries: Queries) => PromiseLike<A>): Promise<A> {
      const session = await begin("BEGIN READ ONLY", Date.now() + config.busyTimeoutMs);
      let broken = true;
      try {
        const result = await run(session.queries);
        // A failure that the caller caught still fails the read, with its own cause.
        const failure = session.failure();
        if (failure) throw failure.cause;
        await session.commit();
        broken = false;
        return result;
      } finally {
        session.end(broken);
      }
    },
    begin: (deadline: number) =>
      begin("BEGIN ISOLATION LEVEL SERIALIZABLE; SET LOCAL synchronous_commit = on", deadline),
    close: () => pool.end(),
  };
}
