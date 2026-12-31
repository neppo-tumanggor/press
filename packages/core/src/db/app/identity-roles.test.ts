import { Effect, Exit } from "effect";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  type Actor,
  acceptInvitation,
  authorize,
  BUILT_IN_ROLE_KEYS,
  BUILT_IN_ROLE_PERMISSIONS,
  type BuiltInRoleKey,
  createRole,
  deleteRole,
  deleteUser,
  ensureSetupCode,
  inviteUser,
  listRoles,
  listUsers,
  login,
  PERMISSION_KEYS,
  ROLE_CHANGED,
  resolveSession,
  setUserRole,
  setUserStatus,
  setupFirstAdmin,
  updateRole,
} from "../../identity/index.ts";
import { listJobs, loadSecret, saveMailSettings } from "../../operations/index.ts";
import { MIGRATIONS } from "../migrations/migrations.generated.ts";
import { TARGETS, type Target, withDatabase } from "../testing/targets.ts";
import type { Database } from "./database.ts";
import { openDatabase } from "./database.ts";
import { listOutbox } from "./outbox.ts";

const admin: Actor = { userId: null, role: "admin", permissions: BUILT_IN_ROLE_PERMISSIONS.admin };

function failureTag<A, E extends { _tag: string }>(exit: Exit.Exit<A, E>): string | undefined {
  if (!Exit.isFailure(exit)) return undefined;
  const reason = exit.cause.reasons[0];
  return reason && reason._tag === "Fail" ? reason.error._tag : undefined;
}

function allowed(actor: Actor, action: string, resource?: { type: string; ownerId?: string }) {
  return Exit.isSuccess(Effect.runSyncExit(authorize(actor, action, resource)));
}

describe("authorize decision table and properties", () => {
  test("matches the built-in role matrix for every known permission", () => {
    for (const key of BUILT_IN_ROLE_KEYS) {
      const actor: Actor = {
        userId: "u1",
        role: key,
        permissions: BUILT_IN_ROLE_PERMISSIONS[key],
      };
      for (const permission of PERMISSION_KEYS) {
        const has = BUILT_IN_ROLE_PERMISSIONS[key].includes(permission);
        const resource = permission.endsWith(".own") ? { type: "entry", ownerId: "u1" } : undefined;
        expect(allowed(actor, permission, resource)).toBe(has);
      }
    }
  });

  test("enforces ownership scope for own permissions and fails closed", () => {
    const author: Actor = {
      userId: "writer",
      role: "author",
      permissions: BUILT_IN_ROLE_PERMISSIONS.author,
    };
    expect(allowed(author, "content.write", { type: "entry", ownerId: "writer" })).toBe(true);
    expect(allowed(author, "content.write", { type: "entry", ownerId: "other" })).toBe(false);
    expect(allowed(author, "content.write")).toBe(false);
    expect(allowed(author, "content.write.own", { type: "entry", ownerId: "other" })).toBe(false);
    expect(allowed(author, "content.write", { type: "entry" })).toBe(false);

    const editor: Actor = {
      userId: "editor-user",
      role: "editor",
      permissions: BUILT_IN_ROLE_PERMISSIONS.editor,
    };
    expect(allowed(editor, "content.write", { type: "entry", ownerId: "other" })).toBe(true);
    expect(allowed(editor, "users.manage")).toBe(false);

    const anonymous: Actor = { userId: null, role: "anonymous", permissions: [] };
    for (const permission of PERMISSION_KEYS) {
      expect(allowed(anonymous, permission, { type: "entry", ownerId: "x" })).toBe(false);
    }
    expect(allowed(admin, "not.a.permission")).toBe(false);
    expect(
      allowed(
        { userId: null, role: "custom", permissions: ["unknown", "media.manage"] },
        "media.manage",
      ),
    ).toBe(true);
    expect(
      allowed({ userId: null, role: "custom", permissions: ["unknown"] }, "media.manage"),
    ).toBe(false);
  });

  test("property: random permission sets grant only their listed actions", () => {
    let seed = 1337;
    const next = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed;
    };
    for (let round = 0; round < 120; round++) {
      const permissions = PERMISSION_KEYS.filter(() => next() % 2 === 0);
      const actor: Actor = { userId: "u-custom", role: "custom", permissions };
      for (const permission of PERMISSION_KEYS) {
        const resource = { type: "entry", ownerId: "u-custom" };
        const expected =
          permission === "content.write" || permission === "content.publish"
            ? permissions.includes(permission) || permissions.includes(`${permission}.own`)
            : permissions.includes(permission);
        expect(allowed(actor, permission, resource)).toBe(expected);
      }
      for (const base of ["content.write", "content.publish"] as const) {
        const general = permissions.includes(base);
        const own = permissions.includes(`${base}.own`);
        expect(allowed(actor, base, { type: "entry", ownerId: "u-custom" })).toBe(general || own);
        expect(allowed(actor, base, { type: "entry", ownerId: "other" })).toBe(general);
        expect(allowed(actor, base)).toBe(general);
      }
    }
  });
});

describe.each(TARGETS)("roles and access control on $name", ({ create }) => {
  let target: Target;
  const run = <A, E>(use: (db: Database) => Effect.Effect<A, E>) =>
    withDatabase(target.config, (db) => db.migrate().pipe(Effect.andThen(use(db))));

  beforeEach(async () => {
    target = await create();
  });
  afterEach(() => target.remove());

  const start = new Date("2026-12-30T00:00:00.000Z");

  test("migrates existing users through 0006 while preserving their roles", async () => {
    const migrations = MIGRATIONS[target.config.url ? "postgres" : "sqlite"];
    const before = migrations.filter((migration) => migration.name < "0006");
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const db = yield* openDatabase(target.config, before);
          yield* db.migrate();
          const setup = yield* ensureSetupCode(db, start);
          yield* setupFirstAdmin(
            db,
            {
              code: setup.code ?? "",
              email: "old@example.com",
              name: "Old Admin",
              password: "old-admin-passphrase",
            },
            start,
          );
        }),
      ),
    );
    await run((db) =>
      Effect.gen(function* () {
        const listed = yield* listUsers(db, admin);
        expect(listed.items[0]?.role).toBe("admin");
        const roles = yield* listRoles(db, admin);
        expect(roles.items.map((role) => role.key)).toEqual([...BUILT_IN_ROLE_KEYS]);
      }),
    );
  });

  test("seeds four immutable built-in roles and manages custom roles", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const setup = yield* ensureSetupCode(db, start);
        yield* setupFirstAdmin(
          db,
          {
            code: setup.code ?? "",
            email: "owner@example.com",
            name: "Owner",
            password: "owner-passphrase-role",
          },
          start,
        );
        const listed = yield* listRoles(db, admin);
        expect(listed.items.map((role) => role.key)).toEqual([...BUILT_IN_ROLE_KEYS]);
        for (const key of BUILT_IN_ROLE_KEYS) {
          const role = listed.items.find((item) => item.key === key);
          expect(role?.builtIn).toBe(true);
          expect(role?.permissions).toEqual(
            [...BUILT_IN_ROLE_PERMISSIONS[key as BuiltInRoleKey]].sort(),
          );
          expect(
            failureTag(yield* Effect.exit(updateRole(db, admin, role?.id ?? "", { name: "X" }))),
          ).toBe("BuiltInRoleImmutable");
          expect(failureTag(yield* Effect.exit(deleteRole(db, admin, role?.id ?? "")))).toBe(
            "BuiltInRoleImmutable",
          );
        }

        const created = yield* createRole(
          db,
          admin,
          {
            name: "Reviewer",
            description: "Reviews entries",
            permissions: ["content.write.own", "media.manage"],
          },
          start,
        );
        expect(created.builtIn).toBe(false);
        expect(created.permissions).toEqual(["content.write.own", "media.manage"]);
        expect(
          failureTag(
            yield* Effect.exit(
              createRole(db, admin, { name: " reviewer ", permissions: ["media.manage"] }, start),
            ),
          ),
        ).toBe("RoleNameTaken");
        expect(
          failureTag(
            yield* Effect.exit(
              createRole(db, admin, { name: "Bad", permissions: ["unknown.key"] }, start),
            ),
          ),
        ).toBe("InvalidUserInput");
        expect(
          failureTag(
            yield* Effect.exit(createRole(db, admin, { name: "Empty", permissions: [] }, start)),
          ),
        ).toBe("InvalidUserInput");
        expect(
          failureTag(
            yield* Effect.exit(
              createRole(
                db,
                admin,
                { name: "Duplicate", permissions: ["media.manage", "media.manage"] },
                start,
              ),
            ),
          ),
        ).toBe("InvalidUserInput");

        const updated = yield* updateRole(
          db,
          admin,
          created.id,
          { name: "Media Reviewer", permissions: ["content.publish.own"] },
          start,
        );
        expect(updated.name).toBe("Media Reviewer");
        expect(updated.permissions).toEqual(["content.publish.own"]);

        const events = yield* listOutbox(db, 10);
        expect(events.filter((event) => event.type === ROLE_CHANGED).length).toBe(2);

        yield* deleteRole(db, admin, created.id, start);
        const after = yield* listRoles(db, admin);
        expect(after.items).toHaveLength(4);
      }),
    );
  });

  test("invites with a custom role, changes role immediately, and guards the last admin", async () => {
    const ownerPass = "owner-passphrase-alpha";
    const customPass = "custom-passphrase-beta";
    const ownerToken = await run((db) =>
      Effect.gen(function* () {
        const setup = yield* ensureSetupCode(db, start);
        const owner = yield* setupFirstAdmin(
          db,
          {
            code: setup.code ?? "",
            email: "owner@example.com",
            name: "Owner",
            password: ownerPass,
          },
          start,
        );
        const key = yield* loadSecret(target.config.dataDir, { PRESS_SECRET: "r".repeat(64) });
        yield* saveMailSettings(
          db,
          admin,
          { host: "127.0.0.1", port: 2525, encryption: "none", fromAddress: "site@example.com" },
          key,
        );
        const custom = yield* createRole(
          db,
          admin,
          { name: "Writer", permissions: ["content.write.own"] },
          start,
        );

        // Cannot demote, disable, or delete the only active admin.
        expect(
          failureTag(yield* Effect.exit(setUserRole(db, admin, owner.user.id, "author", start))),
        ).toBe("LastAdmin");
        expect(
          failureTag(
            yield* Effect.exit(setUserStatus(db, admin, owner.user.id, "disabled", start)),
          ),
        ).toBe("LastAdmin");
        expect(failureTag(yield* Effect.exit(deleteUser(db, admin, owner.user.id)))).toBe(
          "LastAdmin",
        );

        yield* inviteUser(
          db,
          admin,
          owner.user.id,
          { email: "writer@example.com", role: custom.key, baseUrl: "https://site.example" },
          start,
        );
        // Role referenced by a pending invitation cannot be deleted.
        expect(failureTag(yield* Effect.exit(deleteRole(db, admin, custom.id, start)))).toBe(
          "RoleInUse",
        );
        const jobs = yield* listJobs(db, 10);
        const text = (jobs[0]?.payload as { text?: string } | undefined)?.text ?? "";
        const token = decodeURIComponent(/token=([^\s]+)/.exec(text)?.[1] ?? "");
        const accepted = yield* acceptInvitation(
          db,
          { token, name: "Writer", password: customPass },
          start,
        );
        expect(accepted.user.role).toBe(custom.key);

        // Role permissions apply immediately without signing in again.
        const before = yield* resolveSession(db, accepted.sessionToken, start);
        expect(before?.actor.permissions).toEqual(["content.write.own"]);
        yield* updateRole(db, admin, custom.id, { permissions: ["media.manage"] }, start);
        const after = yield* resolveSession(db, accepted.sessionToken, start);
        expect(after?.actor.permissions).toEqual(["media.manage"]);
        expect(failureTag(yield* Effect.exit(deleteRole(db, admin, custom.id, start)))).toBe(
          "RoleInUse",
        );

        // Change the user's role through the API command and emit RoleChanged.
        const changed = yield* setUserRole(db, admin, accepted.user.id, "editor", start);
        expect(changed.role).toBe("editor");
        const events = yield* listOutbox(db, 20);
        expect(
          events.some(
            (event) => event.type === ROLE_CHANGED && event.payload.userId === accepted.user.id,
          ),
        ).toBe(true);

        // A custom role can hold users.manage; the invariant follows the permission.
        const manager = yield* createRole(
          db,
          admin,
          { name: "Manager", permissions: ["users.manage"] },
          start,
        );
        yield* setUserRole(db, admin, accepted.user.id, manager.key, start);
        yield* setUserStatus(db, admin, owner.user.id, "disabled", start);
        expect(
          failureTag(
            yield* Effect.exit(setUserStatus(db, admin, accepted.user.id, "disabled", start)),
          ),
        ).toBe("LastAdmin");
        expect(
          failureTag(
            yield* Effect.exit(
              updateRole(db, admin, manager.id, { permissions: ["media.manage"] }, start),
            ),
          ),
        ).toBe("LastAdmin");

        const loggedInResult = yield* login(
          db,
          { email: "writer@example.com", password: customPass, ip: "10.0.0.7" },
          start,
        );
        if (loggedInResult.kind !== "session") throw new Error("expected session");
        expect(loggedInResult.user.role).toBe(manager.key);
        const listed = yield* listUsers(db, admin);
        expect(listed.items).toHaveLength(2);
        return owner.user.id;
      }),
    );
    expect(ownerToken.length).toBeGreaterThan(0);
  });

  test("keeps one active admin when two admin-reducing changes run together", async () => {
    const ownerPass = "owner-passphrase-omega";
    const secondPass = "second-passphrase-omega";
    const ids = await run((db) =>
      Effect.gen(function* () {
        const setup = yield* ensureSetupCode(db, start);
        const owner = yield* setupFirstAdmin(
          db,
          {
            code: setup.code ?? "",
            email: "owner@example.com",
            name: "Owner",
            password: ownerPass,
          },
          start,
        );
        const key = yield* loadSecret(target.config.dataDir, { PRESS_SECRET: "p".repeat(64) });
        yield* saveMailSettings(
          db,
          admin,
          { host: "127.0.0.1", port: 2525, encryption: "none", fromAddress: "site@example.com" },
          key,
        );
        yield* inviteUser(
          db,
          admin,
          owner.user.id,
          { email: "second@example.com", role: "admin", baseUrl: "https://site.example" },
          start,
        );
        const jobs = yield* listJobs(db, 10);
        const text = (jobs[0]?.payload as { text?: string } | undefined)?.text ?? "";
        const token = decodeURIComponent(/token=([^\s]+)/.exec(text)?.[1] ?? "");
        const second = yield* acceptInvitation(
          db,
          { token, name: "Second", password: secondPass },
          start,
        );
        return { ownerId: owner.user.id, secondId: second.user.id };
      }),
    );

    const demote = withDatabase(target.config, (db) =>
      Effect.exit(setUserRole(db, admin, ids.ownerId, "author", start)),
    );
    const disable = withDatabase(target.config, (db) =>
      Effect.exit(setUserStatus(db, admin, ids.secondId, "disabled", start)),
    );
    const outcomes = (await Promise.all([demote, disable])).map((exit) =>
      Exit.isSuccess(exit) ? "ok" : failureTag(exit),
    );
    expect(outcomes.filter((value) => value === "ok")).toHaveLength(1);
    expect(outcomes.filter((value) => value === "LastAdmin")).toHaveLength(1);

    await run((db) =>
      Effect.gen(function* () {
        const listed = yield* listUsers(db, admin);
        expect(
          listed.items.filter((user) => user.status === "active" && user.role === "admin"),
        ).toHaveLength(1);
      }),
    );
  });

  test("fails closed when a user's role is missing", async () => {
    const token = await run((db) =>
      Effect.gen(function* () {
        const setup = yield* ensureSetupCode(db, start);
        const owner = yield* setupFirstAdmin(
          db,
          {
            code: setup.code ?? "",
            email: "owner@example.com",
            name: "Owner",
            password: "owner-passphrase-missing",
          },
          start,
        );
        const signedInResult = yield* login(
          db,
          { email: "owner@example.com", password: "owner-passphrase-missing", ip: "10.0.0.9" },
          start,
        );
        if (signedInResult.kind !== "session") throw new Error("expected session");
        expect(owner.user.id).toBe(signedInResult.user.id);
        return signedInResult.sessionToken;
      }),
    );
    await target.sql("UPDATE users SET role = 'missing-role'");
    await run((db) =>
      Effect.gen(function* () {
        const session = yield* resolveSession(db, token, start);
        expect(session?.actor.permissions).toEqual([]);
        expect(
          failureTag(
            yield* Effect.exit(
              authorize(
                session?.actor ?? { userId: null, role: "anonymous", permissions: [] },
                "users.manage",
              ),
            ),
          ),
        ).toBe("Forbidden");
      }),
    );
  });

  test("rejects accepting an invitation whose role no longer exists", async () => {
    const result = await run((db) =>
      Effect.gen(function* () {
        const setup = yield* ensureSetupCode(db, start);
        const owner = yield* setupFirstAdmin(
          db,
          {
            code: setup.code ?? "",
            email: "owner@example.com",
            name: "Owner",
            password: "owner-passphrase-delta",
          },
          start,
        );
        const key = yield* loadSecret(target.config.dataDir, { PRESS_SECRET: "n".repeat(64) });
        yield* saveMailSettings(
          db,
          admin,
          { host: "127.0.0.1", port: 2525, encryption: "none", fromAddress: "site@example.com" },
          key,
        );
        const custom = yield* createRole(
          db,
          admin,
          { name: "Temporary", permissions: ["media.manage"] },
          start,
        );
        yield* inviteUser(
          db,
          admin,
          owner.user.id,
          { email: "ghost@example.com", role: custom.key, baseUrl: "https://site.example" },
          start,
        );
        const jobs = yield* listJobs(db, 10);
        const text = (jobs[0]?.payload as { text?: string } | undefined)?.text ?? "";
        return {
          roleKey: custom.key,
          token: decodeURIComponent(/token=([^\s]+)/.exec(text)?.[1] ?? ""),
        };
      }),
    );
    await target.sql(
      `DELETE FROM role_permissions WHERE role_id IN (SELECT id FROM roles WHERE key = '${result.roleKey}')`,
    );
    await target.sql(`DELETE FROM roles WHERE key = '${result.roleKey}'`);
    await run((db) =>
      Effect.gen(function* () {
        const failure = yield* Effect.exit(
          acceptInvitation(
            db,
            { token: result.token, name: "Ghost", password: "ghost-passphrase-alpha" },
            start,
          ),
        );
        expect(failureTag(failure)).toBe("RoleNotFound");
      }),
    );
  });

  test("rejects non-admin callers and unknown role references", async () => {
    await run((db) =>
      Effect.gen(function* () {
        const setup = yield* ensureSetupCode(db, start);
        const owner = yield* setupFirstAdmin(
          db,
          {
            code: setup.code ?? "",
            email: "owner@example.com",
            name: "Owner",
            password: "owner-passphrase-gamma",
          },
          start,
        );
        const editor: Actor = {
          userId: owner.user.id,
          role: "editor",
          permissions: BUILT_IN_ROLE_PERMISSIONS.editor,
        };
        expect(failureTag(yield* Effect.exit(listRoles(db, editor)))).toBe("Forbidden");
        expect(
          failureTag(
            yield* Effect.exit(
              createRole(db, editor, { name: "X", permissions: ["media.manage"] }, start),
            ),
          ),
        ).toBe("Forbidden");
        const key = yield* loadSecret(target.config.dataDir, { PRESS_SECRET: "m".repeat(64) });
        yield* saveMailSettings(
          db,
          admin,
          { host: "127.0.0.1", port: 2525, encryption: "none", fromAddress: "site@example.com" },
          key,
        );
        expect(
          failureTag(
            yield* Effect.exit(
              inviteUser(
                db,
                admin,
                owner.user.id,
                { email: "x@example.com", role: "missing-role", baseUrl: "https://site.example" },
                start,
              ),
            ),
          ),
        ).toBe("RoleNotFound");
      }),
    );
  });
});
