import { and, eq, isNull, lt, ne, or } from "drizzle-orm";
import { Effect } from "effect";
import { type Database, type DatabaseError, newId, publish } from "../../db/index.ts";
import { decryptSecret, encryptSecret, SecretUnavailable } from "../../operations/index.ts";
import { type Actor, authorize } from "../domain/access.ts";
import {
  type Forbidden,
  InvalidCredentials,
  InvalidTwoFactorChallenge,
  InvalidTwoFactorCode,
  InvalidUserInput,
  RateLimited,
  TwoFactorAlreadyEnabled,
  TwoFactorNotEnabled,
  TwoFactorRequired,
  UserNotFound,
} from "../domain/errors.ts";
import {
  formatRecoveryCode,
  generateRecoveryCodes,
  hashRecoveryCode,
  recoveryCodeMatches,
} from "../domain/recovery-code.ts";
import { buildOtpAuthUri, generateTotpSecret, verifyTotpCode } from "../domain/totp.ts";
import {
  beginTwoFactorSetupInput,
  confirmTwoFactorSetupInput,
  disableTwoFactorInput,
  MAX_TWO_FACTOR_ATTEMPTS,
  regenerateRecoveryCodesInput,
  TWO_FACTOR_SETUP_TTL_MS,
  type TwoFactorChallengePurpose,
  type TwoFactorMethod,
  type TwoFactorStatus,
  twoFactorPolicyInput,
  verifyTwoFactorInput,
} from "../domain/two-factor.ts";
import {
  LOGIN_WINDOW_MS,
  MAX_LOGIN_FAILURES,
  SESSION_TTL_MS,
  type UserView,
} from "../domain/user.ts";
import { USER_LOGGED_IN } from "../events.ts";
import { generateToken, hashToken, verifyUserPassword } from "./crypto.ts";
import { identityTables } from "./identity-tables.ts";
import { countRecentFailures } from "./login-attempts.ts";
import { toUserView } from "./setup.ts";

const POLICY_ID = "site";

function invalid(fields: string[]): Effect.Effect<never, InvalidUserInput> {
  return Effect.fail(new InvalidUserInput({ fields }));
}

function readPolicyRequired(db: Database): Effect.Effect<boolean, DatabaseError> {
  const table = identityTables(db.dialect).twoFactorPolicy;
  return db
    .read((q) =>
      q
        .select({ require: table.requireTwoFactor })
        .from(table)
        .where(eq(table.id, POLICY_ID))
        .limit(1),
    )
    .pipe(Effect.map((rows) => rows[0]?.require ?? false));
}

export function getTwoFactorStatus(
  db: Database,
  userId: string,
): Effect.Effect<TwoFactorStatus, DatabaseError> {
  return Effect.gen(function* () {
    const tables = identityTables(db.dialect);
    const rows = yield* db.read((q) =>
      q.select().from(tables.twoFactor).where(eq(tables.twoFactor.userId, userId)).limit(1),
    );
    const row = rows[0];
    const codeRows = yield* db.read((q) =>
      q
        .select({ id: tables.twoFactorRecoveryCodes.id })
        .from(tables.twoFactorRecoveryCodes)
        .where(
          and(
            eq(tables.twoFactorRecoveryCodes.userId, userId),
            isNull(tables.twoFactorRecoveryCodes.usedAt),
          ),
        )
        .limit(100),
    );
    const required = yield* readPolicyRequired(db);
    return {
      enabled: row?.confirmedAt != null,
      required,
      setupPending: row !== undefined && row.confirmedAt === null,
      recoveryCodeCount: codeRows.length,
    };
  });
}

export function resolveTwoFactorChallenge(
  db: Database,
  token: string,
  now: Date = new Date(),
): Effect.Effect<
  { id: string; userId: string; purpose: TwoFactorChallengePurpose } | undefined,
  DatabaseError
> {
  if (!token) return Effect.succeed(undefined);
  const tokenHash = hashToken(token);
  const table = identityTables(db.dialect).twoFactorChallenges;
  return db
    .read((q) => q.select().from(table).where(eq(table.tokenHash, tokenHash)).limit(1))
    .pipe(
      Effect.map((rows) => {
        const row = rows[0];
        if (!row || row.expiresAt.getTime() <= now.getTime()) return undefined;
        if (row.purpose !== "verify" && row.purpose !== "enroll") return undefined;
        return {
          id: row.id,
          userId: row.userId,
          purpose: row.purpose as TwoFactorChallengePurpose,
        };
      }),
    );
}

export function readTwoFactorPolicy(
  db: Database,
  actor: Actor,
): Effect.Effect<{ requireTwoFactor: boolean }, Forbidden | DatabaseError> {
  return Effect.gen(function* () {
    yield* authorize(actor, "site.manage");
    const requireTwoFactor = yield* readPolicyRequired(db);
    return { requireTwoFactor };
  });
}

export function setTwoFactorPolicy(
  db: Database,
  actor: Actor,
  input: unknown,
  now: Date = new Date(),
): Effect.Effect<{ requireTwoFactor: boolean }, Forbidden | InvalidUserInput | DatabaseError> {
  return Effect.gen(function* () {
    yield* authorize(actor, "site.manage");
    const parsed = twoFactorPolicyInput.safeParse(input);
    if (!parsed.success) {
      return yield* invalid(parsed.error.issues.map((issue) => issue.path.join(".") || "form"));
    }
    const table = identityTables(db.dialect).twoFactorPolicy;
    yield* db.transaction((tx) =>
      tx.query((q) =>
        q
          .insert(table)
          .values({
            id: POLICY_ID,
            requireTwoFactor: parsed.data.requireTwoFactor,
            updatedBy: actor.userId,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: table.id,
            set: {
              requireTwoFactor: parsed.data.requireTwoFactor,
              updatedBy: actor.userId,
              updatedAt: now,
            },
          }),
      ),
    );
    return { requireTwoFactor: parsed.data.requireTwoFactor };
  });
}

export function beginTwoFactorSetup(
  db: Database,
  userId: string,
  input: unknown,
  key: Buffer,
  now: Date = new Date(),
  options: { passwordAlreadyVerified?: boolean } = {},
): Effect.Effect<
  { otpauthUri: string; secret: string; expiresAt: Date },
  | InvalidUserInput
  | InvalidCredentials
  | TwoFactorAlreadyEnabled
  | UserNotFound
  | SecretUnavailable
  | DatabaseError
> {
  return Effect.gen(function* () {
    const parsed = beginTwoFactorSetupInput.safeParse(input);
    if (!parsed.success) {
      return yield* invalid(parsed.error.issues.map((issue) => issue.path.join(".") || "form"));
    }
    if (!options.passwordAlreadyVerified && parsed.data.password === undefined) {
      return yield* invalid(["password"]);
    }
    const tables = identityTables(db.dialect);
    const userRows = yield* db.read((q) =>
      q.select().from(tables.users).where(eq(tables.users.id, userId)).limit(1),
    );
    const user = userRows[0];
    if (user?.status !== "active") return yield* Effect.fail(new UserNotFound());
    if (!options.passwordAlreadyVerified) {
      const valid = yield* Effect.promise(() =>
        verifyUserPassword(parsed.data.password ?? "", user.passwordHash),
      );
      if (!valid) return yield* Effect.fail(new InvalidCredentials());
    }
    const existingRows = yield* db.read((q) =>
      q.select().from(tables.twoFactor).where(eq(tables.twoFactor.userId, userId)).limit(1),
    );
    if (existingRows[0]?.confirmedAt != null) {
      return yield* Effect.fail(new TwoFactorAlreadyEnabled());
    }
    const secret = generateTotpSecret();
    const encrypted = yield* Effect.try({
      try: () => encryptSecret(key, secret),
      catch: () => new SecretUnavailable({ reason: "encrypt" }),
    });
    const expiresAt = new Date(now.getTime() + TWO_FACTOR_SETUP_TTL_MS);
    yield* db.transaction((tx) =>
      tx.query((q) =>
        q
          .insert(tables.twoFactor)
          .values({
            id: newId(),
            userId,
            secretEncrypted: encrypted,
            confirmedAt: null,
            setupExpiresAt: expiresAt,
            lastUsedStep: null,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: tables.twoFactor.userId,
            set: {
              secretEncrypted: encrypted,
              confirmedAt: null,
              setupExpiresAt: expiresAt,
              lastUsedStep: null,
              updatedAt: now,
            },
          }),
      ),
    );
    return {
      otpauthUri: buildOtpAuthUri(user.email, secret),
      secret,
      expiresAt,
    };
  });
}

export interface ConfirmTwoFactorResult {
  recoveryCodes: string[];
  user?: UserView;
  sessionToken?: string;
}

export function confirmTwoFactorSetup(
  db: Database,
  params: { userId?: string; challengeToken?: string; code: string },
  key: Buffer,
  now: Date = new Date(),
  keepSessionToken?: string,
): Effect.Effect<
  ConfirmTwoFactorResult,
  | InvalidUserInput
  | InvalidTwoFactorCode
  | InvalidTwoFactorChallenge
  | TwoFactorAlreadyEnabled
  | SecretUnavailable
  | DatabaseError
> {
  return Effect.gen(function* () {
    const parsed = confirmTwoFactorSetupInput.safeParse({ code: params.code });
    if (!parsed.success) {
      return yield* invalid(parsed.error.issues.map((issue) => issue.path.join(".") || "form"));
    }
    const tables = identityTables(db.dialect);
    const challengeToken = params.challengeToken;
    if (!params.userId && !challengeToken) {
      return yield* Effect.fail(new InvalidTwoFactorChallenge());
    }
    const result = yield* db.transaction((tx) =>
      Effect.gen(function* () {
        let userId = params.userId;
        let challengeId: string | undefined;
        if (!userId && challengeToken) {
          const tokenHash = hashToken(challengeToken);
          const rows = yield* tx.query((q) =>
            q
              .select()
              .from(tables.twoFactorChallenges)
              .where(eq(tables.twoFactorChallenges.tokenHash, tokenHash))
              .limit(1),
          );
          const challenge = rows[0];
          if (challenge?.purpose !== "enroll" || challenge.expiresAt.getTime() <= now.getTime()) {
            return yield* Effect.fail(new InvalidTwoFactorChallenge());
          }
          userId = challenge.userId;
          challengeId = challenge.id;
        }
        const targetUserId = userId as string;
        const userRows = yield* tx.query((q) =>
          q.select().from(tables.users).where(eq(tables.users.id, targetUserId)).limit(1),
        );
        const user = userRows[0];
        if (user?.status !== "active") {
          return yield* Effect.fail(new InvalidTwoFactorChallenge());
        }
        const rows = yield* tx.query((q) =>
          q
            .select()
            .from(tables.twoFactor)
            .where(eq(tables.twoFactor.userId, targetUserId))
            .limit(1),
        );
        const row = rows[0];
        if (row?.confirmedAt != null) return yield* Effect.fail(new TwoFactorAlreadyEnabled());
        if (!row || row.setupExpiresAt === null || row.setupExpiresAt.getTime() <= now.getTime()) {
          return row ? { kind: "expired" as const, rowId: row.id } : { kind: "missing" as const };
        }
        const secret = yield* Effect.try({
          try: () => decryptSecret(key, row.secretEncrypted),
          catch: () => new SecretUnavailable({ reason: "decrypt" }),
        });
        const step = verifyTotpCode(secret, parsed.data.code, now, null);
        if (step === undefined) return yield* Effect.fail(new InvalidTwoFactorCode());

        const recoveryCodes = generateRecoveryCodes();
        yield* tx.query((q) =>
          q
            .delete(tables.twoFactorRecoveryCodes)
            .where(eq(tables.twoFactorRecoveryCodes.userId, targetUserId)),
        );
        for (const code of recoveryCodes) {
          yield* tx.query((q) =>
            q.insert(tables.twoFactorRecoveryCodes).values({
              id: newId(),
              userId: targetUserId,
              codeHash: hashRecoveryCode(key, code),
              usedAt: null,
              createdAt: now,
            }),
          );
        }
        yield* tx.query((q) =>
          q
            .update(tables.twoFactor)
            .set({
              confirmedAt: now,
              setupExpiresAt: null,
              lastUsedStep: step,
              updatedAt: now,
            })
            .where(eq(tables.twoFactor.id, row.id)),
        );

        let sessionToken: string | undefined;
        if (challengeToken && challengeId) {
          const deletedChallenge = yield* tx.query((q) =>
            q
              .delete(tables.twoFactorChallenges)
              .where(eq(tables.twoFactorChallenges.id, challengeId))
              .returning({ id: tables.twoFactorChallenges.id }),
          );
          if (deletedChallenge.length === 0) {
            return yield* Effect.fail(new InvalidTwoFactorChallenge());
          }
          yield* tx.query((q) =>
            q.delete(tables.sessions).where(eq(tables.sessions.userId, targetUserId)),
          );
          sessionToken = generateToken();
          yield* tx.query((q) =>
            q.insert(tables.sessions).values({
              id: newId(),
              userId: targetUserId,
              tokenHash: hashToken(sessionToken as string),
              expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
              createdAt: now,
            }),
          );
          yield* publish(tx, {
            type: USER_LOGGED_IN,
            version: 1,
            payload: { userId: targetUserId },
            actorId: targetUserId,
          });
        } else {
          const keepHash = keepSessionToken ? hashToken(keepSessionToken) : undefined;
          if (keepHash) {
            yield* tx.query((q) =>
              q
                .delete(tables.sessions)
                .where(
                  and(
                    eq(tables.sessions.userId, targetUserId),
                    ne(tables.sessions.tokenHash, keepHash),
                  ),
                ),
            );
          } else {
            yield* tx.query((q) =>
              q.delete(tables.sessions).where(eq(tables.sessions.userId, targetUserId)),
            );
          }
        }
        const response: ConfirmTwoFactorResult = { recoveryCodes };
        if (sessionToken) response.sessionToken = sessionToken;
        if (challengeToken) response.user = toUserView(user);
        return { kind: "ok" as const, value: response };
      }),
    );
    if (result.kind !== "ok") {
      if (result.kind === "expired") {
        yield* db.transaction((tx) =>
          tx.query((q) => q.delete(tables.twoFactor).where(eq(tables.twoFactor.id, result.rowId))),
        );
      }
      return yield* Effect.fail(new InvalidTwoFactorChallenge());
    }
    return result.value;
  });
}

function findRecoveryCode(
  codes: { id: string; codeHash: string }[],
  key: Buffer,
  code: string,
): { id: string } | undefined {
  for (const item of codes) {
    if (recoveryCodeMatches(key, code, item.codeHash)) return { id: item.id };
  }
  return undefined;
}

export function verifyTwoFactor(
  db: Database,
  input: unknown,
  key: Buffer,
  now: Date = new Date(),
): Effect.Effect<
  { user: UserView; sessionToken: string },
  InvalidTwoFactorCode | InvalidTwoFactorChallenge | RateLimited | SecretUnavailable | DatabaseError
> {
  return Effect.gen(function* () {
    const parsed = verifyTwoFactorInput.safeParse(input);
    if (!parsed.success) return yield* Effect.fail(new InvalidTwoFactorChallenge());
    const { challengeToken, method, code, ip } = parsed.data;
    const tokenHash = hashToken(challengeToken);
    const identity = identityTables(db.dialect);
    const challengeRows = yield* db.read((q) =>
      q
        .select()
        .from(identity.twoFactorChallenges)
        .where(eq(identity.twoFactorChallenges.tokenHash, tokenHash))
        .limit(1),
    );
    const challenge = challengeRows[0];
    if (challenge?.purpose !== "verify" || challenge.expiresAt.getTime() <= now.getTime()) {
      if (challenge && challenge.expiresAt.getTime() <= now.getTime()) {
        yield* db.transaction((tx) =>
          tx.query((q) =>
            q
              .delete(identity.twoFactorChallenges)
              .where(eq(identity.twoFactorChallenges.id, challenge.id)),
          ),
        );
      }
      return yield* Effect.fail(new InvalidTwoFactorChallenge());
    }
    const userRows = yield* db.read((q) =>
      q.select().from(identity.users).where(eq(identity.users.id, challenge.userId)).limit(1),
    );
    const user = userRows[0];
    if (user?.status !== "active") {
      return yield* Effect.fail(new InvalidTwoFactorChallenge());
    }

    const since = new Date(now.getTime() - LOGIN_WINDOW_MS);
    const emailFailures = yield* countRecentFailures(db, "email", user.email, since);
    const ipFailures = yield* countRecentFailures(db, "ip", ip, since);
    if (
      challenge.attempts >= MAX_TWO_FACTOR_ATTEMPTS ||
      emailFailures >= MAX_LOGIN_FAILURES ||
      ipFailures >= MAX_LOGIN_FAILURES
    ) {
      yield* db.transaction((tx) =>
        tx.query((q) =>
          q
            .delete(identity.twoFactorChallenges)
            .where(eq(identity.twoFactorChallenges.id, challenge.id)),
        ),
      );
      return yield* Effect.fail(new RateLimited());
    }

    const tfRows = yield* db.read((q) =>
      q.select().from(identity.twoFactor).where(eq(identity.twoFactor.userId, user.id)).limit(1),
    );
    const tfRow = tfRows[0];
    if (!tfRow || tfRow.confirmedAt === null) {
      return yield* Effect.fail(new InvalidTwoFactorChallenge());
    }

    let matchedStep: number | undefined;
    let recoveryId: string | undefined;
    if (method === "totp") {
      const secret = yield* Effect.try({
        try: () => decryptSecret(key, tfRow.secretEncrypted),
        catch: () => new SecretUnavailable({ reason: "decrypt" }),
      });
      matchedStep = verifyTotpCode(secret, code, now, tfRow.lastUsedStep);
    } else {
      const codes = yield* db.read((q) =>
        q
          .select({
            id: identity.twoFactorRecoveryCodes.id,
            codeHash: identity.twoFactorRecoveryCodes.codeHash,
          })
          .from(identity.twoFactorRecoveryCodes)
          .where(
            and(
              eq(identity.twoFactorRecoveryCodes.userId, user.id),
              isNull(identity.twoFactorRecoveryCodes.usedAt),
            ),
          )
          .limit(20),
      );
      recoveryId = findRecoveryCode(codes, key, code)?.id;
    }

    const failed = method === "totp" ? matchedStep === undefined : recoveryId === undefined;
    if (failed) {
      const attemptNumber = challenge.attempts + 1;
      yield* db.transaction((tx) =>
        Effect.gen(function* () {
          const attemptsTable = identity.loginAttempts;
          yield* tx.query((q) =>
            q.insert(attemptsTable).values([
              { id: newId(), scope: "email", key: user.email, attemptedAt: now },
              { id: newId(), scope: "ip", key: ip, attemptedAt: now },
            ]),
          );
          if (attemptNumber >= MAX_TWO_FACTOR_ATTEMPTS) {
            yield* tx.query((q) =>
              q
                .delete(identity.twoFactorChallenges)
                .where(eq(identity.twoFactorChallenges.id, challenge.id)),
            );
          } else {
            yield* tx.query((q) =>
              q
                .update(identity.twoFactorChallenges)
                .set({ attempts: attemptNumber })
                .where(eq(identity.twoFactorChallenges.id, challenge.id)),
            );
          }
        }),
      );
      if (attemptNumber >= MAX_TWO_FACTOR_ATTEMPTS) return yield* Effect.fail(new RateLimited());
      return yield* Effect.fail(new InvalidTwoFactorCode());
    }

    const sessionToken = generateToken();
    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        if (method === "totp" && matchedStep !== undefined) {
          const updated = yield* tx.query((q) =>
            q
              .update(identity.twoFactor)
              .set({ lastUsedStep: matchedStep, updatedAt: now })
              .where(
                and(
                  eq(identity.twoFactor.id, tfRow.id),
                  or(
                    isNull(identity.twoFactor.lastUsedStep),
                    lt(identity.twoFactor.lastUsedStep, matchedStep),
                  ),
                ),
              )
              .returning({ id: identity.twoFactor.id }),
          );
          if (updated.length === 0) return yield* Effect.fail(new InvalidTwoFactorCode());
        } else if (method === "recovery" && recoveryId) {
          const consumed = yield* tx.query((q) =>
            q
              .update(identity.twoFactorRecoveryCodes)
              .set({ usedAt: now })
              .where(
                and(
                  eq(identity.twoFactorRecoveryCodes.id, recoveryId),
                  isNull(identity.twoFactorRecoveryCodes.usedAt),
                ),
              )
              .returning({ id: identity.twoFactorRecoveryCodes.id }),
          );
          if (consumed.length === 0) return yield* Effect.fail(new InvalidTwoFactorCode());
        }
        const claimed = yield* tx.query((q) =>
          q
            .delete(identity.twoFactorChallenges)
            .where(eq(identity.twoFactorChallenges.id, challenge.id))
            .returning({ id: identity.twoFactorChallenges.id }),
        );
        if (claimed.length === 0) return yield* Effect.fail(new InvalidTwoFactorChallenge());
        yield* tx.query((q) =>
          q
            .delete(identity.loginAttempts)
            .where(
              and(
                eq(identity.loginAttempts.scope, "email"),
                eq(identity.loginAttempts.key, user.email),
              ),
            ),
        );
        yield* tx.query((q) =>
          q.insert(identity.sessions).values({
            id: newId(),
            userId: user.id,
            tokenHash: hashToken(sessionToken),
            expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
            createdAt: now,
          }),
        );
        yield* publish(tx, {
          type: USER_LOGGED_IN,
          version: 1,
          payload: { userId: user.id },
          actorId: user.id,
        });
      }),
    );
    return { user: toUserView(user), sessionToken };
  });
}

function verifySecondFactor(
  db: Database,
  userId: string,
  method: TwoFactorMethod,
  code: string,
  key: Buffer,
  now: Date,
): Effect.Effect<"ok" | "invalid" | "not_enabled", SecretUnavailable | DatabaseError> {
  return Effect.gen(function* () {
    const identity = identityTables(db.dialect);
    const rows = yield* db.read((q) =>
      q.select().from(identity.twoFactor).where(eq(identity.twoFactor.userId, userId)).limit(1),
    );
    const row = rows[0];
    if (!row || row.confirmedAt === null) return "not_enabled" as const;
    if (method === "totp") {
      const secret = yield* Effect.try({
        try: () => decryptSecret(key, row.secretEncrypted),
        catch: () => new SecretUnavailable({ reason: "decrypt" }),
      });
      return verifyTotpCode(secret, code, now, null) === undefined
        ? ("invalid" as const)
        : ("ok" as const);
    }
    const codes = yield* db.read((q) =>
      q
        .select({
          id: identity.twoFactorRecoveryCodes.id,
          codeHash: identity.twoFactorRecoveryCodes.codeHash,
        })
        .from(identity.twoFactorRecoveryCodes)
        .where(
          and(
            eq(identity.twoFactorRecoveryCodes.userId, userId),
            isNull(identity.twoFactorRecoveryCodes.usedAt),
          ),
        )
        .limit(20),
    );
    return findRecoveryCode(codes, key, code) ? ("ok" as const) : ("invalid" as const);
  });
}

export function disableTwoFactor(
  db: Database,
  userId: string,
  input: unknown,
  key: Buffer,
  now: Date = new Date(),
  keepSessionToken?: string,
): Effect.Effect<
  void,
  | InvalidUserInput
  | InvalidCredentials
  | InvalidTwoFactorCode
  | TwoFactorNotEnabled
  | TwoFactorRequired
  | SecretUnavailable
  | DatabaseError
> {
  return Effect.gen(function* () {
    const parsed = disableTwoFactorInput.safeParse(input);
    if (!parsed.success) {
      return yield* invalid(parsed.error.issues.map((issue) => issue.path.join(".") || "form"));
    }
    const tables = identityTables(db.dialect);
    const userRows = yield* db.read((q) =>
      q.select().from(tables.users).where(eq(tables.users.id, userId)).limit(1),
    );
    const user = userRows[0];
    if (user?.status !== "active") return yield* Effect.fail(new InvalidCredentials());
    const validPassword = yield* Effect.promise(() =>
      verifyUserPassword(parsed.data.password, user.passwordHash),
    );
    if (!validPassword) return yield* Effect.fail(new InvalidCredentials());
    const outcome = yield* verifySecondFactor(
      db,
      userId,
      parsed.data.method,
      parsed.data.code,
      key,
      now,
    );
    if (outcome === "not_enabled") return yield* Effect.fail(new TwoFactorNotEnabled());
    if (outcome === "invalid") return yield* Effect.fail(new InvalidTwoFactorCode());
    const required = yield* readPolicyRequired(db);
    if (required) return yield* Effect.fail(new TwoFactorRequired());
    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        yield* tx.query((q) =>
          q
            .delete(tables.twoFactorRecoveryCodes)
            .where(eq(tables.twoFactorRecoveryCodes.userId, userId)),
        );
        yield* tx.query((q) =>
          q.delete(tables.twoFactor).where(eq(tables.twoFactor.userId, userId)),
        );
        yield* tx.query((q) =>
          q.delete(tables.twoFactorChallenges).where(eq(tables.twoFactorChallenges.userId, userId)),
        );
        if (keepSessionToken) {
          yield* tx.query((q) =>
            q
              .delete(tables.sessions)
              .where(
                and(
                  eq(tables.sessions.userId, userId),
                  ne(tables.sessions.tokenHash, hashToken(keepSessionToken)),
                ),
              ),
          );
        } else {
          yield* tx.query((q) =>
            q.delete(tables.sessions).where(eq(tables.sessions.userId, userId)),
          );
        }
      }),
    );
  });
}

export function regenerateRecoveryCodes(
  db: Database,
  userId: string,
  input: unknown,
  key: Buffer,
  now: Date = new Date(),
): Effect.Effect<
  { recoveryCodes: string[] },
  InvalidUserInput | InvalidCredentials | TwoFactorNotEnabled | DatabaseError
> {
  return Effect.gen(function* () {
    const parsed = regenerateRecoveryCodesInput.safeParse(input);
    if (!parsed.success) {
      return yield* invalid(parsed.error.issues.map((issue) => issue.path.join(".") || "form"));
    }
    const tables = identityTables(db.dialect);
    const userRows = yield* db.read((q) =>
      q.select().from(tables.users).where(eq(tables.users.id, userId)).limit(1),
    );
    const user = userRows[0];
    if (user?.status !== "active") return yield* Effect.fail(new InvalidCredentials());
    const validPassword = yield* Effect.promise(() =>
      verifyUserPassword(parsed.data.password, user.passwordHash),
    );
    if (!validPassword) return yield* Effect.fail(new InvalidCredentials());
    const tfRows = yield* db.read((q) =>
      q.select().from(tables.twoFactor).where(eq(tables.twoFactor.userId, userId)).limit(1),
    );
    if (tfRows[0]?.confirmedAt == null) return yield* Effect.fail(new TwoFactorNotEnabled());
    const recoveryCodes = generateRecoveryCodes();
    yield* db.transaction((tx) =>
      Effect.gen(function* () {
        yield* tx.query((q) =>
          q
            .delete(tables.twoFactorRecoveryCodes)
            .where(eq(tables.twoFactorRecoveryCodes.userId, userId)),
        );
        for (const code of recoveryCodes) {
          yield* tx.query((q) =>
            q.insert(tables.twoFactorRecoveryCodes).values({
              id: newId(),
              userId,
              codeHash: hashRecoveryCode(key, code),
              usedAt: null,
              createdAt: now,
            }),
          );
        }
        yield* tx.query((q) =>
          q
            .update(tables.twoFactor)
            .set({ updatedAt: now })
            .where(eq(tables.twoFactor.userId, userId)),
        );
      }),
    );
    return { recoveryCodes: recoveryCodes.map((code) => formatRecoveryCode(code)) };
  });
}
