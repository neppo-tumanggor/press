import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { Effect } from "effect";
import { expect, test } from "vitest";
import { openDatabase } from "../../db/index.ts";
import { type Actor, BUILT_IN_ROLE_PERMISSIONS } from "../../identity/index.ts";
import { settings } from "../data/tables.sqlite.ts";
import { saveMailSettings } from "./mail-settings.ts";
import { decryptSecret, loadSecret } from "./secret.ts";

const admin: Actor = { userId: null, role: "admin", permissions: BUILT_IN_ROLE_PERMISSIONS.admin };

async function removeTempDir(dir: string): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    Bun.gc(true);
    try {
      await rm(dir, { recursive: true, force: true });
      return;
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code !== "EBUSY" || attempt >= 20) throw error;
      await Bun.sleep(25);
    }
  }
}
const sample = {
  host: "smtp.example.test",
  port: 587,
  encryption: "starttls" as const,
  username: "press",
  fromAddress: "site@example.test",
  fromName: "Press",
};

test("a stored mail password opens with the same secret key", async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "press-mail-password-"));
  try {
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const db = yield* openDatabase({ dataDir, busyTimeoutMs: 5000 });
          yield* db.migrate();
          const key = yield* loadSecret(dataDir, { PRESS_SECRET: "a".repeat(64) });
          for (const password of ["s3cret-mail", "p-round-trip"]) {
            yield* saveMailSettings(db, admin, { ...sample, password }, key);
            const rows = yield* db.read((q) =>
              q
                .select({ value: settings.value })
                .from(settings)
                .where(eq(settings.key, "mail.password"))
                .limit(1),
            );
            const sealed = rows[0]?.value ?? "";
            expect(sealed).not.toBe(password);
            expect(sealed.startsWith("v1:")).toBe(true);
            expect(decryptSecret(key, sealed)).toBe(password);
          }
        }),
      ),
    );
  } finally {
    await removeTempDir(dataDir);
  }
});
