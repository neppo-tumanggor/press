import { Database as Sqlite } from "bun:sqlite";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test } from "vitest";

const main = new URL("./main.ts", import.meta.url).pathname;
const web = new URL("./web.ts", import.meta.url).pathname;
const roots: string[] = [];
const databases: string[] = [];
const running: { kill(signal?: NodeJS.Signals): void; exited: Promise<number> }[] = [];
const POSTGRES = process.env.PRESS_TEST_POSTGRES_URL;

if (!POSTGRES && process.env.CI) throw new Error("PRESS_TEST_POSTGRES_URL is required in CI");

afterEach(async () => {
  for (const child of running.splice(0)) {
    child.kill("SIGTERM");
    await Promise.race([child.exited, Bun.sleep(12_000)]);
    child.kill("SIGKILL");
  }
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
  if (!POSTGRES) return;
  for (const name of databases.splice(0)) {
    const admin = new Bun.SQL(POSTGRES);
    await admin.unsafe(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await admin.close();
  }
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

function childEnv(env: Record<string, string | undefined>): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries(env)) {
    if (value !== undefined && !key.startsWith("VITEST")) next[key] = value;
  }
  return next;
}

function start(env: Record<string, string | undefined>, capture = false) {
  const child = Bun.spawn([process.execPath, main], {
    env: childEnv(env),
    stdout: capture ? "pipe" : "ignore",
    stderr: capture ? "pipe" : "ignore",
  });
  running.push(child);
  return child;
}

async function text(stream: ReadableStream<Uint8Array> | null | undefined): Promise<string> {
  return stream ? new Response(stream).text() : "";
}

async function waitReady(port: number): Promise<void> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/_press/health`)).status === 200) return;
    } catch (cause) {
      void cause;
    }
    await Bun.sleep(50);
  }
  throw new Error("health check did not become ready");
}

async function siteProcesses(dataDir: string): Promise<string[]> {
  const found: string[] = [];
  for (const pid of await Array.fromAsync(
    new Bun.Glob("[0-9]*").scan({ cwd: "/proc", onlyFiles: false }),
  )) {
    try {
      const environ = await Bun.file(`/proc/${pid}/environ`).text();
      if (!environ.split("\0").includes(`PRESS_DATA_DIR=${dataDir}`)) continue;
      const command = (await Bun.file(`/proc/${pid}/cmdline`).text()).replaceAll("\0", " ");
      if (
        command.includes("web.ts") ||
        command.includes("background.ts") ||
        command.includes("astro")
      ) {
        found.push(`${pid} ${command.trim()}`);
      }
    } catch (cause) {
      void cause;
    }
  }
  return found.sort();
}

async function migrationNames(dataDir: string, url?: string): Promise<string[]> {
  if (url) {
    const db = new Bun.SQL(url);
    const rows = (await db.unsafe("SELECT name FROM migrations ORDER BY name")) as {
      name: string;
    }[];
    await db.close();
    return rows.map((row) => row.name);
  }
  const db = new Sqlite(join(dataDir, "press.db"));
  const names = db
    .query<{ name: string }, []>("SELECT name FROM migrations ORDER BY name")
    .all()
    .map((row) => row.name);
  db.close();
  return names;
}

async function refuse(
  env: Record<string, string | undefined>,
  needle: string,
  dataDir: string,
): Promise<void> {
  const child = start(env, true);
  expect(await child.exited).not.toBe(0);
  const output = `${await text(child.stdout)}\n${await text(child.stderr)}`;
  expect(output).toContain(needle);
  expect(output).not.toContain("hunter2");
  expect(await siteProcesses(dataDir)).toEqual([]);
}

async function postgresUrl(): Promise<string | undefined> {
  if (!POSTGRES) return undefined;
  const name = `press_cli_${crypto.randomUUID().replaceAll("-", "")}`;
  const admin = new Bun.SQL(POSTGRES);
  await admin.unsafe(`CREATE DATABASE ${name}`);
  await admin.close();
  databases.push(name);
  const url = new URL(POSTGRES);
  url.pathname = `/${name}`;
  return url.href;
}

async function cases(url?: string): Promise<void> {
  const dataDir = await folder();
  const port = await freePort();
  const env: Record<string, string | undefined> = {
    ...process.env,
    PRESS_DATA_DIR: dataDir,
    PRESS_PORT: String(port),
  };
  if (url) env.PRESS_DATABASE_URL = url;
  else delete env.PRESS_DATABASE_URL;

  const first = start(env);
  await waitReady(port);
  const beforeNames = await migrationNames(dataDir, url);
  const beforeProcs = await siteProcesses(dataDir);
  expect(beforeProcs.length).toBeGreaterThan(0);
  const second = start(env, true);
  expect(await second.exited).not.toBe(0);
  const lockedOut = `${await text(second.stdout)}\n${await text(second.stderr)}`;
  expect(lockedOut).toContain("locked");
  expect(lockedOut).not.toContain("hunter2");
  expect(await migrationNames(dataDir, url)).toEqual(beforeNames);
  expect(await siteProcesses(dataDir)).toEqual(beforeProcs);
  expect((await fetch(`http://127.0.0.1:${port}/_press/health`)).status).toBe(200);
  first.kill("SIGTERM");
  await first.exited;

  const taken = createServer();
  await new Promise<void>((resolve, reject) => {
    taken.once("error", reject);
    taken.listen(port, "127.0.0.1", () => resolve());
  });
  await refuse(env, `Port ${port}`, dataDir);
  await new Promise<void>((resolve) => taken.close(() => resolve()));

  const asFile = join(await folder(), "not-a-folder");
  await writeFile(asFile, "x");
  await refuse(
    { ...env, PRESS_DATA_DIR: asFile, PRESS_PORT: String(await freePort()) },
    "cannot be written",
    asFile,
  );

  const badSettingsDir = await folder();
  await refuse(
    {
      ...env,
      PRESS_DATA_DIR: badSettingsDir,
      PRESS_PORT: String(await freePort()),
      PRESS_DATABASE_URL: "postgres://press:hunter2@localhost:not-a-port/press",
    },
    "PRESS_DATABASE_URL",
    badSettingsDir,
  );

  const newerDir = await folder();
  const newerPort = await freePort();
  const newer = {
    ...env,
    PRESS_DATA_DIR: newerDir,
    PRESS_PORT: String(newerPort),
  };
  const primed = start(newer);
  await waitReady(newerPort);
  primed.kill("SIGTERM");
  await primed.exited;
  if (url) {
    const db = new Bun.SQL(url);
    await db.unsafe("INSERT INTO migrations VALUES ('0009_later', 'x', NOW())");
    await db.close();
  } else {
    const db = new Sqlite(join(newerDir, "press.db"));
    db.run("INSERT INTO migrations VALUES ('0009_later', 'x', 1)");
    db.close();
  }
  await refuse(newer, "newer", newerDir);
  await expect(fetch(`http://127.0.0.1:${newerPort}/_press/health`)).rejects.toThrow();

  if (url) {
    const failedDir = await folder();
    await refuse(
      {
        ...env,
        PRESS_DATA_DIR: failedDir,
        PRESS_PORT: String(await freePort()),
        PRESS_DATABASE_URL: "postgres://press:hunter2@127.0.0.1:1/press",
      },
      "database",
      failedDir,
    );
  } else {
    const badDir = await folder();
    await writeFile(join(badDir, "press.db"), "not a database");
    await refuse(
      { ...env, PRESS_DATA_DIR: badDir, PRESS_PORT: String(await freePort()) },
      "database",
      badDir,
    );
  }
}

test("refuses a second manager, a used port, a bad folder, bad settings, and a newer database", {
  timeout: 90_000,
}, async () => {
  await cases();
});

test.skipIf(!POSTGRES)(
  "refuses the same start failures on PostgreSQL",
  { timeout: 90_000 },
  async () => {
    await cases(await postgresUrl());
  },
);

test("health returns 503 when the web process cannot read the database", {
  timeout: 25_000,
}, async () => {
  const port = await freePort();
  const child = Bun.spawn([process.execPath, web, String(port)], {
    env: childEnv({
      ...process.env,
      PRESS_DATABASE_URL: "postgres://press:press@127.0.0.1:1/press",
      ASTRO_TELEMETRY_DISABLED: "1",
    }),
    stdout: "ignore",
    stderr: "ignore",
  });
  running.push(child);
  const deadline = Date.now() + 15_000;
  let status = 0;
  let body = "";
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/_press/health`);
      status = response.status;
      body = await response.text();
      if (status === 503) break;
    } catch (cause) {
      void cause;
    }
    await Bun.sleep(50);
  }
  expect(status).toBe(503);
  expect(body).toBe("unavailable");
});
