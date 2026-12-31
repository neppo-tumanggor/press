import {
  type Actor,
  acceptInvitation,
  beginTwoFactorSetup,
  confirmPasswordReset,
  confirmTwoFactorSetup,
  createRole,
  deleteRole,
  deleteUser,
  disableTwoFactor,
  getTwoFactorStatus,
  InvalidTwoFactorChallenge,
  inviteUser,
  listRoles,
  listUsers,
  loadSecret,
  login,
  logout,
  openDatabase,
  type RoleView,
  readConfig,
  readTwoFactorPolicy,
  regenerateRecoveryCodes,
  requestPasswordReset,
  resolveTwoFactorChallenge,
  setTwoFactorPolicy,
  setUserRole,
  setUserStatus,
  setupFirstAdmin,
  type UserView,
  updateRole,
  verifyTwoFactor,
} from "@press/core";
import { Effect } from "effect";
import { z } from "zod";
import {
  checkCsrf,
  clearSessionCookie,
  clearTwoFactorCookie,
  clientIp,
  lookupRequestSession,
  publicBaseUrl,
  readSessionCookie,
  readTwoFactorCookie,
  sessionSetCookie,
  twoFactorSetCookie,
} from "./session.ts";

const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
} as const;

const resetRequestBody = z.strictObject({ email: z.string() });
const inviteBody = z.strictObject({ email: z.string(), role: z.string() });
const statusBody = z.strictObject({ status: z.string() });
const userRoleBody = z.strictObject({ role: z.string() });
const roleBody = z.strictObject({
  name: z.string(),
  description: z.string().optional(),
  permissions: z.array(z.string()),
});
const rolePatchBody = z
  .strictObject({
    name: z.string().optional(),
    description: z.string().optional(),
    permissions: z.array(z.string()).optional(),
  })
  .refine(
    (value) =>
      value.name !== undefined ||
      value.description !== undefined ||
      value.permissions !== undefined,
  );

function json(body: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: extraHeaders ? { ...HEADERS, ...extraHeaders } : HEADERS,
  });
}

function errorResponse(
  status: number,
  code: string,
  message: string,
  fields?: Record<string, string>,
): Response {
  return json({ error: fields ? { code, message, fields } : { code, message } }, status);
}

function fieldMap(fields: readonly string[]): Record<string, string> {
  const result: Record<string, string> = {};
  for (const field of fields) result[field] = "invalid";
  return result;
}

function serializeUser(user: UserView) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    status: user.status,
    locale: user.locale,
    createdAt: user.createdAt.toISOString(),
  };
}

function serializeRole(role: RoleView) {
  return {
    id: role.id,
    key: role.key,
    name: role.name,
    ...(role.description === undefined ? {} : { description: role.description }),
    builtIn: role.builtIn,
    permissions: role.permissions,
    createdAt: role.createdAt.toISOString(),
    updatedAt: role.updatedAt.toISOString(),
  };
}

async function readJson(request: Request): Promise<{ ok: true; value: unknown } | { ok: false }> {
  try {
    return { ok: true, value: await request.json() };
  } catch {
    return { ok: false };
  }
}

function mapIdentityError(error: unknown): Response {
  if (error && typeof error === "object" && "_tag" in error) {
    const tag = (error as { _tag: unknown })._tag;
    if (tag === "Forbidden") {
      return errorResponse(403, "forbidden", "You do not have permission for this action.");
    }
    if (tag === "InvalidSetupCode") {
      return errorResponse(400, "invalid_setup_code", "The setup code is not valid.");
    }
    if (tag === "AlreadyInitialized") {
      return errorResponse(409, "already_initialized", "Press already has an admin account.");
    }
    if (tag === "InvalidUserInput" && "fields" in error && Array.isArray(error.fields)) {
      return errorResponse(
        400,
        "invalid_input",
        "The submitted values are not valid.",
        fieldMap(error.fields as string[]),
      );
    }
    if (tag === "InvalidCredentials") {
      return errorResponse(401, "invalid_credentials", "Email or password is not valid.");
    }
    if (tag === "RateLimited") {
      return errorResponse(
        429,
        "rate_limited",
        "Too many failed login attempts. Try again in 15 minutes.",
      );
    }
    if (tag === "InvalidToken") {
      return errorResponse(400, "invalid_token", "The token is not valid or has expired.");
    }
    if (tag === "EmailTaken") {
      return errorResponse(409, "email_taken", "An account with this email already exists.");
    }
    if (tag === "MailNotConfigured") {
      return errorResponse(409, "mail_not_configured", "Mail settings have not been saved yet.");
    }
    if (tag === "LastAdmin") {
      return errorResponse(409, "last_admin", "At least one active admin must remain.");
    }
    if (tag === "UserNotFound") {
      return errorResponse(404, "user_not_found", "The user was not found.");
    }
    if (tag === "RoleNotFound") {
      return errorResponse(404, "role_not_found", "The role was not found.");
    }
    if (tag === "RoleNameTaken") {
      return errorResponse(409, "role_name_taken", "A role with this name already exists.");
    }
    if (tag === "RoleInUse") {
      return errorResponse(409, "role_in_use", "The role is still in use.");
    }
    if (tag === "BuiltInRoleImmutable") {
      return errorResponse(
        409,
        "built_in_role_immutable",
        "Built-in roles cannot be changed or deleted.",
      );
    }
    if (tag === "InvalidTwoFactorCode") {
      return errorResponse(401, "invalid_two_factor_code", "The verification code is not valid.");
    }
    if (tag === "InvalidTwoFactorChallenge") {
      return errorResponse(
        401,
        "invalid_two_factor_challenge",
        "The verification session is not valid or has expired.",
      );
    }
    if (tag === "TwoFactorAlreadyEnabled") {
      return errorResponse(
        409,
        "two_factor_already_enabled",
        "Two-step verification is already enabled.",
      );
    }
    if (tag === "TwoFactorNotEnabled") {
      return errorResponse(409, "two_factor_not_enabled", "Two-step verification is not enabled.");
    }
    if (tag === "TwoFactorRequired") {
      return errorResponse(
        409,
        "two_factor_required",
        "Two-step verification is required for this site.",
      );
    }
    if (tag === "TwoFactorSetupRequired") {
      return errorResponse(
        403,
        "two_factor_setup_required",
        "Two-step verification must be set up first.",
      );
    }
    if (tag === "SecretUnavailable") {
      return errorResponse(503, "unavailable", "Service is temporarily unavailable.");
    }
  }
  return errorResponse(503, "unavailable", "Service is temporarily unavailable.");
}

async function runScoped<A>(
  program: Effect.Effect<A, unknown, never>,
  onSuccess: (value: A) => Response,
  onError?: (error: unknown) => Response | undefined,
): Promise<Response> {
  const exit = await Effect.runPromiseExit(program);
  if (exit._tag === "Success") return onSuccess(exit.value);
  const reason = exit.cause.reasons[0];
  const error = reason && reason._tag === "Fail" ? reason.error : undefined;
  return onError?.(error) ?? mapIdentityError(error);
}

function withCookies(response: Response, cookies: (string | undefined)[]): Response {
  for (const cookie of cookies) {
    if (cookie) response.headers.append("set-cookie", cookie);
  }
  return response;
}

async function readJsonObject(
  request: Request,
): Promise<{ ok: true; value: Record<string, unknown> } | { ok: false; response: Response }> {
  const parsed = await readJson(request);
  if (
    !parsed.ok ||
    !parsed.value ||
    typeof parsed.value !== "object" ||
    Array.isArray(parsed.value)
  ) {
    return {
      ok: false,
      response: errorResponse(400, "invalid_json", "Request body must be valid JSON."),
    };
  }
  return { ok: true, value: parsed.value as Record<string, unknown> };
}

export async function getAuthSession(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  const session = await lookupRequestSession(request, env);
  if (!session.ok) {
    return errorResponse(503, "unavailable", "Service is temporarily unavailable.");
  }
  return json({
    initialized: session.initialized,
    user: session.user ? serializeUser(session.user) : null,
    permissions: session.actor?.permissions ?? [],
    twoFactor: session.twoFactor,
    challenge: session.challenge,
  });
}

export async function postAuthSetup(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const parsed = await readJson(request);
  if (!parsed.ok) {
    return errorResponse(400, "invalid_json", "Request body must be valid JSON.");
  }
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    return yield* setupFirstAdmin(db, parsed.value);
  }).pipe(Effect.scoped);

  return runScoped(program, ({ user, sessionToken }) =>
    json({ user: serializeUser(user) }, 201, {
      "set-cookie": sessionSetCookie(sessionToken, request, env),
    }),
  );
}

export async function postAuthLogin(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const parsed = await readJson(request);
  if (!parsed.ok || !parsed.value || typeof parsed.value !== "object") {
    return errorResponse(400, "invalid_json", "Request body must be valid JSON.");
  }
  const body = parsed.value as Record<string, unknown>;
  const ip = clientIp(request, env);
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    return yield* login(db, {
      email: body.email,
      password: body.password,
      ip,
    });
  }).pipe(Effect.scoped);

  return runScoped(program, (result) => {
    if (result.kind === "challenge") {
      return json({ twoFactor: { action: result.action } }, 200, {
        "set-cookie": twoFactorSetCookie(result.challengeToken, request, env),
      });
    }
    return json({ user: serializeUser(result.user) }, 200, {
      "set-cookie": sessionSetCookie(result.sessionToken, request, env),
    });
  });
}

export async function postAuthLogout(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const token = readSessionCookie(request);
  const clearResponse = () => {
    const response = new Response(null, {
      status: 204,
      headers: { "cache-control": "no-store" },
    });
    response.headers.append("set-cookie", clearSessionCookie(request, env));
    response.headers.append("set-cookie", clearTwoFactorCookie(request, env));
    return response;
  };
  if (!token) return clearResponse();

  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    yield* logout(db, token);
  }).pipe(Effect.scoped);

  return runScoped(program, clearResponse);
}

export async function postPasswordResetRequest(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const baseUrl = publicBaseUrl(request, env);
  if (!baseUrl) {
    return errorResponse(400, "invalid_origin", "Request host is not valid.");
  }
  const parsed = await readJson(request);
  if (!parsed.ok) {
    return errorResponse(400, "invalid_json", "Request body must be valid JSON.");
  }
  const body = resetRequestBody.safeParse(parsed.value);
  if (!body.success) {
    return errorResponse(400, "invalid_input", "The submitted values are not valid.", {
      email: "invalid",
    });
  }
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    yield* requestPasswordReset(db, {
      email: body.data.email,
      baseUrl,
    });
  }).pipe(Effect.scoped);

  return runScoped(program, () => json({ ok: true }, 202));
}

export async function postPasswordResetConfirm(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const parsed = await readJson(request);
  if (!parsed.ok) {
    return errorResponse(400, "invalid_json", "Request body must be valid JSON.");
  }
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    yield* confirmPasswordReset(db, parsed.value);
  }).pipe(Effect.scoped);

  return runScoped(program, () => json({ ok: true }, 200));
}

export async function postInviteAccept(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const parsed = await readJson(request);
  if (!parsed.ok) {
    return errorResponse(400, "invalid_json", "Request body must be valid JSON.");
  }
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    return yield* acceptInvitation(db, parsed.value);
  }).pipe(Effect.scoped);

  return runScoped(program, ({ user, sessionToken }) =>
    json({ user: serializeUser(user) }, 201, {
      "set-cookie": sessionSetCookie(sessionToken, request, env),
    }),
  );
}

export async function postTwoFactorVerify(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;
  const challengeToken = readTwoFactorCookie(request) ?? "";
  const ip = clientIp(request, env);
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    const key = yield* loadSecret(config.dataDir, env);
    return yield* verifyTwoFactor(db, { ...parsed.value, challengeToken, ip }, key);
  }).pipe(Effect.scoped);

  const clearOnFailure = (error: unknown) => {
    const tag =
      error && typeof error === "object" && "_tag" in error
        ? (error as { _tag: unknown })._tag
        : undefined;
    if (tag === "InvalidTwoFactorChallenge" || tag === "RateLimited") {
      return withCookies(mapIdentityError(error), [clearTwoFactorCookie(request, env)]);
    }
    return undefined;
  };

  return runScoped(
    program,
    ({ user, sessionToken }) =>
      withCookies(json({ user: serializeUser(user) }, 200), [
        sessionSetCookie(sessionToken, request, env),
        clearTwoFactorCookie(request, env),
      ]),
    clearOnFailure,
  );
}

export async function getTwoFactorStatusHandler(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  const session = await lookupRequestSession(request, env);
  if (!session.ok) {
    return errorResponse(503, "unavailable", "Service is temporarily unavailable.");
  }
  const challengeToken = readTwoFactorCookie(request);
  if (!session.user) {
    if (!challengeToken) {
      return errorResponse(401, "unauthorized", "Authentication is required.");
    }
    if (session.challenge === null) {
      return withCookies(
        errorResponse(
          401,
          "invalid_two_factor_challenge",
          "The verification session is not valid or has expired.",
        ),
        [clearTwoFactorCookie(request, env)],
      );
    }
    if (session.challenge !== "enroll") {
      return errorResponse(
        401,
        "invalid_two_factor_challenge",
        "The verification session is not valid or has expired.",
      );
    }
  }
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    let userId = session.user?.id;
    if (!userId && challengeToken) {
      const challenge = yield* resolveTwoFactorChallenge(db, challengeToken);
      if (challenge?.purpose !== "enroll") {
        return yield* Effect.fail(new InvalidTwoFactorChallenge());
      }
      userId = challenge.userId;
    }
    if (!userId) return yield* Effect.fail(new InvalidTwoFactorChallenge());
    return yield* getTwoFactorStatus(db, userId);
  }).pipe(Effect.scoped);
  const clearChallengeOnError = (error: unknown) => {
    const tag =
      error && typeof error === "object" && "_tag" in error
        ? (error as { _tag: unknown })._tag
        : undefined;
    if (!session.user && tag === "InvalidTwoFactorChallenge") {
      return withCookies(mapIdentityError(error), [clearTwoFactorCookie(request, env)]);
    }
    return undefined;
  };
  return runScoped(program, (status) => json(status), clearChallengeOnError);
}

export async function postTwoFactorSetup(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;
  const session = await lookupRequestSession(request, env);
  if (!session.ok) {
    return errorResponse(503, "unavailable", "Service is temporarily unavailable.");
  }
  const challengeToken = readTwoFactorCookie(request);
  if (!session.user) {
    if (!challengeToken || session.challenge !== "enroll") {
      const response = errorResponse(
        401,
        "invalid_two_factor_challenge",
        "The verification session is not valid or has expired.",
      );
      return challengeToken && session.challenge === null
        ? withCookies(response, [clearTwoFactorCookie(request, env)])
        : response;
    }
  }
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    const key = yield* loadSecret(config.dataDir, env);
    if (session.user) {
      return yield* beginTwoFactorSetup(db, session.user.id, parsed.value, key);
    }
    const challenge = yield* resolveTwoFactorChallenge(db, challengeToken ?? "");
    if (challenge?.purpose !== "enroll") {
      return yield* Effect.fail(new InvalidTwoFactorChallenge());
    }
    return yield* beginTwoFactorSetup(db, challenge.userId, parsed.value, key, new Date(), {
      passwordAlreadyVerified: true,
    });
  }).pipe(Effect.scoped);
  const clearChallengeOnError = (error: unknown) => {
    const tag =
      error && typeof error === "object" && "_tag" in error
        ? (error as { _tag: unknown })._tag
        : undefined;
    if (!session.user && tag === "InvalidTwoFactorChallenge") {
      return withCookies(mapIdentityError(error), [clearTwoFactorCookie(request, env)]);
    }
    return undefined;
  };
  return runScoped(program, (result) => json(result), clearChallengeOnError);
}

export async function postTwoFactorConfirm(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;
  const session = await lookupRequestSession(request, env);
  if (!session.ok) {
    return errorResponse(503, "unavailable", "Service is temporarily unavailable.");
  }
  const challengeToken = readTwoFactorCookie(request);
  if (!session.user) {
    if (!challengeToken || session.challenge !== "enroll") {
      const response = errorResponse(
        401,
        "invalid_two_factor_challenge",
        "The verification session is not valid or has expired.",
      );
      return challengeToken && session.challenge === null
        ? withCookies(response, [clearTwoFactorCookie(request, env)])
        : response;
    }
  }
  const code = typeof parsed.value.code === "string" ? parsed.value.code : "";
  const keepSessionToken = readSessionCookie(request);
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    const key = yield* loadSecret(config.dataDir, env);
    if (session.user) {
      return yield* confirmTwoFactorSetup(
        db,
        { userId: session.user.id, code },
        key,
        new Date(),
        keepSessionToken,
      );
    }
    return yield* confirmTwoFactorSetup(db, { challengeToken: challengeToken ?? "", code }, key);
  }).pipe(Effect.scoped);
  return runScoped(
    program,
    (result) => {
      const response = json({ recoveryCodes: result.recoveryCodes }, 200);
      const cookies = result.sessionToken
        ? [sessionSetCookie(result.sessionToken, request, env), clearTwoFactorCookie(request, env)]
        : [];
      return withCookies(response, cookies);
    },
    (error) => {
      const tag =
        error && typeof error === "object" && "_tag" in error
          ? (error as { _tag: unknown })._tag
          : undefined;
      if (!session.user && tag === "InvalidTwoFactorChallenge") {
        return withCookies(mapIdentityError(error), [clearTwoFactorCookie(request, env)]);
      }
      return undefined;
    },
  );
}

export async function postTwoFactorDisable(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;
  const keepSessionToken = readSessionCookie(request);
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    const key = yield* loadSecret(config.dataDir, env);
    yield* disableTwoFactor(db, auth.user.id, parsed.value, key, new Date(), keepSessionToken);
  }).pipe(Effect.scoped);
  return runScoped(
    program,
    () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } }),
  );
}

export async function postTwoFactorRecoveryCodes(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    const key = yield* loadSecret(config.dataDir, env);
    return yield* regenerateRecoveryCodes(db, auth.user.id, parsed.value, key);
  }).pipe(Effect.scoped);
  return runScoped(program, (result) => json(result));
}

export async function getSecuritySettings(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    return yield* readTwoFactorPolicy(db, auth.actor);
  }).pipe(Effect.scoped);
  return runScoped(program, (result) => json(result));
}

export async function putSecuritySettings(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    return yield* setTwoFactorPolicy(db, auth.actor, parsed.value);
  }).pipe(Effect.scoped);
  return runScoped(program, (result) => json(result));
}

async function requireUser(
  request: Request,
  env: Record<string, string | undefined>,
): Promise<{ ok: true; user: UserView; actor: Actor } | { ok: false; response: Response }> {
  const session = await lookupRequestSession(request, env);
  if (!session.ok) {
    return {
      ok: false,
      response: errorResponse(503, "unavailable", "Service is temporarily unavailable."),
    };
  }
  if (!session.user || !session.actor) {
    return {
      ok: false,
      response: errorResponse(401, "unauthorized", "Authentication is required."),
    };
  }
  return { ok: true, user: session.user, actor: session.actor };
}

export async function getUsersList(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const cursor = url.searchParams.get("cursor") ?? undefined;
  const limitParam = url.searchParams.get("limit");
  const limit = limitParam !== null ? Number(limitParam) : undefined;

  const listOptions: { cursor?: string; limit?: number } = {};
  if (cursor !== undefined) listOptions.cursor = cursor;
  if (limit !== undefined) listOptions.limit = limit;

  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    return yield* listUsers(db, auth.actor, listOptions);
  }).pipe(Effect.scoped);

  return runScoped(program, ({ items, nextCursor }) =>
    json(
      nextCursor
        ? { items: items.map(serializeUser), nextCursor }
        : { items: items.map(serializeUser) },
    ),
  );
}

export async function postUsersInvite(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const baseUrl = publicBaseUrl(request, env);
  if (!baseUrl) {
    return errorResponse(400, "invalid_origin", "Request host is not valid.");
  }

  const parsed = await readJson(request);
  if (!parsed.ok) {
    return errorResponse(400, "invalid_json", "Request body must be valid JSON.");
  }
  const body = inviteBody.safeParse(parsed.value);
  if (!body.success) {
    return errorResponse(400, "invalid_input", "The submitted values are not valid.");
  }

  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    return yield* inviteUser(db, auth.actor, auth.user.id, {
      email: body.data.email,
      role: body.data.role,
      baseUrl,
    });
  }).pipe(Effect.scoped);

  return runScoped(program, ({ id }) => json({ id }, 201));
}

export async function patchUserStatus(
  request: Request,
  userId: string,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;

  const parsed = await readJson(request);
  if (!parsed.ok) {
    return errorResponse(400, "invalid_json", "Request body must be valid JSON.");
  }
  const body = statusBody.safeParse(parsed.value);
  if (!body.success) {
    return errorResponse(400, "invalid_input", "The submitted values are not valid.", {
      status: "invalid",
    });
  }

  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    return yield* setUserStatus(db, auth.actor, userId, body.data.status);
  }).pipe(Effect.scoped);

  return runScoped(program, (user) => json({ user: serializeUser(user) }));
}

export async function deleteUserHandler(
  request: Request,
  userId: string,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;

  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    yield* deleteUser(db, auth.actor, userId);
  }).pipe(Effect.scoped);

  return runScoped(
    program,
    () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } }),
  );
}

export async function patchUserRole(
  request: Request,
  userId: string,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const parsed = await readJson(request);
  if (!parsed.ok) {
    return errorResponse(400, "invalid_json", "Request body must be valid JSON.");
  }
  const body = userRoleBody.safeParse(parsed.value);
  if (!body.success) {
    return errorResponse(400, "invalid_input", "The submitted values are not valid.", {
      role: "invalid",
    });
  }
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    return yield* setUserRole(db, auth.actor, userId, body.data.role);
  }).pipe(Effect.scoped);
  return runScoped(program, (user) => json({ user: serializeUser(user) }));
}

export async function getRolesList(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const url = new URL(request.url);
  const cursor = url.searchParams.get("cursor") ?? undefined;
  const limitParam = url.searchParams.get("limit");
  const limit = limitParam !== null ? Number(limitParam) : undefined;
  const options: { cursor?: string; limit?: number } = {};
  if (cursor !== undefined) options.cursor = cursor;
  if (limit !== undefined) options.limit = limit;
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    return yield* listRoles(db, auth.actor, options);
  }).pipe(Effect.scoped);
  return runScoped(program, ({ items, nextCursor }) =>
    json(
      nextCursor
        ? { items: items.map(serializeRole), nextCursor }
        : { items: items.map(serializeRole) },
    ),
  );
}

export async function postRole(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const parsed = await readJson(request);
  if (!parsed.ok) {
    return errorResponse(400, "invalid_json", "Request body must be valid JSON.");
  }
  const body = roleBody.safeParse(parsed.value);
  if (!body.success) {
    return errorResponse(400, "invalid_input", "The submitted values are not valid.");
  }
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    return yield* createRole(db, auth.actor, body.data);
  }).pipe(Effect.scoped);
  return runScoped(program, (role) => json({ role: serializeRole(role) }, 201));
}

export async function patchRole(
  request: Request,
  roleId: string,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const parsed = await readJson(request);
  if (!parsed.ok) {
    return errorResponse(400, "invalid_json", "Request body must be valid JSON.");
  }
  const body = rolePatchBody.safeParse(parsed.value);
  if (!body.success) {
    return errorResponse(400, "invalid_input", "The submitted values are not valid.");
  }
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    return yield* updateRole(db, auth.actor, roleId, body.data);
  }).pipe(Effect.scoped);
  return runScoped(program, (role) => json({ role: serializeRole(role) }));
}

export async function deleteRoleHandler(
  request: Request,
  roleId: string,
  env: Record<string, string | undefined> = process.env,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const auth = await requireUser(request, env);
  if (!auth.ok) return auth.response;
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    yield* deleteRole(db, auth.actor, roleId);
  }).pipe(Effect.scoped);
  return runScoped(
    program,
    () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } }),
  );
}
