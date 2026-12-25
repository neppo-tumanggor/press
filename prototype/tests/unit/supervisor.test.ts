import { expect, test } from "bun:test";
import { supervise } from "../../launcher/supervisor.ts";

test("keeps trying when a process cannot be started", async () => {
  let calls = 0;
  const child = supervise("web", () => {
    calls++;
    if (calls === 1) throw new Error("spawn failed");
    return Bun.spawn(["sleep", "30"]);
  });
  await Bun.sleep(1300);
  expect(calls).toBe(2);
  await child.stop();
});

test("can be stopped while no process could be started", async () => {
  const child = supervise("web", () => {
    throw new Error("spawn failed");
  });
  await child.stop();
});
