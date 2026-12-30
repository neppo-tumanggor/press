import {
  type Actor,
  authorize,
  hasAnyUser,
  openDatabase,
  readConfig,
  resolveSession,
  SESSION_TTL_MS,
  type UserView,
} from "@press/core";
import { m, readCookie, resolveLocale, SITE_LOCALE } from "@press/ui";
import { Effect } from "effect";

export const SESSION_COOKIE = "press_session";
const MAX_AGE_SECONDS = Math.floor(SESSION_TTL_MS / 1000);

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const PROTECTED_PAGES = new Set([
  "/_press",
  "/_press/settings/email",
  "/_press/users",
  "/_press/roles",
]);

function trustProxy(env: Record<string, string | undefined>): boolean {
  return env.PRESS_TRUST_PROXY === "1";
}

export function readSessionCookie(request: Request): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    if (trimmed.startsWith(`${SESSION_COOKIE}=`)) {
      const value = trimmed.slice(SESSION_COOKIE.length + 1).trim();
      return value.length > 0 ? value : undefined;
    }
  }
  return undefined;
}

export function isSecureRequest(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (trustProxy(env)) {
    const forwarded = request.headers.get("x-forwarded-proto");
    if (forwarded) return forwarded.split(",")[0]?.trim().toLowerCase() === "https";
  }
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

export function sessionSetCookie(
  token: string,
  request: Request,
  env: Record<string, string | undefined> = process.env,
): string {
  const secure = isSecureRequest(request, env) ? "; Secure" : "";
  return `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/_press; Max-Age=${MAX_AGE_SECONDS}${secure}`;
}

export function clearSessionCookie(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): string {
  const secure = isSecureRequest(request, env) ? "; Secure" : "";
  return `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/_press; Max-Age=0${secure}`;
}

function parseNormalizedOrigin(proto: "http" | "https", rawHost: string): string | undefined {
  if (!rawHost || /[\s/@\\]/.test(rawHost)) return undefined;
  try {
    const parsed = new URL(`${proto}://${rawHost}`);
    if (
      parsed.username ||
      parsed.password ||
      parsed.pathname !== "/" ||
      parsed.search ||
      parsed.hash
    ) {
      return undefined;
    }
    return parsed.origin;
  } catch {
    return undefined;
  }
}

/**
 * Returns the validated, normalized origin of the request (stripping default ports).
 * Only trusts X-Forwarded-Host when PRESS_TRUST_PROXY=1. Returns undefined if malformed.
 */
export function requestOrigin(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  const proto: "http" | "https" = isSecureRequest(request, env) ? "https" : "http";
  const forwardedHost = trustProxy(env)
    ? request.headers.get("x-forwarded-host")?.split(",")[0]?.trim()
    : undefined;
  const hostHeader = forwardedHost || request.headers.get("host")?.trim();
  if (hostHeader) {
    return parseNormalizedOrigin(proto, hostHeader);
  }
  try {
    const parsed = new URL(request.url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return undefined;
    return parsed.origin;
  } catch {
    return undefined;
  }
}

/**
 * Returns the public base URL used in reset/invitation emails.
 * Prefers PRESS_PUBLIC_URL when configured so emailed links never depend on request Host headers.
 */
export function publicBaseUrl(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  const configured = env.PRESS_PUBLIC_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.origin;
    } catch {
      return undefined;
    }
  }
  return requestOrigin(request, env);
}

/** Returns client IP clamped to 128 chars. Only trusts proxy headers when PRESS_TRUST_PROXY=1. */
export function clientIp(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): string {
  if (trustProxy(env)) {
    const forwarded = request.headers.get("x-forwarded-for");
    const first = forwarded?.split(",")[0]?.trim();
    if (first) return first.slice(0, 128);
    const realIp = request.headers.get("x-real-ip")?.trim();
    if (realIp) return realIp.slice(0, 128);
  }
  return "127.0.0.1";
}

/**
 * Verifies same-origin for browser state-changing requests.
 * Rejects mismatched Origin/Referer, and rejects cookie-authenticated mutations missing both headers.
 */
export function checkCsrf(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) return true;
  const expected = requestOrigin(request, env);
  if (!expected) return false;
  const origin = request.headers.get("origin");
  if (origin !== null) {
    return origin === expected;
  }
  const referer = request.headers.get("referer");
  if (referer !== null) {
    try {
      return new URL(referer).origin === expected;
    } catch {
      return false;
    }
  }
  return readSessionCookie(request) === undefined;
}

export type SessionLookup =
  | { ok: true; initialized: boolean; user: UserView | undefined; actor: Actor | undefined }
  | { ok: false };

export async function lookupRequestSession(
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<SessionLookup> {
  const token = readSessionCookie(request);
  const program = Effect.gen(function* () {
    const config = yield* readConfig(env);
    const db = yield* openDatabase(config);
    const initialized = yield* hasAnyUser(db);
    if (!initialized || !token) {
      return { initialized, user: undefined, actor: undefined };
    }
    const session = yield* resolveSession(db, token);
    return { initialized, user: session?.user, actor: session?.actor };
  }).pipe(Effect.scoped);

  const exit = await Effect.runPromiseExit(program);
  if (exit._tag !== "Success") return { ok: false };
  return {
    ok: true,
    initialized: exit.value.initialized,
    user: exit.value.user,
    actor: exit.value.actor,
  };
}

async function can(actor: Actor, action: string): Promise<boolean> {
  const exit = await Effect.runPromiseExit(authorize(actor, action));
  return exit._tag === "Success";
}

function forbiddenPage(request: Request): Response {
  const cookie = request.headers.get("cookie") ?? undefined;
  const userLocale = readCookie(cookie, "press_locale");
  const locale = resolveLocale(
    userLocale === undefined ? { site: SITE_LOCALE } : { user: userLocale, site: SITE_LOCALE },
  );
  const title = m.forbidden_title({}, { locale });
  const body = m.forbidden_body({}, { locale });
  return new Response(
    `<!doctype html><html lang="${locale}"><head><meta charset="utf-8" />` +
      `<title>${title}</title></head><body><main><h1>${title}</h1><p>${body}</p>` +
      `<p><a href="/_press">${m.nav_dashboard({}, { locale })}</a></p></main></body></html>`,
    {
      status: 403,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
    },
  );
}

function redirectTo(path: string): Response {
  return new Response(null, {
    status: 302,
    headers: { location: path, "cache-control": "no-store" },
  });
}

/**
 * Returns a 302 redirect (or 503 fail-closed on DB error) for dashboard HTML routes
 * when setup or login is required.
 */
export async function resolveDashboardRedirect(
  pathname: string,
  request: Request,
  env: Record<string, string | undefined> = process.env,
): Promise<Response | undefined> {
  const normalized =
    pathname.endsWith("/") && pathname.length > 1 ? pathname.slice(0, -1) : pathname;
  if (
    !PROTECTED_PAGES.has(normalized) &&
    normalized !== "/_press/setup" &&
    normalized !== "/_press/login"
  ) {
    return undefined;
  }
  const session = await lookupRequestSession(request, env);
  if (!session.ok) {
    return new Response("Service is temporarily unavailable.", {
      status: 503,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }

  if (!session.initialized) {
    if (normalized !== "/_press/setup") {
      return redirectTo("/_press/setup");
    }
    return undefined;
  }

  if (normalized === "/_press/setup") {
    return redirectTo(session.user ? "/_press" : "/_press/login");
  }
  if (normalized === "/_press/login") {
    if (session.user) {
      return redirectTo("/_press");
    }
    return undefined;
  }
  if (!session.user || !session.actor) {
    return redirectTo("/_press/login");
  }
  if (
    (normalized === "/_press/users" || normalized === "/_press/roles") &&
    !(await can(session.actor, "users.manage"))
  ) {
    return forbiddenPage(request);
  }
  if (normalized === "/_press/settings/email" && !(await can(session.actor, "site.manage"))) {
    return forbiddenPage(request);
  }
  return undefined;
}
