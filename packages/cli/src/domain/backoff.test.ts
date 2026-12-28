import { expect, test } from "vitest";
import { nextRestartDelay, STABLE_MS } from "./backoff.ts";

test("the first death after a stable run waits 1 second", () => {
  expect(nextRestartDelay(undefined, 0)).toBe(1_000);
  expect(nextRestartDelay(8_000, STABLE_MS)).toBe(1_000);
  expect(nextRestartDelay(30_000, STABLE_MS + 1)).toBe(1_000);
});

test("a death before 60 seconds doubles the delay up to 30 seconds", () => {
  expect(nextRestartDelay(1_000, 0)).toBe(2_000);
  expect(nextRestartDelay(2_000, 10)).toBe(4_000);
  expect(nextRestartDelay(4_000, 10)).toBe(8_000);
  expect(nextRestartDelay(8_000, 10)).toBe(16_000);
  expect(nextRestartDelay(16_000, 10)).toBe(30_000);
  expect(nextRestartDelay(30_000, 10)).toBe(30_000);
});

test("every sequence of lifetimes stays on the 1-2-4-8-16-30 ladder", () => {
  let seed = 1;
  const nextLife = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed % 120_000;
  };
  for (let n = 0; n < 200; n++) {
    let delay = nextRestartDelay(undefined, nextLife());
    expect(delay).toBe(1_000);
    for (let step = 0; step < 12; step++) {
      const lived = nextLife();
      const next = nextRestartDelay(delay, lived);
      if (lived >= STABLE_MS) expect(next).toBe(1_000);
      else expect(next).toBe(Math.min(delay * 2, 30_000));
      delay = next;
    }
  }
});
