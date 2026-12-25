// A forced stop may not lose a confirmed command. This does not stand in for a power cut.

import { Effect } from "effect";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { CREATE_ITEMS, itemsFor } from "../testing/items.ts";
import { TARGETS, type Target, withDatabase } from "../testing/targets.ts";

const writer = new URL("../testing/writer.ts", import.meta.url).pathname;
const KILLS = 100;

describe.each(TARGETS)("forced stops on $name", ({ create }) => {
  let target: Target;
  beforeAll(async () => {
    target = await create();
    await target.sql(CREATE_ITEMS);
  });
  afterAll(() => target.remove());

  test("keeps every confirmed command", { timeout: 120_000 }, async () => {
    const confirmed: string[] = [];
    for (let kill = 0; kill < KILLS; kill++) {
      const child = Bun.spawn(
        [process.execPath, writer, JSON.stringify(target.config), `run${kill}`],
        { stdout: "pipe", stderr: "inherit" },
      );
      const reader = child.stdout.getReader();
      const first = await reader.read();
      await Bun.sleep(Math.random() * 10);
      child.kill("SIGKILL");
      let output = new TextDecoder().decode(first.value);
      for (let next = await reader.read(); !next.done; next = await reader.read()) {
        output += new TextDecoder().decode(next.value);
      }
      await child.exited;
      // The part after the last newline may be cut off.
      confirmed.push(...output.split("\n").slice(0, -1));
    }
    expect(confirmed.length).toBeGreaterThanOrEqual(KILLS);

    const stored = await withDatabase(target.config, (db) =>
      db
        .read((q) => q.select().from(itemsFor(db.dialect)).limit(1_000_000))
        .pipe(Effect.map((rows) => new Set(rows.map((row) => row.name)))),
    );
    expect(confirmed.filter((name) => !stored.has(name))).toEqual([]);
  });
});
