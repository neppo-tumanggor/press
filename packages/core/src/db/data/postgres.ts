import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import type { DatabaseConfig } from "../domain/config.ts";
import { isConnectionLoss } from "./classify.ts";
import { type Driver, guard, type Queries, record, type Session } from "./driver.ts";

/** Version 14 is no longer supported by its authors. */
const MINIMUM_VERSION = 150000;
const CONNECTIONS = 5;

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
          return (client.query(...args) as unknown as Promise<unknown>).catch((cause: unknown) => {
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

  return {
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
