import { Effect } from "effect";
import { openDatabase, readConfig } from "./database.ts";
import { listOutbox } from "./outbox.ts";

/** Applies migrations. Returns an error message, or undefined when the database is ready. */
export async function migrateSite(
  env: Record<string, string | undefined> = process.env,
): Promise<string | undefined> {
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    yield* db.migrate();
  }).pipe(Effect.scoped);
  const exit = await Effect.runPromiseExit(program);
  if (exit._tag === "Success") return undefined;
  const reason = exit.cause.reasons[0];
  const error = reason && reason._tag === "Fail" ? reason.error : undefined;
  if (error && typeof error === "object" && "message" in error) return String(error.message);
  return "The database cannot be used";
}

/** True when this process can read the site database. Never throws, and never returns a secret. */
export async function databaseReady(
  env: Record<string, string | undefined> = process.env,
): Promise<boolean> {
  const check = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    yield* listOutbox(db, 1);
    return true;
  }).pipe(
    Effect.scoped,
    Effect.catch(() => Effect.succeed(false)),
  );
  return Effect.runPromise(check);
}
