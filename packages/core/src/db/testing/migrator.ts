// Migrates once and says what it applied. Run as a separate process by the tests.
import { Effect } from "effect";
import { openDatabase } from "../app/database.ts";

const config = JSON.parse(process.argv[2] ?? "") as Parameters<typeof openDatabase>[0];
const migrations = JSON.parse(process.argv[3] ?? "") as Parameters<typeof openDatabase>[1];

const applied = await Effect.runPromise(
  Effect.scoped(Effect.flatMap(openDatabase(config, migrations), (db) => db.migrate())),
);
process.stdout.write(JSON.stringify(applied));
