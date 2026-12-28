import { Duration, Effect } from "effect";
import { openDatabase, readConfig } from "../../db/index.ts";
import { registerMailHandler } from "./mail-send.ts";
import { registerJob } from "./registry.ts";
import { loadSecret } from "./secret.ts";
import { recover, runWorker } from "./worker.ts";

/** Opens the database and runs the job loop until the signal is aborted. */
export async function startWorker(
  signal: AbortSignal,
  env: Record<string, string | undefined> = process.env,
): Promise<void> {
  if (env.PRESS_TEST_HOLD === "1") {
    registerJob("hold", {
      timeout: Duration.seconds(60),
      run: (_item, held) =>
        Effect.promise(
          () =>
            new Promise<void>((resolve) => {
              if (held.aborted) resolve();
              else held.addEventListener("abort", () => resolve(), { once: true });
            }),
        ),
    });
    registerJob("echo", {
      timeout: Duration.seconds(5),
      run: () => Effect.void,
    });
  }
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    const key = yield* loadSecret(config.dataDir, env);
    registerMailHandler(db, key);
    yield* recover(db);
    yield* runWorker(db, signal);
  }).pipe(Effect.scoped);
  await Effect.runPromise(program);
}
