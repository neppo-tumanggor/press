import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tempDir } from "../unit/helpers.ts";

export const BINARY = join(import.meta.dir, "..", "..", "dist", "press");

export function freePort() {
  const server = Bun.listen({ hostname: "0.0.0.0", port: 0, socket: { data() {} } });
  const port = server.port as number;
  server.stop(true);
  return port;
}

export async function until<T>(
  check: () => T | Promise<T>,
  timeout = 20_000,
): Promise<NonNullable<T>> {
  const end = Date.now() + timeout;
  while (true) {
    const value = await Promise.resolve()
      .then(check)
      .catch(() => undefined);
    if (value) return value;
    if (Date.now() > end) throw new Error("Timed out waiting.");
    await Bun.sleep(50);
  }
}

export async function startPress(data = tempDir(), port = freePort()) {
  const startedAt = Date.now();
  const child = Bun.spawn([BINARY, "--data", data, "--port", String(port)], {
    stdout: "pipe",
    stderr: "inherit",
  });
  const reader = child.stdout.getReader();
  let output = "";
  while (!output.includes("Press is running")) {
    const { value, done } = await reader.read();
    if (done) throw new Error("Press stopped during startup.");
    output += new TextDecoder().decode(value);
  }
  const stop = async () => {
    child.kill("SIGTERM");
    await child.exited;
  };
  const url = `http://127.0.0.1:${port}`;
  return { child, data, port, url, stop, startupMs: Date.now() - startedAt };
}

export async function press(...args: string[]) {
  const child = Bun.spawn([BINARY, ...args], { stdout: "pipe", stderr: "pipe" });
  const [out, error, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return { out, error, code };
}

/** Process id of the "web" or "worker" child that belongs to one Press. */
export function childPid(parent: number, script: "web" | "worker"): number | undefined {
  for (const name of readdirSync("/proc")) {
    if (!/^\d+$/.test(name)) continue;
    try {
      const status = readFileSync(`/proc/${name}/status`, "utf8");
      const command = readFileSync(`/proc/${name}/cmdline`, "utf8");
      if (status.includes(`PPid:\t${parent}\n`) && command.includes(`${script}.js`)) {
        return Number(name);
      }
    } catch {
      // The process ended while it was being read.
    }
  }
  return undefined;
}
