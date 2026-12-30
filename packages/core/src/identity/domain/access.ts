import { Effect } from "effect";
import { Forbidden } from "./errors.ts";

export const PERMISSION_KEYS = [
  "users.manage",
  "site.manage",
  "extensions.manage",
  "design.manage",
  "content.types.manage",
  "content.write",
  "content.write.own",
  "content.publish",
  "content.publish.own",
  "media.manage",
  "engagement.moderate",
  "insights.read",
  "audit.read",
] as const;

export type Permission = (typeof PERMISSION_KEYS)[number];

const KNOWN = new Set<string>(PERMISSION_KEYS);

export const BUILT_IN_ROLE_KEYS = ["admin", "designer", "editor", "author"] as const;
export type BuiltInRoleKey = (typeof BUILT_IN_ROLE_KEYS)[number];

export const BUILT_IN_ROLE_PERMISSIONS: Record<BuiltInRoleKey, readonly Permission[]> = {
  admin: PERMISSION_KEYS,
  designer: ["design.manage", "content.write", "content.publish", "media.manage"],
  editor: ["content.write", "content.publish", "media.manage", "engagement.moderate"],
  author: ["content.write.own", "content.publish.own", "media.manage"],
};

/** Built-in role keys plus custom role keys and the anonymous caller. */
export const ROLES = ["admin", "designer", "editor", "author", "anonymous"] as const;
export type Role = (typeof ROLES)[number] | (string & {});

export interface Actor {
  /** Null for anonymous callers and for tests that only exercise role permissions. */
  userId: string | null;
  /** Built-in key, custom role key, or "anonymous". */
  role: Role;
  /** Effective permissions; unknown values are ignored by authorize. */
  permissions: readonly string[];
}

export const ANONYMOUS_ACTOR: Actor = { userId: null, role: "anonymous", permissions: [] };

export interface ResourceRef {
  type: string;
  ownerId?: string;
}

export function isPermission(value: string): value is Permission {
  return KNOWN.has(value);
}

export function filterPermissions(values: readonly string[]): Permission[] {
  return values.filter(isPermission);
}

/**
 * Checks one action for an actor. Ownership-scoped actions accept the general permission or the
 * `.own` permission when the resource owner is the actor.
 */
export function authorize(
  actor: Actor,
  action: string,
  resource?: ResourceRef,
): Effect.Effect<void, Forbidden> {
  if (!KNOWN.has(action)) return Effect.fail(new Forbidden());
  const owns =
    actor.userId !== null && resource?.ownerId !== undefined && resource.ownerId === actor.userId;
  if (actor.permissions.includes(action)) {
    if (!action.endsWith(".own") || owns) return Effect.void;
  }
  if (!action.endsWith(".own") && actor.permissions.includes(`${action}.own`) && owns) {
    return Effect.void;
  }
  return Effect.fail(new Forbidden());
}
