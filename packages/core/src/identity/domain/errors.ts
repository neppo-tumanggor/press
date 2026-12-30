import { Data } from "effect";

/** The setup code is wrong or has already been used. */
export class InvalidSetupCode extends Data.TaggedError("InvalidSetupCode")<Record<never, never>> {
  override get message(): string {
    return "The setup code is not valid";
  }
}

/** At least one user already exists, so initial setup is closed. */
export class AlreadyInitialized extends Data.TaggedError("AlreadyInitialized")<
  Record<never, never>
> {
  override get message(): string {
    return "Press already has an admin account";
  }
}

/** User-supplied fields failed validation. */
export class InvalidUserInput extends Data.TaggedError("InvalidUserInput")<{ fields: string[] }> {
  override get message(): string {
    return "The submitted values are not valid";
  }
}

/** Login failed because the email, password, or account status is invalid. */
export class InvalidCredentials extends Data.TaggedError("InvalidCredentials")<
  Record<never, never>
> {
  override get message(): string {
    return "Email or password is not valid";
  }
}

/** Too many failed login attempts within the rate-limit window. */
export class RateLimited extends Data.TaggedError("RateLimited")<Record<never, never>> {
  override get message(): string {
    return "Too many failed login attempts";
  }
}

/** A password reset or invitation token is missing, used, or expired. */
export class InvalidToken extends Data.TaggedError("InvalidToken")<Record<never, never>> {
  override get message(): string {
    return "The token is not valid or has expired";
  }
}

/** Another user already uses this email address. */
export class EmailTaken extends Data.TaggedError("EmailTaken")<Record<never, never>> {
  override get message(): string {
    return "An account with this email already exists";
  }
}

/** The action would leave the site without any active admin. */
export class LastAdmin extends Data.TaggedError("LastAdmin")<Record<never, never>> {
  override get message(): string {
    return "At least one active admin must remain";
  }
}

/** The target user does not exist. */
export class UserNotFound extends Data.TaggedError("UserNotFound")<Record<never, never>> {
  override get message(): string {
    return "The user was not found";
  }
}

/** The caller is not allowed to do this. */
export class Forbidden extends Data.TaggedError("Forbidden")<Record<never, never>> {
  override get message(): string {
    return "This action is not allowed";
  }
}

/** The requested role does not exist. */
export class RoleNotFound extends Data.TaggedError("RoleNotFound")<Record<never, never>> {
  override get message(): string {
    return "The role was not found";
  }
}

/** A built-in role cannot be changed or deleted. */
export class BuiltInRoleImmutable extends Data.TaggedError("BuiltInRoleImmutable")<
  Record<never, never>
> {
  override get message(): string {
    return "Built-in roles cannot be changed or deleted";
  }
}

/** A role name is already in use. */
export class RoleNameTaken extends Data.TaggedError("RoleNameTaken")<Record<never, never>> {
  override get message(): string {
    return "A role with this name already exists";
  }
}

/** A role is still referenced by a user or a pending invitation. */
export class RoleInUse extends Data.TaggedError("RoleInUse")<Record<never, never>> {
  override get message(): string {
    return "The role is still in use";
  }
}
