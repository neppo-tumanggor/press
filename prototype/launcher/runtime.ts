import { existsSync, readdirSync, rmSync } from "node:fs";
import { mkdir, open, rename } from "node:fs/promises";
import { dirname, isAbsolute, join, normalize } from "node:path";
import { UserError } from "./errors.ts";

export function runtimeDir(dataDir: string, hash: string) {
  return join(dataDir, "runtime", hash);
}

function isAlive(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Removes folders left behind by an extraction that was interrupted. */
function removeLeftovers(root: string) {
  for (const name of readdirSync(root)) {
    const pid = /^\.tmp-(\d+)(-|$)/.exec(name)?.[1];
    if (pid && !isAlive(Number(pid))) rmSync(join(root, name), { recursive: true, force: true });
  }
}

/**
 * Unpacks the archive into a temporary folder and renames it when every file is on disk,
 * so a folder with the final name is always complete.
 */
export async function extractRuntime(
  archive: ArrayBuffer | Uint8Array<ArrayBuffer>,
  dataDir: string,
  hash: string,
  onFile?: (count: number) => void,
) {
  const target = runtimeDir(dataDir, hash);
  const root = dirname(target);
  await mkdir(root, { recursive: true });
  removeLeftovers(root);
  if (existsSync(target)) return target;

  // Never a name used before: process ids repeat, and a leftover must not be mixed in.
  const partial = join(root, `.tmp-${process.pid}-${Bun.randomUUIDv7()}`);
  try {
    let count = 0;
    for (const [name, file] of await new Bun.Archive(archive).files()) {
      const path = normalize(name);
      if (isAbsolute(path) || path.startsWith("..")) throw new Error(`Unsafe path: ${name}`);
      await mkdir(dirname(join(partial, path)), { recursive: true });
      const handle = await open(join(partial, path), "w");
      try {
        await handle.writeFile(new Uint8Array(await file.arrayBuffer()));
        await handle.sync();
      } finally {
        await handle.close();
      }
      onFile?.(++count);
    }
    await rename(partial, target);
  } catch (error) {
    rmSync(partial, { recursive: true, force: true });
    // Another press command may have finished the same extraction first.
    if (existsSync(target)) return target;
    if ((error as NodeJS.ErrnoException).code === "ENOSPC") {
      throw new UserError(
        `The disk is full. Free some space for ${dataDir} and start Press again.`,
      );
    }
    throw error;
  }
  return target;
}

/** Only call this while holding the data folder lock. */
export function removeOldRuntimes(dataDir: string, keep: string) {
  const root = dirname(runtimeDir(dataDir, keep));
  for (const name of readdirSync(root)) {
    if (name !== keep && !name.startsWith(".tmp-")) {
      rmSync(join(root, name), { recursive: true, force: true });
    }
  }
}
