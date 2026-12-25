import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { checkDataDir, checkPort, checkSystem, lockDataDir } from "../../launcher/checks.ts";
import { restartDelay } from "../../launcher/supervisor.ts";
import { tempDir } from "./helpers.ts";

describe("startup checks", () => {
  test("refuses an unsupported system", () => {
    expect(() => checkSystem("darwin", "arm64")).toThrow("64-bit Linux");
    expect(() => checkSystem("linux", "x64")).not.toThrow();
  });

  test("refuses a data folder that cannot be written", async () => {
    const file = join(tempDir(), "file");
    await Bun.write(file, "");
    expect(() => checkDataDir(join(file, "data"))).toThrow("Cannot write");
  });

  test("refuses a busy or impossible port", () => {
    const server = Bun.listen({ hostname: "0.0.0.0", port: 0, socket: { data() {} } });
    expect(() => checkPort(server.port ?? 0)).toThrow("cannot be used");
    server.stop(true);
    expect(() => checkPort(Number("abc"))).toThrow("whole number");
  });

  test("allows one owner of the data folder at a time", () => {
    const dir = tempDir();
    const unlock = lockDataDir(dir);
    expect(() => lockDataDir(dir)).toThrow("in use");
    unlock();
    lockDataDir(dir)();
  });
});

test("restart delays double up to 30 seconds", () => {
  expect([1, 2, 3, 4, 5, 6, 7].map((n) => restartDelay(n) / 1000)).toEqual([
    1, 2, 4, 8, 16, 30, 30,
  ]);
});
