import { writeFile } from "node:fs/promises";

type Hook = () => void | Promise<void>;

const hooks: Hook[] = [];
let started = false;
let finished: Promise<void> | undefined;

/** Runs when the web process is asked to stop. SPEC-026 will register the visit-count flush here. */
export function onShutdown(hook: Hook): void {
  hooks.push(hook);
}

export function listenForShutdown(): void {
  if (started) return;
  started = true;
  const mark = process.env.PRESS_SHUTDOWN_MARK;
  if (mark) onShutdown(() => writeFile(mark, "stopped"));
  for (const signal of ["SIGTERM", "SIGINT"] as const) {
    process.on(signal, () => {
      void runShutdown();
    });
  }
}

export function runShutdown(): Promise<void> {
  finished ??= (async () => {
    for (const hook of hooks) {
      try {
        await hook();
      } catch (cause) {
        void cause;
      }
    }
  })();
  return finished;
}
