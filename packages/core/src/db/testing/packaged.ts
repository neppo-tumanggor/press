// The smallest program that migrates. The tests pack it into one file and run that elsewhere.
import { Effect } from "effect";
import { openDatabase, readConfig } from "../index.ts";

const applied = await Effect.runPromise(
  Effect.scoped(
    Effect.gen(function* () {
      const db = yield* openDatabase(yield* readConfig(process.env));
      return yield* db.migrate();
    }),
  ),
);
process.stdout.write(JSON.stringify(applied));
