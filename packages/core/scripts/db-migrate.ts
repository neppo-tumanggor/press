// Brings the configured database up to date.
import { Effect } from "effect";
import { openDatabase, readConfig } from "../src/db/index.ts";

const program = Effect.gen(function* () {
  const config = yield* readConfig(process.env);
  const db = yield* openDatabase(config);
  return yield* db.migrate();
});

const applied = await Effect.runPromise(
  Effect.scoped(program).pipe(
    Effect.catch((error) =>
      Effect.sync(() => {
        console.error(error.message);
        process.exit(1);
      }),
    ),
  ),
);
console.log(applied.length > 0 ? `Applied: ${applied.join(", ")}` : "Nothing to apply.");
