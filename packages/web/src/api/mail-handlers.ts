import {
  type Actor,
  loadSecret,
  openDatabase,
  readConfig,
  readMailSettings,
  readMailStatus,
  saveMailSettings,
  sendTestEmail,
} from "@press/core";
import { Effect } from "effect";
import { z } from "zod";
import { checkCsrf, lookupRequestSession } from "./session.ts";

const HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
} as const;

const testEmailBody = z.strictObject({
  to: z.string(),
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: HEADERS });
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

async function readJson(request: Request): Promise<{ ok: true; value: unknown } | { ok: false }> {
  try {
    return { ok: true, value: await request.json() };
  } catch {
    return { ok: false };
  }
}

async function resolveActor(
  request: Request,
  env: Record<string, string | undefined>,
  actorOverride?: Actor,
): Promise<{ ok: true; actor: Actor } | { ok: false; response: Response }> {
  if (actorOverride) return { ok: true, actor: actorOverride };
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
  return { ok: true, actor: session.actor };
}

function mapFailure(error: unknown): Response {
  if (error && typeof error === "object" && "_tag" in error) {
    const tag = (error as { _tag: unknown })._tag;
    if (tag === "Forbidden") {
      return errorResponse(403, "forbidden", "You do not have permission for this action.");
    }
    if (tag === "InvalidMailSettings" && "fields" in error && Array.isArray(error.fields)) {
      return errorResponse(
        400,
        "invalid_mail_settings",
        "Mail settings are invalid.",
        fieldMap(error.fields as string[]),
      );
    }
    if (tag === "InvalidMail" && "fields" in error && Array.isArray(error.fields)) {
      return errorResponse(
        400,
        "invalid_mail",
        "Recipient address is invalid.",
        fieldMap(error.fields as string[]),
      );
    }
    if (tag === "MailNotConfigured") {
      return errorResponse(409, "mail_not_configured", "Mail settings have not been saved yet.");
    }
  }
  return errorResponse(503, "unavailable", "Service is temporarily unavailable.");
}

async function runScoped<A>(
  program: Effect.Effect<A, unknown, never>,
  onSuccess: (value: A) => Response,
): Promise<Response> {
  const exit = await Effect.runPromiseExit(program);
  if (exit._tag === "Success") return onSuccess(exit.value);
  const reason = exit.cause.reasons[0];
  const error = reason && reason._tag === "Fail" ? reason.error : undefined;
  return mapFailure(error);
}

export async function getMailSettings(
  request: Request,
  env: Record<string, string | undefined> = process.env,
  actorOverride?: Actor,
): Promise<Response> {
  const auth = await resolveActor(request, env, actorOverride);
  if (!auth.ok) return auth.response;

  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    return yield* readMailSettings(db, auth.actor);
  }).pipe(Effect.scoped);

  return runScoped(program, (settings) => json({ settings: settings ?? null }));
}

export async function putMailSettings(
  request: Request,
  env: Record<string, string | undefined> = process.env,
  actorOverride?: Actor,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const auth = await resolveActor(request, env, actorOverride);
  if (!auth.ok) return auth.response;
  if (auth.actor.role !== "admin") {
    return errorResponse(403, "forbidden", "Admin access is required.");
  }
  const parsed = await readJson(request);
  if (!parsed.ok) {
    return errorResponse(400, "invalid_json", "Request body must be valid JSON.");
  }

  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    const key = yield* loadSecret(config.dataDir, env);
    return yield* saveMailSettings(db, auth.actor, parsed.value, key);
  }).pipe(Effect.scoped);

  return runScoped(program, (settings) => json({ settings }));
}

export async function postTestEmail(
  request: Request,
  env: Record<string, string | undefined> = process.env,
  actorOverride?: Actor,
): Promise<Response> {
  if (!checkCsrf(request, env)) {
    return errorResponse(403, "csrf_rejected", "Cross-site request rejected.");
  }
  const auth = await resolveActor(request, env, actorOverride);
  if (!auth.ok) return auth.response;
  if (auth.actor.role !== "admin") {
    return errorResponse(403, "forbidden", "Admin access is required.");
  }
  const parsed = await readJson(request);
  if (!parsed.ok) {
    return errorResponse(400, "invalid_json", "Request body must be valid JSON.");
  }
  const body = testEmailBody.safeParse(parsed.value);
  if (!body.success) {
    return errorResponse(400, "invalid_mail", "Recipient address is invalid.", { to: "invalid" });
  }

  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    return yield* sendTestEmail(db, auth.actor, body.data.to);
  }).pipe(Effect.scoped);

  return runScoped(program, (jobId) => json({ jobId }, 202));
}

export async function getMailStatus(
  request: Request,
  env: Record<string, string | undefined> = process.env,
  actorOverride?: Actor,
): Promise<Response> {
  const auth = await resolveActor(request, env, actorOverride);
  if (!auth.ok) return auth.response;

  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    return yield* readMailStatus(db, auth.actor);
  }).pipe(Effect.scoped);

  return runScoped(program, (status) =>
    json({
      status: status
        ? {
            outcome: status.outcome,
            errorCode: status.errorCode,
            updatedAt: status.updatedAt.toISOString(),
          }
        : null,
    }),
  );
}
