import { Context, Effect, Exit, type Scope, Semaphore } from "effect";
import { classify, codeOf, isConnectionLoss } from "../data/classify.ts";
import type { Dialect, Driver, Queries, Session } from "../data/driver.ts";
import { openSqlite } from "../data/sqlite.ts";
import { type DatabaseConfig, parseConfig } from "../domain/config.ts";
import {
  CommitUnknown,
  DatabaseBusy,
  type DatabaseError,
  DatabaseTooNew,
  DatabaseUnavailable,
  InvalidConfig,
  MigrationChanged,
  type MigrationError,
  MigrationFailed,
  NestedTransaction,
} from "../domain/errors.ts";
import type { Migration } from "../domain/migrations.ts";
import { MIGRATIONS } from "../migrations/migrations.generated.ts";

export interface Transaction {
  dialect: Dialect;
  /** Runs queries inside this transaction. A query that fails dooms the whole transaction. */
  query<A>(run: (queries: Queries) => PromiseLike<A>): Effect.Effect<A, DatabaseError>;
}

export interface Database {
  dialect: Dialect;
  /**
   * Applies the migrations that the database does not have yet and returns their names. Run it
   * before anything else uses the database.
   */
  migrate(): Effect.Effect<string[], MigrationError>;
  /** Reads outside any transaction. It cannot change data. */
  read<A>(run: (queries: Queries) => PromiseLike<A>): Effect.Effect<A, DatabaseError>;
  /**
   * Runs one command: everything it changes is stored together, or nothing is. The work may run
   * again after a clash with another command, so it must not call anything outside the database.
   */
  transaction<A, E, R>(
    work: (tx: Transaction) => Effect.Effect<A, E, R>,
  ): Effect.Effect<A, E | DatabaseError, R>;
}

/** Times a transaction is run again after a clash. */
const RETRIES = 3;

const InTransaction = Context.Reference<boolean>("press/db/InTransaction", {
  defaultValue: () => false,
});

export function readConfig(
  env: Record<string, string | undefined>,
): Effect.Effect<DatabaseConfig, InvalidConfig> {
  const parsed = parseConfig(env);
  return "config" in parsed
    ? Effect.succeed(parsed.config)
    : Effect.fail(new InvalidConfig({ settings: parsed.invalid }));
}

function create(driver: Driver, busyTimeoutMs: number, migrations: Migration[]): Database {
  // Writers queue here, so that waiting has a limit and does not block the process.
  const turns = Semaphore.makeUnsafe(driver.writers);

  /** One try. `again` is set when the database asks for the transaction to be run again. */
  function attempt<A, E, R>(
    work: (tx: Transaction) => Effect.Effect<A, E, R>,
    again: { wanted: boolean },
    deadline: number,
  ): Effect.Effect<A, E | DatabaseError, R> {
    let failed: DatabaseError | undefined;
    let lost = false;
    const note = (cause: unknown): DatabaseError => {
      const { error, conflict } = classify(cause);
      again.wanted ||= conflict;
      lost ||= isConnectionLoss(cause);
      return error;
    };

    const run = (
      session: Session,
      restore: <X, Y, Z>(e: Effect.Effect<X, Y, Z>) => Effect.Effect<X, Y, Z>,
    ) => {
      let broken = false;
      const tx: Transaction = {
        dialect: driver.dialect,
        query: (queries) =>
          Effect.tryPromise({
            try: async () => await queries(session.queries),
            catch: (cause) => {
              failed ??= note(cause);
              return failed;
            },
          }),
      };
      // A lost or failed rollback leaves the connection unusable, so it is thrown away.
      const rollback = Effect.promise(async () => {
        if (lost) {
          broken = true;
          return;
        }
        await session.rollback().catch(() => {
          broken = true;
        });
      });
      const commit = Effect.tryPromise({
        try: () => session.commit(),
        catch: (cause) => {
          broken = true;
          return isConnectionLoss(cause) ? new CommitUnknown({ code: codeOf(cause) }) : note(cause);
        },
      });

      return Effect.gen(function* () {
        const exit = yield* restore(
          Effect.suspend(() => work(tx)).pipe(Effect.provideService(InTransaction, true)),
        ).pipe(Effect.exit);
        // Also what the work caught by itself.
        const caught = session.failure();
        if (caught) failed = note(caught.cause);
        if (Exit.isFailure(exit) || failed) {
          yield* rollback;
          if (Exit.isFailure(exit)) return yield* Effect.failCause(exit.cause);
          return yield* Effect.fail(failed as DatabaseError);
        }
        yield* commit;
        return exit.value;
      }).pipe(Effect.ensuring(Effect.sync(() => session.end(broken))));
    };

    return Effect.uninterruptibleMask((restore) =>
      restore(
        turns.take(1).pipe(
          Effect.timeoutOrElse({
            duration: Math.max(0, deadline - Date.now()),
            orElse: () => Effect.fail(new DatabaseBusy()),
          }),
        ),
      ).pipe(
        Effect.flatMap(() =>
          Effect.tryPromise({ try: () => driver.begin(deadline), catch: note }).pipe(
            Effect.flatMap((session) => run(session, restore)),
            Effect.ensuring(turns.release(1)),
          ),
        ),
      ),
    );
  }

  return {
    dialect: driver.dialect,
    // Takes a turn, because SQLite migrates on the connection that commands write with.
    migrate: () =>
      Effect.gen(function* () {
        // Inside a transaction it would wait for its own caller without end.
        if (yield* InTransaction) return yield* Effect.fail(new NestedTransaction());
        const apply = Effect.tryPromise({
          try: () => driver.migrate(migrations),
          catch: (cause) =>
            cause instanceof DatabaseTooNew ||
            cause instanceof MigrationChanged ||
            cause instanceof MigrationFailed
              ? cause
              : classify(cause).error,
        });
        return yield* turns.withPermits(1)(Effect.uninterruptible(apply));
      }),
    read: (run) =>
      Effect.tryPromise({
        try: () => driver.read(run),
        catch: (cause) => classify(cause).error,
      }),
    transaction: <A, E, R>(work: (tx: Transaction) => Effect.Effect<A, E, R>) =>
      Effect.gen(function* () {
        if (yield* InTransaction) return yield* Effect.fail(new NestedTransaction());
        // One limit on waiting for the whole command, however often it is run again.
        const deadline = Date.now() + busyTimeoutMs;
        for (let tries = 0; ; tries++) {
          const again = { wanted: false };
          const exit = yield* attempt(work, again, deadline).pipe(Effect.exit);
          if (Exit.isSuccess(exit)) return exit.value;
          if (!again.wanted || tries >= RETRIES) return yield* Effect.failCause(exit.cause);
          // Commands that clashed should not all come back at the same moment.
          yield* Effect.sleep(Math.random() * 20 * (tries + 1));
        }
      }),
  };
}

/** Opens the configured database for as long as the scope lives. */
export function openDatabase(
  config: DatabaseConfig,
  /** Only tests pass their own. */
  migrations?: Migration[],
): Effect.Effect<Database, DatabaseUnavailable, Scope.Scope> {
  const open = Effect.tryPromise({
    try: async () => {
      const { url } = config;
      if (!url) return openSqlite(config);
      // Loaded only when used, so that a SQLite site spends no memory on it.
      const { openPostgres } = await import("../data/postgres.ts");
      return openPostgres({ ...config, url });
    },
    catch: (cause) => new DatabaseUnavailable({ reason: codeOf(cause) }),
  });
  return Effect.acquireRelease(open, (driver) => Effect.promise(() => driver.close())).pipe(
    Effect.map((driver) =>
      create(driver, config.busyTimeoutMs, migrations ?? MIGRATIONS[driver.dialect]),
    ),
  );
}
