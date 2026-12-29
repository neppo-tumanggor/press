import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { log, migrateSite, prepareSetupCode } from "@press/core";
import { nextRestartDelay } from "./domain/backoff.ts";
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

interface Slot {
  role: "background" | "web";
  port?: number;
  child: Child;
  startedAt: number;
  delayMs?: number;
  exited: boolean;
  diedAt?: number;
  restartAt?: number;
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

  const setup = await prepareSetupCode(env);
  if ("error" in setup) {
    locked.release();
    fail(setup.error);
    return 1;
  }
  if (setup.needed && setup.code) {
    process.stdout.write(
      `Press setup code: ${setup.code}\nOpen http://127.0.0.1:${port}/_press/setup to create the first admin account.\n`,
    );
  }

  const slots: Slot[] = [];
  const groupFile = `${database.dataDir}/press.children`;
  await Bun.write(groupFile, "");
  const watchdog = Bun.spawn(
    [process.execPath, join(here, "watchdog.ts"), String(process.pid), groupFile],
    { detached: true, stdout: "ignore", stderr: "ignore" },
  );
  let stopping = false;
  const stop = () => {
    stopping = true;
    return halt(slots.map((slot) => slot.child));
  };
  process.on("SIGTERM", () => {
    void stop();
  });
  process.on("SIGINT", () => {
    void stop();
  });

  try {
    slots.push(watch(slot("background", spawnBackground(env))));
    for (let i = 0; i < webProcesses; i++) {
      slots.push(watch(slot("web", spawnWeb(env, port + i), port + i)));
    }
    await writeGroups(groupFile, slots);
    for (const current of slots) {
      if (current.role !== "web" || current.port === undefined) continue;
      if (!(await waitHealth(current.port, () => stopping))) {
        stopping = true;
        await halt(slots.map((item) => item.child));
        fail("The web process did not become ready");
        return 1;
      }
    }
    log("info", { event: "ready", web: webProcesses, background: 1 });
    while (!stopping) {
      const live = slots.filter((current) => !current.exited);
      const nextRestart = Math.min(
        ...slots.flatMap((current) => (current.restartAt === undefined ? [] : [current.restartAt])),
      );
      const waits: Promise<unknown>[] = live.map((current) => current.child.exited);
      const untilRestart = Number.isFinite(nextRestart)
        ? Math.max(0, nextRestart - Date.now())
        : 50;
      waits.push(Bun.sleep(Math.min(50, untilRestart)));
      await Promise.race(waits);
      await Bun.sleep(0);
      if (stopping) break;
      for (const dead of slots.filter(
        (current) => current.exited && current.restartAt === undefined,
      )) {
        dead.diedAt ??= Date.now();
        killGroup(dead.child.pid, "SIGKILL");
        if (!(await waitGroups([dead.child], 1_000))) {
          killGroup(dead.child.pid, "SIGKILL");
          await waitGroups([dead.child], 1_000);
        }
        if (stopping) break;
        const lived = (dead.diedAt ?? Date.now()) - dead.startedAt;
        const delay = nextRestartDelay(dead.delayMs, lived);
        dead.delayMs = delay;
        dead.restartAt = Date.now() + delay;
        log("warn", { event: "restart", role: dead.role, delayMs: delay });
      }
      for (const due of slots.filter(
        (current) => current.restartAt !== undefined && current.restartAt <= Date.now(),
      )) {
        if (stopping) break;
        if (groupAlive(due.child.pid)) {
          killGroup(due.child.pid, "SIGKILL");
          continue;
        }
        due.child =
          due.role === "background" ? spawnBackground(env) : spawnWeb(env, due.port ?? port);
        due.startedAt = Date.now();
        due.restartAt = undefined;
        due.diedAt = undefined;
        watch(due);
        if (due.role === "web" && due.port !== undefined) {
          const pid = due.child.pid;
          const readyPort = due.port;
          void waitHealth(readyPort, () => stopping).then((ready) => {
            if (!ready && !stopping && due.child.pid === pid) killGroup(pid, "SIGTERM");
          });
        }
      }
      await writeGroups(groupFile, slots);
    }
    await halt(slots.map((item) => item.child));
    return stopping ? 0 : 1;
  } finally {
    watchdog.kill("SIGKILL");
    await Bun.write(groupFile, "");
    locked.release();
  }
}

function slot(role: Slot["role"], child: Child, port?: number): Slot {
  return { role, port, child, startedAt: Date.now(), exited: false };
}

function watch(current: Slot): Slot {
  const child = current.child;
  current.exited = false;
  current.diedAt = undefined;
  void child.exited.then(() => {
    if (current.child === child) {
      current.exited = true;
      current.diedAt = Date.now();
    }
  });
  return current;
}

async function writeGroups(path: string, slots: Slot[]): Promise<void> {
  await Bun.write(path, `${slots.map((item) => item.child.pid).join(" ")}\n`);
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

async function waitHealth(port: number, stopped: () => boolean = () => false): Promise<boolean> {
  const deadline = Date.now() + 15_000;
  while (!stopped() && Date.now() < deadline) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/_press/health`, {
        signal: AbortSignal.timeout(500),
      });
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
