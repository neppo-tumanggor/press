export const MAX_DELAY_MS = 30_000;
const STABLE_MS = 60_000;
const STOP_GRACE_MS = 8000;

/** 1, 2, 4, 8, 16, then 30 seconds. */
export function restartDelay(failures: number) {
  return Math.min(1000 * 2 ** Math.max(0, failures - 1), MAX_DELAY_MS);
}

export function supervise(name: string, start: () => Bun.Subprocess) {
  let child: Bun.Subprocess;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  let stopping = false;

  const run = () => {
    const startedAt = Date.now();
    child = start();
    child.exited.then((code) => {
      if (stopping) return;
      failures = Date.now() - startedAt >= STABLE_MS ? 1 : failures + 1;
      const delay = restartDelay(failures);
      const why = child.signalCode ?? `code ${code}`;
      console.error(`[press] ${name} process stopped (${why}); restarting in ${delay / 1000}s`);
      timer = setTimeout(run, delay);
    });
  };
  run();

  return {
    async stop() {
      stopping = true;
      clearTimeout(timer);
      child.kill("SIGTERM");
      const force = setTimeout(() => child.kill("SIGKILL"), STOP_GRACE_MS);
      await child.exited;
      clearTimeout(force);
    },
  };
}
