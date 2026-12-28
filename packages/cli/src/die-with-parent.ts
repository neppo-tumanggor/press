import { dlopen, FFIType } from "bun:ffi";

const PR_SET_PDEATHSIG = 1;
const SIGKILL = 9;

/** Ends this process when the manager dies, including a forced kill. */
export function dieWithParent(): void {
  const parent = process.ppid;
  if (parent <= 1) process.exit(1);
  if (process.platform === "linux") {
    const libc = dlopen("libc.so.6", {
      prctl: {
        args: [FFIType.i32, FFIType.i32, FFIType.i32, FFIType.i32, FFIType.i32],
        returns: FFIType.i32,
      },
    });
    libc.symbols.prctl(PR_SET_PDEATHSIG, SIGKILL, 0, 0, 0);
  }
  setInterval(() => {
    if (process.ppid !== parent) process.exit(1);
  }, 200).unref();
}
