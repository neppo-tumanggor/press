// Web child: die with the manager, and pass a stop signal on to Astro.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { dieWithParent } from "./die-with-parent.ts";

dieWithParent();

const port = process.argv[2] ?? "3000";
const webRoot = join(dirname(fileURLToPath(import.meta.url)), "../../web");
const astro = Bun.spawn(
  [
    process.execPath,
    "--bun",
    "astro",
    "dev",
    "--host",
    "127.0.0.1",
    "--port",
    port,
    "--ignore-lock",
  ],
  {
    cwd: webRoot,
    env: { ...process.env, ASTRO_TELEMETRY_DISABLED: "1" },
    stdout: "inherit",
    stderr: "inherit",
  },
);

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => astro.kill(signal));
}

process.exit(await astro.exited);
