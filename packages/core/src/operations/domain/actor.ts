export const ROLES = ["admin", "designer", "editor", "author", "anonymous"] as const;

export type Role = (typeof ROLES)[number];

/** Who is asking. Sessions come in SPEC-007; tests pass a role directly. */
export interface Actor {
  role: Role;
}

export function isAdmin(actor: Actor): boolean {
  return actor.role === "admin";
}
