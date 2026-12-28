import { Database as Sqlite } from "bun:sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";

const main = new URL("./main.ts", import.meta.url).pathname;
const roots: string[] = [];
const running: { kill(signal?: NodeJS.Signals): void; exited: Promise<number> }[] = [];

afterEach(async () => {
  for (const child of running.splice(0)) {
    child.kill("SIGTERM");
    await Promise.race([child.exited, Bun.sleep(12_000)]);
    child.kill("SIGKILL");
  }
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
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

function portFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = createServer();
    server.once("error", () => resolve(false));
    server.listen(port, "127.0.0.1", () => {
      server.close(() => resolve(true));
    });
  });
}

async function freePair(): Promise<number> {
  for (let i = 0; i < 20; i++) {
    const port = await freePort();
    if (port < 65535 && (await portFree(port + 1))) return port;
  }
  throw new Error("no free port pair");
}

function start(env: Record<string, string | undefined>) {
  const child = Bun.spawn([process.execPath, main], {
    env,
    stdout: "ignore",
    stderr: "ignore",
  });
  running.push(child);
  return child;
}

async function waitHealth(port: number, ms = 15_000): Promise<void> {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/_press/health`)).status === 200) return;
    } catch (cause) {
      void cause;
    }
    await Bun.sleep(50);
  }
  throw new Error(`health check on ${port} did not become ready`);
}

async function groupPid(dataDir: string, needle: string): Promise<number> {
  const groups = (await Bun.file(join(dataDir, "press.children")).text()).trim().split(/\s+/);
  for (const pid of groups) {
    const command = await Bun.file(`/proc/${pid}/cmdline`).text();
    if (command.includes(needle)) return Number(pid);
  }
  throw new Error(`no process for ${needle}`);
}

async function groupPids(dataDir: string, needle: string): Promise<number[]> {
  const groups = (await Bun.file(join(dataDir, "press.children")).text()).trim().split(/\s+/);
  const found: number[] = [];
  for (const pid of groups) {
    const command = await Bun.file(`/proc/${pid}/cmdline`).text();
    if (command.includes(needle)) found.push(Number(pid));
  }
  return found;
}

function siteEnv(dataDir: string, port: number, extra: Record<string, string> = {}) {
  const env: Record<string, string | undefined> = {
    ...process.env,
    PRESS_DATA_DIR: dataDir,
    PRESS_PORT: String(port),
    ...extra,
  };
  delete env.PRESS_DATABASE_URL;
  return env;
}

test("PRESS_WEB_PROCESSES=2 starts two web processes and one background process", {
  timeout: 40_000,
}, async () => {
  const dataDir = await folder();
  const port = await freePair();
  start(siteEnv(dataDir, port, { PRESS_WEB_PROCESSES: "2" }));
  await waitHealth(port);
  await waitHealth(port + 1);
  expect(await groupPids(dataDir, "web.ts")).toHaveLength(2);
  expect(await groupPids(dataDir, "background.ts")).toHaveLength(1);
});

test("a dead background or web process is started again within 5 seconds", {
  timeout: 40_000,
}, async () => {
  const dataDir = await folder();
  const port = await freePort();
  const manager = start(siteEnv(dataDir, port, { PRESS_TEST_HOLD: "1" }));
  await waitHealth(port);

  const background = await groupPid(dataDir, "background.ts");
  process.kill(-background, "SIGKILL");
  const backgroundDeadline = Date.now() + 5_000;
  let backgroundBack = false;
  while (Date.now() < backgroundDeadline) {
    expect((await fetch(`http://127.0.0.1:${port}/_press/health`)).status).toBe(200);
    try {
      const next = await groupPid(dataDir, "background.ts");
      if (next !== background) {
        backgroundBack = true;
        break;
      }
    } catch (cause) {
      void cause;
    }
    await Bun.sleep(50);
  }
  expect(backgroundBack).toBe(true);

  const web = await groupPid(dataDir, "web.ts");
  const held = await groupPid(dataDir, "background.ts");
  process.kill(-web, "SIGKILL");
  await waitHealth(port, 5_000);
  expect(await groupPid(dataDir, "background.ts")).toBe(held);

  const db = new Sqlite(join(dataDir, "press.db"));
  const now = Date.now();
  db.run(
    "INSERT INTO jobs (id, type, status, payload, attempts, run_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ["echo-1", "echo", "pending", "{}", 0, now, now],
  );
  const wrapper = await groupPid(dataDir, "web.ts");
  process.kill(wrapper, "SIGKILL");
  const doneBy = Date.now() + 5_000;
  let echoed = false;
  while (Date.now() < doneBy) {
    const row = db
      .query<{ status: string }, []>("SELECT status FROM jobs WHERE id = 'echo-1'")
      .get();
    if (row?.status === "done") {
      echoed = true;
      break;
    }
    await Bun.sleep(50);
  }
  expect(echoed).toBe(true);
  await waitHealth(port, 5_000);
  db.close();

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
});

test("a stop runs the web shutdown hook, finishes within 10 seconds, and returns a held job", {
  timeout: 40_000,
}, async () => {
  const dataDir = await folder();
  const port = await freePort();
  const mark = join(dataDir, "shutdown.mark");
  const manager = start(
    siteEnv(dataDir, port, { PRESS_TEST_HOLD: "1", PRESS_SHUTDOWN_MARK: mark }),
  );
  await waitHealth(port);

  const db = new Sqlite(join(dataDir, "press.db"));
  const now = Date.now();
  db.run(
    "INSERT INTO jobs (id, type, status, payload, attempts, run_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ["hold-1", "hold", "pending", "{}", 0, now, now],
  );
  const claimed = Date.now() + 5_000;
  let runningJob = false;
  while (Date.now() < claimed) {
    const row = db
      .query<{ status: string; attempts: number }, []>(
        "SELECT status, attempts FROM jobs WHERE id = 'hold-1'",
      )
      .get();
    if (row?.status === "running") {
      runningJob = true;
      expect(row.attempts).toBe(0);
      break;
    }
    await Bun.sleep(50);
  }
  expect(runningJob).toBe(true);

  const started = Date.now();
  manager.kill("SIGTERM");
  await manager.exited;
  expect(Date.now() - started).toBeLessThan(10_000);
  expect(await Bun.file(mark).text()).toBe("stopped");
  const row = db
    .query<{ status: string; attempts: number }, []>(
      "SELECT status, attempts FROM jobs WHERE id = 'hold-1'",
    )
    .get();
  db.close();
  expect(row).toEqual({ status: "pending", attempts: 0 });
});
