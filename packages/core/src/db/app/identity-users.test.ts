import { Effect, Exit } from "effect";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  type Actor,
  acceptInvitation,
  BUILT_IN_ROLE_PERMISSIONS,
  deleteUser,
  ensureSetupCode,
  INVITE_TTL_MS,
  inviteUser,
  listUsers,
  login,
  ROLES,
  resolveSession,
  setUserStatus,
  setupFirstAdmin,
} from "../../identity/index.ts";
import { listJobs, loadSecret, MAIL_JOB, saveMailSettings } from "../../operations/index.ts";
import { TARGETS, type Target, withDatabase } from "../testing/targets.ts";
import type { Database } from "./database.ts";

const admin: Actor = { userId: null, role: "admin", permissions: BUILT_IN_ROLE_PERMISSIONS.admin };
const actorFor = (role: string): Actor => ({
  userId: null,
  role,
  permissions:
    role in BUILT_IN_ROLE_PERMISSIONS
      ? BUILT_IN_ROLE_PERMISSIONS[role as keyof typeof BUILT_IN_ROLE_PERMISSIONS]
      : [],
});

function failureTag<A, E extends { _tag: string }>(exit: Exit.Exit<A, E>): string | undefined {
  if (!Exit.isFailure(exit)) return undefined;
  const reason = exit.cause.reasons[0];
  return reason && reason._tag === "Fail" ? reason.error._tag : undefined;
}

describe.each(TARGETS)("identity invitations and user management on $name", ({ create }) => {
  let target: Target;
  const run = <A, E>(use: (db: Database) => Effect.Effect<A, E>) =>
    withDatabase(target.config, (db) => db.migrate().pipe(Effect.andThen(use(db))));

  beforeEach(async () => {
    target = await create();
  });
  afterEach(() => target.remove());

  test("invites, accepts, lists, disables, deletes users, and protects the last active admin", async () => {
    const start = new Date("2026-12-29T00:00:00.000Z");
    const adminPass = "admin-passphrase-alpha";
    const editorPass = "editor-passphrase-beta";

    const inviteToken = await run((db) =>
      Effect.gen(function* () {
        const setup = yield* ensureSetupCode(db, start);
        const owner = yield* setupFirstAdmin(
          db,
          {
            code: setup.code ?? "",
            email: "owner@example.com",
            name: "Owner",
            password: adminPass,
          },
          start,
        );

        // Inviting before mail settings exist fails with MailNotConfigured.
        const noMail = yield* Effect.exit(
          inviteUser(
            db,
            admin,
            owner.user.id,
            { email: "editor@example.com", role: "editor", baseUrl: "https://site.example" },
            start,
          ),
        );
        expect(failureTag(noMail)).toBe("MailNotConfigured");

        // Configure mail settings, then invite an editor.
        const key = yield* loadSecret(target.config.dataDir, { PRESS_SECRET: "b".repeat(64) });
        yield* saveMailSettings(
          db,
          admin,
          {
            host: "127.0.0.1",
            port: 2525,
            encryption: "none",
            fromAddress: "site@example.com",
          },
          key,
        );

        // Cannot invite an already-registered email.
        const duplicate = yield* Effect.exit(
          inviteUser(
            db,
            admin,
            owner.user.id,
            { email: "owner@example.com", role: "editor", baseUrl: "https://site.example" },
            start,
          ),
        );
        expect(failureTag(duplicate)).toBe("EmailTaken");

        const invited = yield* inviteUser(
          db,
          admin,
          owner.user.id,
          { email: "Editor@Example.com", role: "editor", baseUrl: "https://site.example" },
          start,
        );
        expect(invited.id.length).toBeGreaterThan(0);

        const jobs = yield* listJobs(db, 10);
        expect(jobs).toHaveLength(1);
        expect(jobs[0]?.type).toBe(MAIL_JOB);
        const payload = jobs[0]?.payload as { to: string; text: string };
        expect(payload.to).toBe("editor@example.com");
        const match = /token=([^\s]+)/.exec(payload.text);
        const token = decodeURIComponent(match?.[1] ?? "");
        expect(token.length).toBeGreaterThan(20);

        // Expired invitation is rejected.
        const expired = yield* Effect.exit(
          acceptInvitation(
            db,
            { token, name: "Editor", password: editorPass },
            new Date(start.getTime() + INVITE_TTL_MS + 1000),
          ),
        );
        expect(failureTag(expired)).toBe("InvalidToken");

        // Accepting creates active user + session.
        const accepted = yield* acceptInvitation(
          db,
          { token, name: "Editor One", password: editorPass },
          new Date(start.getTime() + 1000),
        );
        expect(accepted.user.email).toBe("editor@example.com");
        expect(accepted.user.role).toBe("editor");
        expect(accepted.user.status).toBe("active");

        // Reusing token fails.
        const reused = yield* Effect.exit(
          acceptInvitation(
            db,
            { token, name: "Editor Two", password: editorPass },
            new Date(start.getTime() + 2000),
          ),
        );
        expect(failureTag(reused)).toBe("InvalidToken");

        // Cursor pagination lists both users without password hashes.
        const page1 = yield* listUsers(db, admin, { limit: 1 });
        expect(page1.items).toHaveLength(1);
        expect(page1.nextCursor).toBeDefined();
        const page2 = yield* listUsers(db, admin, { cursor: page1.nextCursor, limit: 10 });
        expect(page2.items).toHaveLength(1);
        expect(JSON.stringify([page1, page2])).not.toContain(adminPass);
        expect(JSON.stringify([page1, page2])).not.toContain(editorPass);

        // Disabling editor revokes their session immediately and blocks login.
        const disabled = yield* setUserStatus(db, admin, accepted.user.id, "disabled", start);
        expect(disabled.status).toBe("disabled");
        expect(yield* resolveSession(db, accepted.sessionToken, start)).toBeUndefined();

        const blockedLogin = yield* Effect.exit(
          login(db, { email: "editor@example.com", password: editorPass, ip: "10.0.0.1" }, start),
        );
        expect(failureTag(blockedLogin)).toBe("InvalidCredentials");

        // P4: Disabling or deleting the last active admin is refused.
        const disableLast = yield* Effect.exit(
          setUserStatus(db, admin, owner.user.id, "disabled", start),
        );
        expect(failureTag(disableLast)).toBe("LastAdmin");
        const deleteLast = yield* Effect.exit(deleteUser(db, admin, owner.user.id));
        expect(failureTag(deleteLast)).toBe("LastAdmin");

        // Deleting the editor succeeds and removes them from listUsers.
        yield* deleteUser(db, admin, accepted.user.id);
        const remaining = yield* listUsers(db, admin);
        expect(remaining.items).toHaveLength(1);
        expect(remaining.items[0]?.id).toBe(owner.user.id);

        return token;
      }),
    );

    // Deleting the user also removes their invitations.
    const rows = await target.rows("SELECT token_hash FROM invitations");
    expect(rows).toHaveLength(0);
    expect(JSON.stringify(rows)).not.toContain(inviteToken);
  });

  test("rejects every non-admin role with Forbidden and leaves data unchanged", async () => {
    const start = new Date("2026-12-29T00:00:00.000Z");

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

        for (const role of ROLES) {
          if (role === "admin") continue;
          const actor = actorFor(role);

          expect(failureTag(yield* Effect.exit(listUsers(db, actor)))).toBe("Forbidden");
          expect(
            failureTag(
              yield* Effect.exit(
                inviteUser(
                  db,
                  actor,
                  owner.user.id,
                  { email: "new@example.com", role: "author", baseUrl: "https://site.example" },
                  start,
                ),
              ),
            ),
          ).toBe("Forbidden");
          expect(
            failureTag(
              yield* Effect.exit(setUserStatus(db, actor, owner.user.id, "disabled", start)),
            ),
          ).toBe("Forbidden");
          expect(failureTag(yield* Effect.exit(deleteUser(db, actor, owner.user.id)))).toBe(
            "Forbidden",
          );
        }

        const listed = yield* listUsers(db, admin);
        expect(listed.items).toHaveLength(1);
        expect(listed.items[0]?.status).toBe("active");
      }),
    );
  });

  test("handles re-enabling, two-admin demotion, invalid IDs/cursors, NaN limit, and invite cleanup on delete", async () => {
    const start = new Date("2026-12-29T00:00:00.000Z");
    const pass = "second-admin-passphrase";

    await run((db) =>
      Effect.gen(function* () {
        const setup = yield* ensureSetupCode(db, start);
        const owner = yield* setupFirstAdmin(
          db,
          { code: setup.code ?? "", email: "owner@example.com", name: "Owner", password: pass },
          start,
        );
        const key = yield* loadSecret(target.config.dataDir, { PRESS_SECRET: "c".repeat(64) });
        yield* saveMailSettings(
          db,
          admin,
          { host: "127.0.0.1", port: 2525, encryption: "none", fromAddress: "site@example.com" },
          key,
        );

        // Non-UUID and nonexistent UUID return UserNotFound on both dialects.
        expect(
          failureTag(yield* Effect.exit(setUserStatus(db, admin, "not-a-uuid", "disabled"))),
        ).toBe("UserNotFound");
        expect(failureTag(yield* Effect.exit(deleteUser(db, admin, "not-a-uuid")))).toBe(
          "UserNotFound",
        );
        expect(
          failureTag(
            yield* Effect.exit(deleteUser(db, admin, "01900000-0000-7000-8000-000000000000")),
          ),
        ).toBe("UserNotFound");

        // Bad cursor fails with InvalidUserInput; NaN limit falls back to default.
        expect(failureTag(yield* Effect.exit(listUsers(db, admin, { cursor: "not-a-uuid" })))).toBe(
          "InvalidUserInput",
        );
        const nanPage = yield* listUsers(db, admin, { limit: Number.NaN });
        expect(nanPage.items).toHaveLength(1);

        // Invite a second admin twice, accept the first, then disable -> re-enable -> delete.
        yield* inviteUser(
          db,
          admin,
          owner.user.id,
          { email: "second@example.com", role: "admin", baseUrl: "https://site.example" },
          start,
        );
        yield* inviteUser(
          db,
          admin,
          owner.user.id,
          { email: "second@example.com", role: "admin", baseUrl: "https://site.example" },
          start,
        );
        const jobs = yield* listJobs(db, 10);
        const text1 = (jobs[0]?.payload as { text?: string } | undefined)?.text ?? "";
        const text2 = (jobs[1]?.payload as { text?: string } | undefined)?.text ?? "";
        const token1 = decodeURIComponent(/token=([^\s]+)/.exec(text1)?.[1] ?? "");
        const token2 = decodeURIComponent(/token=([^\s]+)/.exec(text2)?.[1] ?? "");

        const second = yield* acceptInvitation(
          db,
          { token: token1, name: "Second Admin", password: pass },
          start,
        );

        // With 2 active admins, disabling one succeeds, then re-enabling lets them log in again.
        yield* setUserStatus(db, admin, second.user.id, "disabled", start);
        expect(
          failureTag(
            yield* Effect.exit(setUserStatus(db, admin, owner.user.id, "disabled", start)),
          ),
        ).toBe("LastAdmin");

        const reenabled = yield* setUserStatus(db, admin, second.user.id, "active", start);
        expect(reenabled.status).toBe("active");
        const loggedInResult = yield* login(
          db,
          { email: "second@example.com", password: pass, ip: "10.0.0.5" },
          start,
        );
        if (loggedInResult.kind !== "session") throw new Error("expected session");
        expect(loggedInResult.user.id).toBe(second.user.id);

        // Deleting second admin also removes their unaccepted invitation token2.
        yield* deleteUser(db, admin, second.user.id);
        expect(
          failureTag(
            yield* Effect.exit(
              acceptInvitation(db, { token: token2, name: "Ghost", password: pass }, start),
            ),
          ),
        ).toBe("InvalidToken");
      }),
    );
  });
});
