export const JOB_STATUSES = ["pending", "running", "done", "failed"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

/** A job or event is tried at most this many times. */
export const MAX_ATTEMPTS = 5;

export function isActive(status: string): boolean {
  return status === "pending" || status === "running";
}

/** After a failed attempt: retry while under the limit, unless the handler said it is permanent. */
export function afterFailure(
  attempts: number,
  permanent: boolean,
): { status: "pending" | "failed"; attempts: number } {
  const next = attempts + 1;
  if (permanent || next >= MAX_ATTEMPTS) return { status: "failed", attempts: next };
  return { status: "pending", attempts: next };
}
