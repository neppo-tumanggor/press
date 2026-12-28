import { stat } from "node:fs/promises";
import { join } from "node:path";
import { Effect } from "effect";
import { expect, test } from "vitest";
import { log } from "./log.ts";
import { decryptSecret, encryptSecret, loadSecret } from "./secret.ts";

test("creates an owner-only secret file and honours PRESS_SECRET", async () => {
  const dir = `/tmp/press-secret-${crypto.randomUUID()}`;
  const created = await Effect.runPromise(loadSecret(dir, {}));
  const again = await Effect.runPromise(loadSecret(dir, {}));
  expect(created.equals(again)).toBe(true);
  const info = await stat(join(dir, "press.secret"));
  expect(info.mode & 0o777).toBe(0o600);
  const fromEnv = await Effect.runPromise(loadSecret(dir, { PRESS_SECRET: "e".repeat(64) }));
  expect(fromEnv.equals(created)).toBe(false);
});

test("encrypts a password so the stored value is not the password", () => {
  const key = Buffer.alloc(32, 7);
  const password = "s3cret-mail";
  const sealed = encryptSecret(key, password);
  expect(sealed).not.toContain(password);
  expect(decryptSecret(key, sealed)).toBe(password);
});

test("does not put the password in a log line", () => {
  const lines: string[] = [];
  const write = process.stdout.write.bind(process.stdout);
  process.stdout.write = ((chunk: string | Uint8Array) => {
    lines.push(String(chunk));
    return true;
  }) as typeof process.stdout.write;
  try {
    log("error", { jobId: "job", type: "email.send", code: "smtp" });
    expect(lines.join("")).not.toContain("s3cret-mail");
  } finally {
    process.stdout.write = write;
  }
});
