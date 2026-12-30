import { z } from "zod";
import { PERMISSION_KEYS, type Permission } from "./access.ts";

export const ROLE_NAME_MAX = 80;
export const ROLE_DESCRIPTION_MAX = 240;

export const roleNameInput = z.string().trim().min(1).max(ROLE_NAME_MAX);
export const roleDescriptionInput = z.string().trim().max(ROLE_DESCRIPTION_MAX);

const permissionSchema = z.enum(PERMISSION_KEYS);
const permissionList = z
  .array(permissionSchema)
  .min(1)
  .max(PERMISSION_KEYS.length)
  .refine((values) => new Set(values).size === values.length, { message: "duplicate_permission" });

export const createRoleInput = z.strictObject({
  name: roleNameInput,
  description: roleDescriptionInput.optional(),
  permissions: permissionList,
});

export const updateRoleInput = z
  .strictObject({
    name: roleNameInput.optional(),
    description: roleDescriptionInput.optional(),
    permissions: permissionList.optional(),
  })
  .refine(
    (value) =>
      value.name !== undefined ||
      value.description !== undefined ||
      value.permissions !== undefined,
  );

export const roleKeyInput = z.string().trim().min(1).max(128);

export const setUserRoleInput = z.strictObject({
  role: roleKeyInput,
});

export interface RoleView {
  id: string;
  key: string;
  name: string;
  description?: string;
  builtIn: boolean;
  permissions: Permission[];
  createdAt: Date;
  updatedAt: Date;
}

export function normalizeRoleName(name: string): string {
  return name.trim().toLowerCase();
}

export function uniquePermissions(values: readonly Permission[]): Permission[] {
  return [...new Set(values)].sort();
}
