import { Effect } from "effect";
import { openDatabase, readConfig } from "../../db/index.ts";
import { recover, runWorker } from "./worker.ts";

/** Opens the database and runs the job loop until the signal is aborted. */
export async function startWorker(
  signal: AbortSignal,
  env: Record<string, string | undefined> = process.env,
): Promise<void> {
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    yield* recover(db);
    yield* runWorker(db, signal);
  }).pipe(Effect.scoped);
  await Effect.runPromise(program);
}
