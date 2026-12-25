export const MAX_DELAY_MS = 30_000;
const STABLE_MS = 60_000;
const STOP_GRACE_MS = 8000;

/** 1, 2, 4, 8, 16, then 30 seconds. */
export function restartDelay(failures: number) {
  return Math.min(1000 * 2 ** Math.max(0, failures - 1), MAX_DELAY_MS);
}

export function supervise(name: string, start: () => Bun.Subprocess) {
  let child: Bun.Subprocess | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  let stopping = false;

  const retry = (startedAt: number, why: string) => {
    failures = Date.now() - startedAt >= STABLE_MS ? 1 : failures + 1;
    const delay = restartDelay(failures);
    console.error(`[press] ${name} process ${why}; restarting in ${delay / 1000}s`);
    timer = setTimeout(run, delay);
  };

  const run = () => {
    const startedAt = Date.now();
    let started: Bun.Subprocess;
    // Starting can fail too, for example when the system is out of memory or processes.
    try {
      started = start();
    } catch (error) {
      child = undefined;
      const reason = error instanceof Error ? error.message : String(error);
      retry(Date.now(), `could not be started (${reason})`);
      return;
    }
    child = started;
    started.exited.then((code) => {
      if (stopping) return;
      retry(startedAt, `stopped (${started.signalCode ?? `code ${code}`})`);
    });
  };
  run();

  return {
    async stop() {
      stopping = true;
      clearTimeout(timer);
      const running = child;
      if (!running) return;
      running.kill("SIGTERM");
      const force = setTimeout(() => running.kill("SIGKILL"), STOP_GRACE_MS);
      await running.exited;
      clearTimeout(force);
    },
  };
}
