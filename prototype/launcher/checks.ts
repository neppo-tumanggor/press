import { Database } from "bun:sqlite";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { UserError } from "./errors.ts";

export function checkSystem(platform: string = process.platform, arch: string = process.arch) {
  if (platform !== "linux" || arch !== "x64") {
    throw new UserError(
      `This program runs on 64-bit Linux (x64) only, not ${platform} ${arch}. Use an x64 Linux server.`,
    );
  }
}

export function checkDataDir(dataDir: string) {
  try {
    mkdirSync(dataDir, { recursive: true });
    const probe = join(dataDir, `.write-test-${process.pid}`);
    writeFileSync(probe, "");
    rmSync(probe);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code ?? "unknown error";
    throw new UserError(
      `Cannot write to the data folder ${dataDir} (${code}). Choose another with --data, or fix its permissions.`,
    );
  }
}

export function checkPort(port: number) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new UserError("The port must be a whole number from 1 to 65535.");
  }
  try {
    Bun.listen({ hostname: "0.0.0.0", port, socket: { data() {} } }).stop(true);
  } catch {
    throw new UserError(
      `Port ${port} cannot be used. Another program may be using it; choose another with --port.`,
    );
  }
}

/**
 * Holds an exclusive SQLite lock for as long as the process lives. The system releases it
 * even if the process is killed, so no stale lock file can block the next start.
 */
export function lockDataDir(dataDir: string): () => void {
  const lock = new Database(join(dataDir, "press.lock"), { create: true });
  try {
    lock.run("BEGIN EXCLUSIVE");
  } catch {
    lock.close();
    throw new UserError(
      `The data folder ${dataDir} is in use by another Press. Stop it first, or use another --data folder.`,
    );
  }
  return () => lock.close();
}
