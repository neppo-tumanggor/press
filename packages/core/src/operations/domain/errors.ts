import { Data } from "effect";

/** The job is not JSON, or a field is not allowed. The command that queued it fails. */
export class InvalidJob extends Data.TaggedError("InvalidJob")<{ reason: string }> {
  override get message(): string {
    return `The job is not valid: ${this.reason}`;
  }
}

/** A temporary failure. The same job is tried again, up to five attempts. */
export class RetryableJobFailure extends Data.TaggedError("RetryableJobFailure")<{
  code: string;
}> {
  override get message(): string {
    return `The job failed for now (${this.code})`;
  }
}

/** The job cannot succeed. It is marked failed on this attempt. */
export class PermanentJobFailure extends Data.TaggedError("PermanentJobFailure")<{
  code: string;
}> {
  override get message(): string {
    return `The job failed for good (${this.code})`;
  }
}

export type JobFailure = RetryableJobFailure | PermanentJobFailure;

/** The caller is not allowed to do this. */
export class Forbidden extends Data.TaggedError("Forbidden")<Record<never, never>> {
  override get message(): string {
    return "This action is not allowed";
  }
}

/** Mail settings failed validation. The stored settings stay as they were. */
export class InvalidMailSettings extends Data.TaggedError("InvalidMailSettings")<{
  fields: string[];
}> {
  override get message(): string {
    return "The mail settings are not valid";
  }
}

/** The secret key could not be read or created. The message never includes the key. */
export class SecretUnavailable extends Data.TaggedError("SecretUnavailable")<{
  reason: string;
}> {
  override get message(): string {
    return `The secret key is not available (${this.reason})`;
  }
}

/** A mail message or address failed validation. */
export class InvalidMail extends Data.TaggedError("InvalidMail")<{ fields: string[] }> {
  override get message(): string {
    return "The mail message is not valid";
  }
}

/** Mail cannot be sent because settings have not been saved. */
export class MailNotConfigured extends Data.TaggedError("MailNotConfigured")<Record<never, never>> {
  override get message(): string {
    return "Mail settings have not been saved";
  }
}
