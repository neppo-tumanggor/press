import { Database as Sqlite } from "bun:sqlite";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { databaseReady } from "@press/core";
import { afterEach, expect, test } from "vitest";
import { createPostgres, dropPostgres, postgresUrl } from "./test-db.ts";

const main = new URL("./main.ts", import.meta.url).pathname;
const roots: string[] = [];
const databases: string[] = [];
const running: { kill(signal?: NodeJS.Signals): void; exited: Promise<number> }[] = [];

afterEach(async () => {
  for (const child of running.splice(0)) {
    child.kill("SIGTERM");
    await Promise.race([child.exited, Bun.sleep(12_000)]);
    child.kill("SIGKILL");
  }
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
  for (const name of databases.splice(0)) await dropPostgres(name);
}, 20_000);

async function folder(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "press-cli-"));
  roots.push(root);
  return root;
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("no port"));
        return;
      }
      const { port } = address;
      server.close(() => resolve(port));
    });
  });
}

async function locksMigratesAndAnswers(url?: string): Promise<void> {
  const dataDir = await folder();
  const port = await freePort();
  const env: Record<string, string | undefined> = {
    ...process.env,
    PRESS_DATA_DIR: dataDir,
    PRESS_PORT: String(port),
  };
  if (url) env.PRESS_DATABASE_URL = url;
  else delete env.PRESS_DATABASE_URL;
  const manager = Bun.spawn([process.execPath, main], {
    env,
    stdout: "ignore",
    stderr: "ignore",
  });
  running.push(manager);
  const deadline = Date.now() + 15_000;
  let ready = false;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/_press/health`)).status === 200) {
        ready = true;
        break;
      }
    } catch (cause) {
      void cause;
    }
    await Bun.sleep(50);
  }
  expect(ready).toBe(true);
  const groups = (await Bun.file(join(dataDir, "press.children")).text()).trim().split(/\s+/);
  expect(groups).toHaveLength(2);
  const commands = await Promise.all(groups.map((pid) => Bun.file(`/proc/${pid}/cmdline`).text()));
  expect(commands.some((command) => command.includes("background.ts"))).toBe(true);
  expect(commands.some((command) => command.includes("web.ts"))).toBe(true);
  let names: string[];
  if (url) {
    const db = new Bun.SQL(url);
    names = (
      (await db.unsafe("SELECT name FROM migrations ORDER BY name")) as { name: string }[]
    ).map((row) => row.name);
    await db.close();
  } else {
    const db = new Sqlite(join(dataDir, "press.db"));
    names = db
      .query<{ name: string }, []>("SELECT name FROM migrations ORDER BY name")
      .all()
      .map((row) => row.name);
    db.close();
  }
  expect(names).toEqual([
    "0000_outbox",
    "0001_jobs-outbox",
    "0002_mail-settings",
    "0003_mail-send",
    "0004_mail-status",
    "0005_add-identity",
    url ? "0006_concerned_silverclaw" : "0006_stiff_tony_stark",
    "0007_add-two-factor",
  ]);
  const health = await fetch(`http://127.0.0.1:${port}/_press/health`);
  expect(health.status).toBe(200);
  expect(await health.text()).toBe("ready");

  manager.kill("SIGKILL");
  await manager.exited;
  const gone = Date.now() + 5_000;
  let stopped = false;
  while (Date.now() < gone) {
    try {
      await fetch(`http://127.0.0.1:${port}/_press/health`);
    } catch (cause) {
      void cause;
      stopped = true;
      break;
    }
    await Bun.sleep(50);
  }
  expect(stopped).toBe(true);
  const again = Bun.spawn([process.execPath, main], {
    env,
    stdout: "ignore",
    stderr: "ignore",
  });
  running.push(again);
  const restart = Date.now() + 15_000;
  let restarted = false;
  while (Date.now() < restart) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/_press/health`)).status === 200) {
        restarted = true;
        break;
      }
    } catch (cause) {
      void cause;
    }
    await Bun.sleep(50);
  }
  expect(restarted).toBe(true);
  const started = Date.now();
  again.kill("SIGTERM");
  await again.exited;
  expect(Date.now() - started).toBeLessThan(3_000);
}

test("locks, migrates once, and answers health", { timeout: 40_000 }, async () => {
  await locksMigratesAndAnswers();
});

test.skipIf(!postgresUrl)(
  "locks, migrates once, and answers health on PostgreSQL",
  { timeout: 40_000 },
  async () => {
    const created = await createPostgres();
    if (!created) return;
    databases.push(created.name);
    await locksMigratesAndAnswers(created.url);
  },
);

test("health is unavailable when the database cannot be read", async () => {
  const root = await folder();
  const asFile = join(root, "not-a-folder");
  await writeFile(asFile, "x");
  expect(await databaseReady({ PRESS_DATA_DIR: asFile })).toBe(false);
});
