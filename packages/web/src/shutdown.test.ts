import { expect, test } from "vitest";
import { onShutdown, runShutdown } from "./shutdown.ts";

test("shutdown runs every registered hook once", async () => {
  const seen: string[] = [];
  onShutdown(() => {
    seen.push("one");
  });
  onShutdown(async () => {
    seen.push("two");
  });
  await runShutdown();
  await runShutdown();
  expect(seen).toEqual(["one", "two"]);
});
