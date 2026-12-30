import { z } from "zod";

export const BUILT_IN_ROLES = ["admin", "designer", "editor", "author"] as const;
export type BuiltInRole = (typeof BUILT_IN_ROLES)[number];

export const USER_STATUSES = ["active", "disabled"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const USER_LOCALES = ["en", "id", "zh-CN"] as const;
export type UserLocale = (typeof USER_LOCALES)[number];

export const MIN_PASSWORD_LENGTH = 10;
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const RESET_TTL_MS = 60 * 60 * 1000;
export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const MAX_LOGIN_FAILURES = 5;

export const emailInput = z
  .email()
  .max(254)
  .transform((value) => value.trim().toLowerCase());

export const nameInput = z.string().trim().min(1).max(120);

export const passwordInput = z.string().min(MIN_PASSWORD_LENGTH).max(1024);

export const setupFirstAdminInput = z.strictObject({
  code: z.string().trim().min(1).max(64),
  email: emailInput,
  name: nameInput,
  password: passwordInput,
});

export type SetupFirstAdminInput = z.infer<typeof setupFirstAdminInput>;

export const loginInput = z.strictObject({
  email: emailInput,
  password: z.string().min(1).max(1024),
  ip: z.string().trim().min(1).max(128),
});

const httpBaseUrl = z.url({ protocol: /^https?$/ }).max(512);

export const resetRequestInput = z.strictObject({
  email: emailInput,
  baseUrl: httpBaseUrl,
});

export const resetConfirmInput = z.strictObject({
  token: z.string().trim().min(1).max(256),
  password: passwordInput,
});

export const inviteUserInput = z.strictObject({
  email: emailInput,
  role: z.string().trim().min(1).max(128),
  baseUrl: httpBaseUrl,
});

export const acceptInviteInput = z.strictObject({
  token: z.string().trim().min(1).max(256),
  name: nameInput,
  password: passwordInput,
});

export const userStatusInput = z.enum(USER_STATUSES);

export interface UserView {
  id: string;
  email: string;
  name: string;
  role: string;
  status: UserStatus;
  locale: UserLocale;
  createdAt: Date;
}

export function normalizeSetupCode(raw: string): string {
  return raw.replace(/[\s-]+/g, "").toUpperCase();
}

export function isBuiltInRole(value: string): value is BuiltInRole {
  return (BUILT_IN_ROLES as readonly string[]).includes(value);
}

export function isUserLocale(value: string): value is UserLocale {
  return (USER_LOCALES as readonly string[]).includes(value);
}
