import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { chmod, link, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Effect } from "effect";
import { SecretUnavailable } from "../domain/errors.ts";

const FILE = "press.secret";
const PREFIX = "v1:";

function keyFromSecret(secret: string): Buffer {
  if (/^[0-9a-fA-F]{64}$/.test(secret)) return Buffer.from(secret, "hex");
  return createHash("sha256").update(secret, "utf8").digest();
}

/** Loads PRESS_SECRET, or creates press.secret in the data folder with owner-only access. */
export function loadSecret(
  dataDir: string,
  env: Record<string, string | undefined> = process.env,
): Effect.Effect<Buffer, SecretUnavailable> {
  return Effect.tryPromise({
    try: async () => {
      const fromEnv = env.PRESS_SECRET;
      if (fromEnv !== undefined && fromEnv !== "") return keyFromSecret(fromEnv);
      await mkdir(dataDir, { recursive: true, mode: 0o700 });
      await chmod(dataDir, 0o700);
      const path = join(dataDir, FILE);
      const readKey = async (): Promise<Buffer | undefined> => {
        try {
          const stored = (await readFile(path, "utf8")).trim();
          if (stored === "") return undefined;
          return keyFromSecret(stored);
        } catch (cause) {
          if ((cause as NodeJS.ErrnoException).code === "ENOENT") return undefined;
          throw cause;
        }
      };
      const waitForKey = async (): Promise<Buffer> => {
        for (let attempt = 0; attempt < 50; attempt++) {
          const key = await readKey();
          if (key) return key;
          await Bun.sleep(10);
        }
        throw new Error("empty");
      };
      const existing = await readKey();
      if (existing) return existing;
      const created = randomBytes(32).toString("hex");
      const pending = join(dataDir, `${FILE}.${randomBytes(8).toString("hex")}.tmp`);
      await writeFile(pending, `${created}\n`, { mode: 0o600, flag: "wx" });
      await chmod(pending, 0o600);
      try {
        await link(pending, path);
        await chmod(path, 0o600);
        return keyFromSecret(created);
      } catch (cause) {
        if ((cause as NodeJS.ErrnoException).code !== "EEXIST") throw cause;
        return await waitForKey();
      } finally {
        await unlink(pending).catch(() => undefined);
      }
    },
    catch: () => new SecretUnavailable({ reason: "unreadable" }),
  });
}

export function encryptSecret(key: Buffer, plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${Buffer.concat([iv, tag, encrypted]).toString("base64")}`;
}

export function decryptSecret(key: Buffer, stored: string): string {
  if (!stored.startsWith(PREFIX)) throw new Error("format");
  const raw = Buffer.from(stored.slice(PREFIX.length), "base64");
  const iv = raw.subarray(0, 12);
  const tag = raw.subarray(12, 28);
  const encrypted = raw.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}
