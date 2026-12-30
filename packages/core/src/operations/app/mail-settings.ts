import { eq, inArray } from "drizzle-orm";
import { Effect } from "effect";
import { type Database, type DatabaseError, defineTables, type Queries } from "../../db/index.ts";
import { type Actor, authorize, type Forbidden } from "../../identity/index.ts";
import { settings as inPostgres } from "../data/tables.pg.ts";
import { settings as inSqlite } from "../data/tables.sqlite.ts";
import { InvalidMailSettings, SecretUnavailable } from "../domain/errors.ts";
import {
  MAIL_ENCRYPTIONS,
  MAIL_KEYS,
  type MailEncryption,
  type MailSettingsView,
  mailSettingsInput,
} from "../domain/mail.ts";
import { decryptSecret, encryptSecret } from "./secret.ts";

const tables = defineTables({
  sqlite: { settings: inSqlite },
  pg: { settings: inPostgres },
});

const KEYS = Object.values(MAIL_KEYS);

async function readMap(q: Queries, dialect: Database["dialect"]): Promise<Map<string, string>> {
  const table = tables(dialect).settings;
  const rows = await q
    .select({ key: table.key, value: table.value })
    .from(table)
    .where(inArray(table.key, [...KEYS]))
    .limit(KEYS.length);
  return new Map(rows.map((row) => [row.key, row.value]));
}

function viewOf(stored: Map<string, string>): MailSettingsView | undefined {
  const host = stored.get(MAIL_KEYS.host);
  const port = stored.get(MAIL_KEYS.port);
  const encryption = stored.get(MAIL_KEYS.encryption);
  const fromAddress = stored.get(MAIL_KEYS.fromAddress);
  if (!host || !port || !encryption || !fromAddress) return undefined;
  if (!MAIL_ENCRYPTIONS.includes(encryption as MailEncryption)) return undefined;
  return {
    host,
    port: Number(port),
    encryption: encryption as MailEncryption,
    username: stored.get(MAIL_KEYS.username) ?? "",
    fromAddress,
    fromName: stored.get(MAIL_KEYS.fromName) ?? "",
    passwordSet: stored.has(MAIL_KEYS.password),
  };
}

function put(
  tx: { dialect: Database["dialect"]; query: Database["read"] },
  key: string,
  value: string,
  now: Date,
): Effect.Effect<void, DatabaseError> {
  const table = tables(tx.dialect).settings;
  return tx.query((q) =>
    q
      .insert(table)
      .values({ key, value, updatedAt: now })
      .onConflictDoUpdate({
        target: table.key,
        set: { value, updatedAt: now },
      }),
  );
}

/** Stores mail settings. The password is encrypted. An omitted password keeps the stored one. */
export function saveMailSettings(
  db: Database,
  actor: Actor,
  input: unknown,
  key: Buffer,
): Effect.Effect<MailSettingsView, Forbidden | InvalidMailSettings | DatabaseError> {
  return Effect.gen(function* () {
    yield* authorize(actor, "site.manage");
    const parsed = mailSettingsInput.safeParse(input);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((issue) => issue.path.join(".") || "form");
      return yield* Effect.fail(new InvalidMailSettings({ fields }));
    }
    const data = parsed.data;
    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        const now = new Date();
        yield* put(tx, MAIL_KEYS.host, data.host, now);
        yield* put(tx, MAIL_KEYS.port, String(data.port), now);
        yield* put(tx, MAIL_KEYS.encryption, data.encryption, now);
        yield* put(tx, MAIL_KEYS.username, data.username ?? "", now);
        yield* put(tx, MAIL_KEYS.fromAddress, data.fromAddress, now);
        yield* put(tx, MAIL_KEYS.fromName, data.fromName ?? "", now);
        if (data.password !== undefined) {
          const table = tables(tx.dialect).settings;
          if (data.password === "") {
            yield* tx.query((q) => q.delete(table).where(eq(table.key, MAIL_KEYS.password)));
          } else {
            yield* put(tx, MAIL_KEYS.password, encryptSecret(key, data.password), now);
          }
        }
      }),
    );
    const stored = yield* db.read((q) => readMap(q, db.dialect));
    const view = viewOf(stored);
    if (!view) return yield* Effect.fail(new InvalidMailSettings({ fields: ["form"] }));
    return view;
  });
}

export function readMailSettings(
  db: Database,
  actor: Actor,
): Effect.Effect<MailSettingsView | undefined, Forbidden | DatabaseError> {
  return Effect.gen(function* () {
    yield* authorize(actor, "site.manage");
    const stored = yield* db.read((q) => readMap(q, db.dialect));
    return viewOf(stored);
  });
}

/** True when complete mail settings exist. Callers must authorize their own action first. */
export function isMailConfigured(db: Database): Effect.Effect<boolean, DatabaseError> {
  return db
    .read((q) => readMap(q, db.dialect))
    .pipe(Effect.map((stored) => viewOf(stored) !== undefined));
}

/** Opens the stored password for the background sender. Never returned to the dashboard. */
export function readMailPassword(
  db: Database,
  key: Buffer,
): Effect.Effect<string | undefined, DatabaseError | SecretUnavailable> {
  return Effect.gen(function* () {
    const stored = yield* db.read((q) => readMap(q, db.dialect));
    const sealed = stored.get(MAIL_KEYS.password);
    if (!sealed) return undefined;
    return yield* Effect.try({
      try: () => decryptSecret(key, sealed),
      catch: () => new SecretUnavailable({ reason: "decrypt" }),
    });
  });
}
