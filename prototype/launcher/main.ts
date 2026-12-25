import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import archivePath from "../build/runtime.tar.gz" with { type: "file" };
import { openDatabase } from "../db/client.ts";
import { addImage, setContent } from "../db/content.ts";
import { prepareDatabase } from "../db/setup.ts";
import { checkDataDir, checkPort, checkSystem, lockDataDir } from "./checks.ts";
import { UserError } from "./errors.ts";
import { extractRuntime, removeOldRuntimes, runtimeDir } from "./runtime.ts";
import { supervise } from "./supervisor.ts";

const USAGE = `Usage:
  press [--data <folder>] [--port <number>]
  press set-content <title> <text> [--data <folder>]
  press add-image <file> [--data <folder>]`;

/** Unpacking runs in its own short-lived process so its memory is given back afterwards. */
async function ensureRuntime(dataDir: string) {
  const child = Bun.spawn([process.execPath], {
    env: { ...process.env, PRESS_EXTRACT_TO: dataDir },
    stdio: ["ignore", "inherit", "inherit"],
  });
  if ((await child.exited) !== 0) throw new UserError("Press could not prepare its files.");
  return runtimeDir(dataDir, PRESS_RUNTIME_HASH);
}

async function serve(dataDir: string, port: number) {
  const unlock = lockDataDir(dataDir);
  checkPort(port);
  const runtime = await ensureRuntime(dataDir);
  removeOldRuntimes(dataDir, PRESS_RUNTIME_HASH);
  const db = openDatabase(dataDir);
  prepareDatabase(db, join(runtime, "migrations"));
  db.$client.close();

  // The compiled program doubles as the Bun runtime for its own child processes.
  const env = {
    ...process.env,
    BUN_BE_BUN: "1",
    NODE_ENV: "production",
    PRESS_DATA: dataDir,
    PRESS_PARENT: String(process.pid),
    PRESS_SERVER_ENTRY: join(runtime, "site", "server", "entry.mjs"),
    ASTRO_NODE_LOGGING: "disabled",
    HOST: "0.0.0.0",
    PORT: String(port),
  };
  // glibc otherwise keeps the large buffers of finished images: in a run of 25 images this
  // lowered the background process's peak from about 260 MB to about 150 MB.
  const workerEnv = { ...env, MALLOC_ARENA_MAX: "2", MALLOC_MMAP_THRESHOLD_: "131072" };
  const start = (script: string, childEnv: Record<string, string | undefined>) => () =>
    Bun.spawn([process.execPath, "--smol", join(runtime, script)], {
      cwd: runtime,
      env: childEnv,
      stdio: ["ignore", "inherit", "inherit"],
    });
  const children = [
    supervise("web", start("web.js", env)),
    supervise("worker", start("worker.js", workerEnv)),
  ];

  const shutdown = async () => {
    await Promise.all(children.map((child) => child.stop()));
    unlock();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  const health = `http://127.0.0.1:${port}/_press/health`;
  while (
    !(await fetch(health).then(
      (response) => response.ok,
      () => false,
    ))
  ) {
    await Bun.sleep(200);
  }
  console.log(`Press is running at http://localhost:${port}`);
}

async function main() {
  checkSystem();
  const extractTo = process.env.PRESS_EXTRACT_TO;
  if (extractTo) {
    const archive = await Bun.file(archivePath).arrayBuffer();
    await extractRuntime(archive, extractTo, PRESS_RUNTIME_HASH);
    return;
  }

  const { values, positionals } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      data: { type: "string", default: "./data" },
      port: { type: "string", default: "3000" },
      help: { type: "boolean" },
    },
    allowPositionals: true,
  });
  if (values.help) return console.log(USAGE);
  const dataDir = resolve(values.data);
  checkDataDir(dataDir);

  const [command, ...rest] = positionals;
  if (!command) return serve(dataDir, Number(values.port));

  const [first, second] = rest;
  const valid =
    (command === "set-content" && first !== undefined && second !== undefined) ||
    (command === "add-image" && first !== undefined);
  if (!valid || first === undefined) throw new UserError(USAGE);
  if (command === "add-image" && !(await Bun.file(first).exists())) {
    throw new UserError(`File not found: ${first}`);
  }
  const runtime = await ensureRuntime(dataDir);
  const db = openDatabase(dataDir);
  prepareDatabase(db, join(runtime, "migrations"));
  if (command === "set-content") setContent(db, first, second ?? "");
  else console.log(`Queued image ${addImage(db, dataDir, first)}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof UserError ? `press: ${error.message}` : error);
  process.exit(1);
});
