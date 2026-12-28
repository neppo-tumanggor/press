// A forced stop may not lose a stored job, resurrect a finished one, or drop one in between.
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { listJobs } from "../../operations/index.ts";
import { TARGETS, type Target, withDatabase } from "../testing/targets.ts";

const worker = new URL("../testing/job-worker.ts", import.meta.url).pathname;

async function readLine(reader: {
  read(): Promise<{ done: boolean; value?: Uint8Array }>;
}): Promise<string> {
  const decoder = new TextDecoder();
  let text = "";
  while (!text.includes("\n")) {
    const next = await reader.read();
    if (next.done) break;
    text += decoder.decode(next.value);
  }
  return text.split("\n")[0] ?? "";
}

function spawn(target: Target, mode: string) {
  return Bun.spawn([process.execPath, worker, JSON.stringify(target.config), mode], {
    stdout: "pipe",
    stderr: "pipe",
  });
}

describe.each(TARGETS)("forced job stops on $name", ({ create }) => {
  let target: Target;
  beforeEach(async () => {
    target = await create();
  });
  afterEach(() => target.remove());

  test("keeps a job that was stored", async () => {
    const stored = spawn(target, "store");
    const storedLine = await readLine(stored.stdout.getReader());
    stored.kill("SIGKILL");
    await stored.exited;
    const storedId = storedLine.slice("STORED ".length);
    const afterStore = await withDatabase(target.config, (db) => listJobs(db));
    expect(afterStore).toEqual([
      expect.objectContaining({ id: storedId, status: "pending", attempts: 0, payload: { n: 1 } }),
    ]);
  });

  test("does not queue a finished job again", async () => {
    const done = spawn(target, "done");
    const doneLine = await readLine(done.stdout.getReader());
    done.kill("SIGKILL");
    await done.exited;
    expect(doneLine.startsWith("DONE ")).toBe(true);
    const resume = spawn(target, "resume");
    const finished = await readLine(resume.stdout.getReader());
    expect(await resume.exited).toBe(0);
    const report = JSON.parse(finished.slice("FINISHED ".length)) as {
      jobs: { status: string }[];
      applied: number;
      calls: number;
    };
    expect(report.jobs.every((job) => job.status === "done")).toBe(true);
    expect(report.applied).toBe(1);
    expect(report.calls).toBe(1);
  });

  test("retries a job whose result was not stored, without an extra attempt", async () => {
    const hold = spawn(target, "hold");
    const claimed = await readLine(hold.stdout.getReader());
    expect(claimed.startsWith("CLAIMED ")).toBe(true);
    hold.kill("SIGKILL");
    await hold.exited;
    const mid = await withDatabase(target.config, (db) => listJobs(db));
    expect(mid).toEqual([expect.objectContaining({ status: "running", attempts: 0 })]);
    const resume = spawn(target, "resume");
    const finished = await readLine(resume.stdout.getReader());
    expect(await resume.exited).toBe(0);
    const report = JSON.parse(finished.slice("FINISHED ".length)) as {
      jobs: { status: string; attempts: number }[];
      applied: number;
      calls: number;
    };
    expect(report.jobs).toEqual([expect.objectContaining({ status: "done", attempts: 0 })]);
    expect(report.applied).toBe(1);
    expect(report.calls).toBe(2);
  });
});
