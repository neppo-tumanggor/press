// Stores rows one command at a time and reports each one that was confirmed, until it is killed.
import { Effect } from "effect";
import { openDatabase } from "../app/database.ts";
import { itemsFor } from "./items.ts";

const config = JSON.parse(process.argv[2] ?? "") as Parameters<typeof openDatabase>[0];
const prefix = process.argv[3] ?? "";

await Effect.runPromise(
  Effect.scoped(
    Effect.gen(function* () {
      const db = yield* openDatabase(config);
      const items = itemsFor(db.dialect);
      for (let n = 0; ; n++) {
        const name = `${prefix}-${n}`;
        yield* db.transaction((tx) => tx.query((q) => q.insert(items).values({ name, count: n })));
        yield* Effect.sync(() => process.stdout.write(`${name}\n`));
      }
    }),
  ),
);
