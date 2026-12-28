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
