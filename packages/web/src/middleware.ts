import { defineMiddleware } from "astro:middleware";
import {
  deleteRoleHandler,
  deleteUserHandler,
  getAuthSession,
  getRolesList,
  getSecuritySettings,
  getTwoFactorStatusHandler,
  getUsersList,
  patchRole,
  patchUserRole,
  patchUserStatus,
  postAuthLogin,
  postAuthLogout,
  postAuthSetup,
  postInviteAccept,
  postPasswordResetConfirm,
  postPasswordResetRequest,
  postRole,
  postTwoFactorConfirm,
  postTwoFactorDisable,
  postTwoFactorRecoveryCodes,
  postTwoFactorSetup,
  postTwoFactorVerify,
  postUsersInvite,
  putSecuritySettings,
} from "./api/auth-handlers.ts";
import { resolveDashboardRedirect, twoFactorGateResponse } from "./api/session.ts";
import { healthResponse } from "./health.ts";
import { listenForShutdown } from "./shutdown.ts";

listenForShutdown();

const USER_STATUS_PATH = /^\/_press\/api\/users\/([^/]+)\/status$/;
const USER_ROLE_PATH = /^\/_press\/api\/users\/([^/]+)\/role$/;
const USER_ID_PATH = /^\/_press\/api\/users\/([^/]+)$/;
const ROLE_ID_PATH = /^\/_press\/api\/roles\/([^/]+)$/;

function decodeSegment(raw: string): string | undefined {
  try {
    return decodeURIComponent(raw);
  } catch {
    return undefined;
  }
}

function badUserIdResponse(): Response {
  return new Response(
    JSON.stringify({
      error: { code: "invalid_input", message: "The user ID is not valid." },
    }),
    {
      status: 400,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      },
    },
  );
}

function routeIdentityApi(pathname: string, request: Request): Promise<Response> | undefined {
  const method = request.method.toUpperCase();
  if (pathname === "/_press/api/auth/session" && method === "GET") return getAuthSession(request);
  if (pathname === "/_press/api/auth/setup" && method === "POST") return postAuthSetup(request);
  if (pathname === "/_press/api/auth/login" && method === "POST") return postAuthLogin(request);
  if (pathname === "/_press/api/auth/logout" && method === "POST") return postAuthLogout(request);
  if (pathname === "/_press/api/auth/password-reset/request" && method === "POST") {
    return postPasswordResetRequest(request);
  }
  if (pathname === "/_press/api/auth/password-reset/confirm" && method === "POST") {
    return postPasswordResetConfirm(request);
  }
  if (pathname === "/_press/api/auth/invite/accept" && method === "POST") {
    return postInviteAccept(request);
  }
  if (pathname === "/_press/api/auth/two-factor/verify" && method === "POST") {
    return postTwoFactorVerify(request);
  }
  if (pathname === "/_press/api/auth/two-factor" && method === "GET") {
    return getTwoFactorStatusHandler(request);
  }
  if (pathname === "/_press/api/auth/two-factor/setup" && method === "POST") {
    return postTwoFactorSetup(request);
  }
  if (pathname === "/_press/api/auth/two-factor/confirm" && method === "POST") {
    return postTwoFactorConfirm(request);
  }
  if (pathname === "/_press/api/auth/two-factor/disable" && method === "POST") {
    return postTwoFactorDisable(request);
  }
  if (pathname === "/_press/api/auth/two-factor/recovery-codes" && method === "POST") {
    return postTwoFactorRecoveryCodes(request);
  }
  if (pathname === "/_press/api/settings/security" && method === "GET") {
    return getSecuritySettings(request);
  }
  if (pathname === "/_press/api/settings/security" && method === "PUT") {
    return putSecuritySettings(request);
  }
  if (pathname === "/_press/api/users" && method === "GET") return getUsersList(request);
  if (pathname === "/_press/api/users/invite" && method === "POST") return postUsersInvite(request);
  if (pathname === "/_press/api/roles" && method === "GET") return getRolesList(request);
  if (pathname === "/_press/api/roles" && method === "POST") return postRole(request);

  const statusMatch = USER_STATUS_PATH.exec(pathname);
  if (statusMatch?.[1] && method === "PATCH") {
    const id = decodeSegment(statusMatch[1]);
    return Promise.resolve(id === undefined ? badUserIdResponse() : patchUserStatus(request, id));
  }
  const roleMatchForUser = USER_ROLE_PATH.exec(pathname);
  if (roleMatchForUser?.[1] && method === "PATCH") {
    const id = decodeSegment(roleMatchForUser[1]);
    return Promise.resolve(id === undefined ? badUserIdResponse() : patchUserRole(request, id));
  }
  const userMatch = USER_ID_PATH.exec(pathname);
  if (userMatch?.[1] && method === "DELETE") {
    const id = decodeSegment(userMatch[1]);
    return Promise.resolve(id === undefined ? badUserIdResponse() : deleteUserHandler(request, id));
  }
  const roleMatch = ROLE_ID_PATH.exec(pathname);
  if (roleMatch?.[1] && method === "PATCH") {
    const id = decodeSegment(roleMatch[1]);
    return Promise.resolve(id === undefined ? badUserIdResponse() : patchRole(request, id));
  }
  if (roleMatch?.[1] && method === "DELETE") {
    const id = decodeSegment(roleMatch[1]);
    return Promise.resolve(id === undefined ? badUserIdResponse() : deleteRoleHandler(request, id));
  }
  return undefined;
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;
  if (pathname === "/_press/health" && context.request.method === "GET") {
    return healthResponse();
  }
  const gated = await twoFactorGateResponse(context.request);
  if (gated) return gated;
  const api = routeIdentityApi(pathname, context.request);
  if (api) return api;
  if (context.request.method === "GET" || context.request.method === "HEAD") {
    const redirect = await resolveDashboardRedirect(pathname, context.request);
    if (redirect) return redirect;
  }
  return next();
});
