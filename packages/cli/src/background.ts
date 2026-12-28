// One background process: claim jobs and outbox events until asked to stop.
import { startWorker } from "@press/core";
import { dieWithParent } from "./die-with-parent.ts";

dieWithParent();

const stop = new AbortController();
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => stop.abort());
}

await startWorker(stop.signal);
process.exit(0);
