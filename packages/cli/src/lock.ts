import { dlopen, FFIType } from "bun:ffi";
import { closeSync, mkdirSync, openSync } from "node:fs";
import { join } from "node:path";

const LOCK_EX = 2;
const LOCK_NB = 4;
const LOCK_UN = 8;

const libc = dlopen(process.platform === "darwin" ? "libc.dylib" : "libc.so.6", {
  flock: { args: [FFIType.i32, FFIType.i32], returns: FFIType.i32 },
});

export interface FolderLock {
  release(): void;
}

/** Exclusive OS lock on press.lock. It drops when this process exits. */
export function lockDataDir(dataDir: string): FolderLock | { error: string } {
  try {
    mkdirSync(dataDir, { recursive: true, mode: 0o700 });
  } catch (cause) {
    void cause;
    return { error: "The data folder cannot be written" };
  }
  let fd: number;
  try {
    fd = openSync(join(dataDir, "press.lock"), "a+", 0o600);
  } catch (cause) {
    void cause;
    return { error: "The data folder cannot be written" };
  }
  if (libc.symbols.flock(fd, LOCK_EX | LOCK_NB) !== 0) {
    closeSync(fd);
    return { error: "The data folder is locked" };
  }
  return {
    release() {
      libc.symbols.flock(fd, LOCK_UN);
      closeSync(fd);
    },
  };
}
