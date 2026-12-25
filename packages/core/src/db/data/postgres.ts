import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import type { DatabaseConfig } from "../domain/config.ts";
import { type Driver, guard, type Queries, type Session } from "./driver.ts";

/** Version 14 is no longer supported by its authors. */
const MINIMUM_VERSION = 150000;
const CONNECTIONS = 5;

function handledElsewhere(): void {
  // A lost connection also fails the next query on it, which is where it is reported.
}

export async function openPostgres(config: DatabaseConfig & { url: string }): Promise<Driver> {
  const pool = new pg.Pool({
    connectionString: config.url,
    max: CONNECTIONS,
    connectionTimeoutMillis: config.busyTimeoutMs,
    statement_timeout: 30_000,
    idle_in_transaction_session_timeout: 60_000,
  });
  // Without listeners, a server restart would crash the process.
  pool.on("error", handledElsewhere);
  pool.on("connect", (client) => client.on("error", handledElsewhere));

  try {
    const { rows } = await pool.query("SHOW server_version_num");
    if (Number(rows[0]?.server_version_num) < MINIMUM_VERSION) {
      throw Object.assign(new Error("too old"), { code: "POSTGRES_OLDER_THAN_15" });
    }
  } catch (error) {
    await pool.end();
    throw error;
  }

  async function begin(statement: string): Promise<Session> {
    const client = await pool.connect();
    const open = guard();
    try {
      await client.query(statement);
    } catch (error) {
      client.release(true);
      throw error;
    }
    const guardedClient = {
      query(...args: Parameters<typeof client.query>) {
        open.check();
        return client.query(...args);
      },
    } as unknown as pg.PoolClient;
    return {
      // The only place where PostgreSQL is presented with SQLite's types.
      queries: drizzle(guardedClient) as unknown as Queries,
      async commit() {
        await client.query("COMMIT");
      },
      async rollback() {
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
      const session = await begin("BEGIN READ ONLY");
      let broken = true;
      try {
        const result = await run(session.queries);
        await session.commit();
        broken = false;
        return result;
      } finally {
        session.end(broken);
      }
    },
    begin: () => begin("BEGIN ISOLATION LEVEL SERIALIZABLE; SET LOCAL synchronous_commit = on"),
    close: () => pool.end(),
  };
}
