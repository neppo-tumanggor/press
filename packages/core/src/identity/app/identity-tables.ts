import { defineTables } from "../../db/index.ts";
import {
  invitations as pgInvitations,
  loginAttempts as pgLoginAttempts,
  passwordResets as pgPasswordResets,
  rolePermissions as pgRolePermissions,
  roles as pgRoles,
  sessions as pgSessions,
  setupCodes as pgSetupCodes,
  users as pgUsers,
} from "../data/tables.pg.ts";
import {
  invitations as sqliteInvitations,
  loginAttempts as sqliteLoginAttempts,
  passwordResets as sqlitePasswordResets,
  rolePermissions as sqliteRolePermissions,
  roles as sqliteRoles,
  sessions as sqliteSessions,
  setupCodes as sqliteSetupCodes,
  users as sqliteUsers,
} from "../data/tables.sqlite.ts";

export const identityTables = defineTables({
  sqlite: {
    users: sqliteUsers,
    sessions: sqliteSessions,
    invitations: sqliteInvitations,
    passwordResets: sqlitePasswordResets,
    setupCodes: sqliteSetupCodes,
    loginAttempts: sqliteLoginAttempts,
    roles: sqliteRoles,
    rolePermissions: sqliteRolePermissions,
  },
  pg: {
    users: pgUsers,
    sessions: pgSessions,
    invitations: pgInvitations,
    passwordResets: pgPasswordResets,
    setupCodes: pgSetupCodes,
    loginAttempts: pgLoginAttempts,
    roles: pgRoles,
    rolePermissions: pgRolePermissions,
  },
});
