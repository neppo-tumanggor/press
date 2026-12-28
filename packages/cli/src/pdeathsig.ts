import { dlopen, FFIType } from "bun:ffi";

// SIGKILL, so a stopped child still leaves when its parent dies.
if (process.platform === "linux") {
  const libc = dlopen("libc.so.6", {
    prctl: {
      args: [FFIType.i32, FFIType.i32, FFIType.i32, FFIType.i32, FFIType.i32],
      returns: FFIType.i32,
    },
  });
  libc.symbols.prctl(1, 9, 0, 0, 0);
}
