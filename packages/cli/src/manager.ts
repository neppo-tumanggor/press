import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { log, migrateSite } from "@press/core";
import { parseServerConfig } from "./domain/config.ts";
import { lockDataDir } from "./lock.ts";
import { portFree } from "./port.ts";

const here = dirname(fileURLToPath(import.meta.url));
const background = join(here, "background.ts");
const web = join(here, "web.ts");

export interface Child {
  pid: number;
  kill(signal?: NodeJS.Signals | number): void;
  exited: Promise<number>;
}

/** Starts Press. Returns the exit code. Messages name the problem and never include a password. */
export async function runManager(
  env: Record<string, string | undefined> = process.env,
): Promise<number> {
  const parsed = parseServerConfig(env);
  if ("invalid" in parsed) {
    fail(`Invalid setting: ${parsed.invalid.join(", ")}`);
    return 1;
  }
  const { database, port, webProcesses } = parsed.config;
  const locked = lockDataDir(database.dataDir);
  if ("error" in locked) {
    fail(locked.error);
    return 1;
  }

  const migrated = await migrateSite(env);
  if (migrated) {
    locked.release();
    fail(migrated);
    return 1;
  }

  for (let i = 0; i < webProcesses; i++) {
    const next = port + i;
    if (!(await portFree(next))) {
      locked.release();
      fail(`Port ${next} is already in use`);
      return 1;
    }
  }

  const children: Child[] = [];
  const groupFile = `${database.dataDir}/press.children`;
  await Bun.write(groupFile, "");
  const watchdog = Bun.spawn(
    [process.execPath, join(here, "watchdog.ts"), String(process.pid), groupFile],
    { detached: true, stdout: "ignore", stderr: "ignore" },
  );
  const stop = () => halt(children);
  process.on("SIGTERM", () => {
    void stop();
  });
  process.on("SIGINT", () => {
    void stop();
  });

  try {
    children.push(spawnBackground(env));
    for (let i = 0; i < webProcesses; i++) children.push(spawnWeb(env, port + i));
    await Bun.write(groupFile, `${children.map((child) => child.pid).join(" ")}\n`);
    for (let i = 0; i < webProcesses; i++) {
      const ready = await waitHealth(port + i);
      if (!ready) {
        await halt(children);
        fail("The web process did not become ready");
        return 1;
      }
    }
    log("info", { event: "ready", web: webProcesses, background: 1 });
    const code = await Promise.race(children.map((child) => child.exited));
    await halt(children);
    return code === 0 ? 1 : code;
  } finally {
    watchdog.kill("SIGKILL");
    await Bun.write(groupFile, "");
    locked.release();
  }
}

async function halt(children: Child[]): Promise<void> {
  for (const child of children) killGroup(child.pid, "SIGTERM");
  if (await waitGroups(children, 10_000)) return;
  for (const child of children) killGroup(child.pid, "SIGKILL");
  await waitGroups(children, 1_000);
}

async function waitGroups(children: Child[], ms: number): Promise<boolean> {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (children.every((child) => !groupAlive(child.pid))) return true;
    await Bun.sleep(50);
  }
  return children.every((child) => !groupAlive(child.pid));
}

function groupAlive(pid: number): boolean {
  try {
    process.kill(-pid, 0);
    return true;
  } catch (cause) {
    void cause;
    return false;
  }
}

function killGroup(pid: number, signal: NodeJS.Signals): void {
  try {
    process.kill(-pid, signal);
  } catch (cause) {
    void cause;
    try {
      process.kill(pid, signal);
    } catch (error) {
      void error;
    }
  }
}

function spawnBackground(env: Record<string, string | undefined>): Child {
  return wrap(
    Bun.spawn([process.execPath, background], {
      env: childEnv(env),
      stdout: "inherit",
      stderr: "inherit",
      detached: true,
    }),
  );
}

function spawnWeb(env: Record<string, string | undefined>, port: number): Child {
  return wrap(
    Bun.spawn([process.execPath, web, String(port)], {
      env: childEnv(env),
      stdout: "inherit",
      stderr: "inherit",
      detached: true,
    }),
  );
}

function childEnv(env: Record<string, string | undefined>): Record<string, string> {
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries(env)) {
    // Vite treats VITEST as a unit-test run and then skips Astro middleware.
    if (value !== undefined && !key.startsWith("VITEST")) next[key] = value;
  }
  return next;
}

function wrap(proc: ReturnType<typeof Bun.spawn>): Child {
  return {
    pid: proc.pid,
    kill: (signal) => proc.kill(signal),
    exited: proc.exited,
  };
}

async function waitHealth(port: number): Promise<boolean> {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/_press/health`);
      if (response.status === 200) return true;
    } catch (cause) {
      void cause;
    }
    await Bun.sleep(50);
  }
  return false;
}

function fail(message: string): void {
  process.stderr.write(`${message}\n`);
}
