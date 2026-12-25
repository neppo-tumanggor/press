import { Database as Sqlite } from "bun:sqlite";
import { statSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Effect, Exit } from "effect";
import { describe, expect, test } from "vitest";
import { isSupported } from "../data/postgres.ts";
import { InvalidConfig } from "../domain/errors.ts";
import { CREATE_ITEMS } from "../testing/items.ts";
import { withDatabase } from "../testing/targets.ts";
import { openDatabase, readConfig } from "./database.ts";

describe("opening a database", () => {
  test("creates a SQLite file that only its owner can read", async () => {
    const root = await mkdtemp(join(tmpdir(), "press-open-"));
    const dataDir = join(root, "data");
    const config = { dataDir, busyTimeoutMs: 5000 };
    // The side files appear with the first write.
    await withDatabase(config, () =>
      Effect.sync(() => {
        const other = new Sqlite(join(dataDir, "press.db"));
        other.run(CREATE_ITEMS);
        expect(statSync(dataDir).mode & 0o777).toBe(0o700);
        for (const file of ["press.db", "press.db-wal"]) {
          expect(statSync(join(dataDir, file)).mode & 0o777).toBe(0o600);
        }
        other.close();
      }),
    );
    await rm(root, { recursive: true });
  });

  test("fails for an unreachable PostgreSQL server without showing the password", async () => {
    const config = {
      dataDir: "data",
      url: "postgres://press:hunter2@127.0.0.1:1/press",
      busyTimeoutMs: 1000,
    };
    const error = await Effect.runPromise(Effect.scoped(openDatabase(config)).pipe(Effect.flip));
    expect(error._tag).toBe("DatabaseUnavailable");
    expect(`${error.message} ${JSON.stringify(error)}`).not.toContain("hunter2");
  });

  test("supports PostgreSQL 15 and newer only", () => {
    expect([140012, 150000, 170004].map(isSupported)).toEqual([false, true, true]);
  });

  test("refuses a wrong setting", async () => {
    const exit = await Effect.runPromiseExit(readConfig({ PRESS_DATABASE_URL: "nonsense" }));
    expect(exit).toEqual(Exit.fail(new InvalidConfig({ settings: ["PRESS_DATABASE_URL"] })));
  });
});
