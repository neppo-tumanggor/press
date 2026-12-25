import { describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Glob } from "bun";
import * as fc from "fast-check";
import { extractRuntime, runtimeDir } from "../../launcher/runtime.ts";
import { tempDir } from "./helpers.ts";

const files = Object.fromEntries(
  Array.from({ length: 8 }, (_, i) => [
    `folder-${i % 3}/file-${i}.txt`,
    `content ${i}`.repeat(i + 1),
  ]),
);
const archive = await new Bun.Archive(files, { compress: "gzip" }).bytes();

async function contents(dir: string) {
  const names = await Array.fromAsync(new Glob("**/*").scan({ cwd: dir, dot: true }));
  return Object.fromEntries(
    await Promise.all(names.map(async (name) => [name, await Bun.file(join(dir, name)).text()])),
  );
}

describe("extractRuntime", () => {
  // P1: wherever the first run stops, running again gives the contents of the archive.
  test("P1: recovers from an interruption at any file", async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 8 }), async (stopAt) => {
        const data = tempDir();
        const stop = (count: number) => {
          if (count === stopAt) throw new Error("stopped");
        };
        await expect(extractRuntime(archive, data, "abc", stop)).rejects.toThrow("stopped");
        expect(existsSync(runtimeDir(data, "abc"))).toBe(false);
        expect(await contents(await extractRuntime(archive, data, "abc"))).toEqual(files);
      }),
      { numRuns: 20 },
    );
  });

  // Process ids repeat, above all in containers.
  test("does not mix in a leftover that carries the current process id", async () => {
    const data = tempDir();
    const leftover = join(data, "runtime", `.tmp-${process.pid}`);
    mkdirSync(leftover, { recursive: true });
    writeFileSync(join(leftover, "stale.js"), "from an older version");
    expect(await contents(await extractRuntime(archive, data, "abc"))).toEqual(files);
  });

  test("removes the half-written folder of a process that was killed", async () => {
    const data = tempDir();
    mkdirSync(join(data, "runtime", ".tmp-999999999"), { recursive: true });
    await extractRuntime(archive, data, "abc");
    expect(readdirSync(join(data, "runtime"))).toEqual(["abc"]);
  });
});
