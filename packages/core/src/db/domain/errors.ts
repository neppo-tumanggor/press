// Errors carry codes and names only: driver messages can hold stored values or passwords.
import { Data } from "effect";

export class InvalidConfig extends Data.TaggedError("InvalidConfig")<{ settings: string[] }> {
  override get message(): string {
    return `Invalid database setting: ${this.settings.join(", ")}`;
  }
}

export class DatabaseUnavailable extends Data.TaggedError("DatabaseUnavailable")<{
  reason: string;
}> {
  override get message(): string {
    return `The database cannot be used: ${this.reason}`;
  }
}

export type ConstraintKind = "unique" | "foreign_key" | "check" | "not_null";

export class ConstraintViolation extends Data.TaggedError("ConstraintViolation")<{
  kind: ConstraintKind;
}> {
  override get message(): string {
    return `The data breaks a ${this.kind} rule`;
  }
}

/** The database is locked, or other commands kept getting in the way. */
export class DatabaseBusy extends Data.TaggedError("DatabaseBusy")<Record<never, never>> {
  override get message(): string {
    return "The database is busy";
  }
}

export class QueryFailed extends Data.TaggedError("QueryFailed")<{ code: string }> {
  override get message(): string {
    return `A query failed (${this.code})`;
  }
}

/** The connection broke during COMMIT, so the change may or may not be stored. */
export class CommitUnknown extends Data.TaggedError("CommitUnknown")<{ code: string }> {
  override get message(): string {
    return `It is unknown whether the change was stored (${this.code})`;
  }
}

export class NestedTransaction extends Data.TaggedError("NestedTransaction")<Record<never, never>> {
  override get message(): string {
    return "A transaction cannot be opened inside another one";
  }
}

export type DatabaseError =
  | DatabaseUnavailable
  | ConstraintViolation
  | DatabaseBusy
  | QueryFailed
  | CommitUnknown
  | NestedTransaction;
