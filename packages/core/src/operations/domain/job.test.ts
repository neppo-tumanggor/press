import { describe, expect, test } from "vitest";
import { afterFailure, isActive, MAX_ATTEMPTS } from "./job.ts";

describe("afterFailure", () => {
  test("retries a temporary failure until the fifth attempt", () => {
    for (let attempts = 0; attempts < MAX_ATTEMPTS - 1; attempts++) {
      expect(afterFailure(attempts, false)).toEqual({ status: "pending", attempts: attempts + 1 });
    }
    expect(afterFailure(MAX_ATTEMPTS - 1, false)).toEqual({
      status: "failed",
      attempts: MAX_ATTEMPTS,
    });
  });

  test("fails at once when the handler says the failure is permanent", () => {
    expect(afterFailure(0, true)).toEqual({ status: "failed", attempts: 1 });
  });

  test("treats pending and running as still active", () => {
    expect(["pending", "running", "done", "failed"].map(isActive)).toEqual([
      true,
      true,
      false,
      false,
    ]);
  });
});
