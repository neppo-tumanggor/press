import { stat } from "node:fs/promises";
import { join } from "node:path";
import { Effect } from "effect";
import { expect, test } from "vitest";
import { decryptSecret, encryptSecret, loadSecret } from "./secret.ts";

async function captureStdout(run: () => Promise<void>): Promise<string> {
  const lines: string[] = [];
  const write = process.stdout.write.bind(process.stdout);
  process.stdout.write = ((chunk: string | Uint8Array) => {
    lines.push(String(chunk));
    return true;
  }) as typeof process.stdout.write;
  try {
    await run();
    return lines.join("");
  } finally {
    process.stdout.write = write;
  }
}

test("creates an owner-only secret file and honours PRESS_SECRET", async () => {
  const dir = `/tmp/press-secret-${crypto.randomUUID()}`;
  const created = await Effect.runPromise(loadSecret(dir, {}));
  const again = await Effect.runPromise(loadSecret(dir, {}));
  expect(created.equals(again)).toBe(true);
  const folder = await stat(dir);
  expect(folder.mode & 0o777).toBe(0o700);
  const info = await stat(join(dir, "press.secret"));
  expect(info.mode & 0o777).toBe(0o600);
  const fromEnv = await Effect.runPromise(loadSecret(dir, { PRESS_SECRET: "e".repeat(64) }));
  expect(fromEnv.equals(created)).toBe(false);
});

test("two callers creating the secret together keep the same key", async () => {
  const dir = `/tmp/press-secret-${crypto.randomUUID()}`;
  const [first, second] = await Promise.all([
    Effect.runPromise(loadSecret(dir, {})),
    Effect.runPromise(loadSecret(dir, {})),
  ]);
  expect(first.equals(second)).toBe(true);
  const again = await Effect.runPromise(loadSecret(dir, {}));
  expect(again.equals(first)).toBe(true);
});

test("two processes creating the secret together keep the same key", async () => {
  const dir = `/tmp/press-secret-${crypto.randomUUID()}`;
  const script = `
    import { Effect } from "effect";
    import { loadSecret } from "./secret.ts";
    const key = await Effect.runPromise(loadSecret(${JSON.stringify(dir)}, {}));
    process.stdout.write(key.toString("hex"));
  `;
  const cwd = new URL(".", import.meta.url).pathname;
  const start = () =>
    Bun.spawn([process.execPath, "-e", script], { cwd, stdout: "pipe", stderr: "pipe" });
  const [first, second] = await Promise.all([start(), start()]);
  const [left, right] = await Promise.all([
    new Response(first.stdout).text(),
    new Response(second.stdout).text(),
  ]);
  expect(await first.exited).toBe(0);
  expect(await second.exited).toBe(0);
  expect(left).toHaveLength(64);
  expect(left).toBe(right);
});

test("encrypts a password so the stored value is not the password", () => {
  const key = Buffer.alloc(32, 7);
  const password = "s3cret-mail";
  const sealed = encryptSecret(key, password);
  expect(sealed).not.toContain(password);
  expect(decryptSecret(key, sealed)).toBe(password);
});

test("does not write PRESS_SECRET to stdout while loading the key", async () => {
  const secret = "press-secret-value-not-for-logs";
  const dir = `/tmp/press-secret-${crypto.randomUUID()}`;
  const output = await captureStdout(async () => {
    await Effect.runPromise(loadSecret(dir, { PRESS_SECRET: secret }));
  });
  expect(output).not.toContain(secret);
});
