import { Duration, Effect } from "effect";
import {
  claimOutbox,
  type Database,
  DatabaseBusy,
  type DatabaseError,
  finishOutbox,
  nextOutbox,
  recoverOutbox,
  releaseOutbox,
} from "../../db/index.ts";
import { PermanentJobFailure, RetryableJobFailure } from "../domain/errors.ts";
import { afterFailure } from "../domain/job.ts";
import { MAIL_JOB } from "../domain/mail.ts";
import { claimJob, finishJob, nextJob, recoverJobs, releaseJob } from "./jobs.ts";
import { log } from "./log.ts";
import { recordMailFailure } from "./mail-send.ts";
import { eventHandler, eventTypes, type JobHandler, jobHandler, jobTypes } from "./registry.ts";

export interface Clock {
  now(): Date;
}

const wall: Clock = { now: () => new Date() };

interface Candidate {
  kind: "job" | "event";
  id: string;
  type: string;
  payload: unknown;
  attempts: number;
  due: number;
}

/** Puts work a dead process left running back on the queue, without counting an attempt. */
export function recover(db: Database): Effect.Effect<void, DatabaseError> {
  return Effect.gen(function* () {
    yield* recoverJobs(db);
    yield* recoverOutbox(db);
  });
}

/** Gives the job or event this process is holding back to the queue. */
export function releaseHeld(
  db: Database,
  held: { kind: "job" | "event"; id: string },
): Effect.Effect<void, DatabaseError> {
  return held.kind === "job" ? releaseJob(db, held.id) : releaseOutbox(db, held.id);
}

/**
 * Claims and runs one due job or event whose type has a handler. Unknown types stay queued.
 * Returns whether anything was run.
 */
export function processOnce(
  db: Database,
  clock: Clock = wall,
): Effect.Effect<boolean, DatabaseError> {
  return Effect.gen(function* () {
    for (let look = 0; look < 5; look++) {
      const next = yield* pickReady(db, clock);
      if (!next) return false;
      const handler = next.kind === "job" ? jobHandler(next.type) : eventHandler(next.type);
      if (!handler) return false;
      const lockedUntil = new Date(clock.now().getTime() + Duration.toMillis(handler.timeout));
      const claimed = yield* claimReady(db, next, lockedUntil);
      if (!claimed) continue;
      yield* runClaimed(db, next, handler, clock);
      return true;
    }
    return false;
  });
}

/** Runs until the signal is aborted, then returns the item it was holding, if any. */
export function runWorker(
  db: Database,
  signal: AbortSignal,
  clock: Clock = wall,
): Effect.Effect<void, DatabaseError> {
  return Effect.gen(function* () {
    yield* recoverWhenReady(db, signal);
    let held: { kind: "job" | "event"; id: string } | undefined;
    while (!signal.aborted) {
      const next = yield* pickReady(db, clock, signal);
      if (!next) {
        yield* Effect.sleep(50);
        continue;
      }
      const handler = next.kind === "job" ? jobHandler(next.type) : eventHandler(next.type);
      if (!handler) {
        yield* Effect.sleep(50);
        continue;
      }
      const lockedUntil = new Date(clock.now().getTime() + Duration.toMillis(handler.timeout));
      const claimed = yield* claimReady(db, next, lockedUntil, signal);
      if (!claimed) continue;
      held = { kind: next.kind, id: next.id };
      // raceFirst, so a failed finish ends the worker instead of waiting for abort.
      const stopped = yield* Effect.raceFirst(
        runClaimed(db, next, handler, clock, signal).pipe(Effect.as(false)),
        waitForAbort(signal).pipe(Effect.as(true)),
      ).pipe(
        Effect.catchIf(
          (error) => error instanceof DatabaseBusy && signal.aborted,
          () => Effect.succeed(true),
        ),
      );
      if (stopped) break;
      held = undefined;
    }
    if (held) yield* releaseHeld(db, held);
  });
}

function pick(db: Database, clock: Clock): Effect.Effect<Candidate | undefined, DatabaseError> {
  return Effect.gen(function* () {
    const now = clock.now();
    const job = yield* nextJob(db, jobTypes(), now);
    const event = yield* nextOutbox(db, eventTypes(), now);
    const candidates: Candidate[] = [];
    if (job) {
      candidates.push({
        kind: "job",
        id: job.id,
        type: job.type,
        payload: job.payload,
        attempts: job.attempts,
        due: job.due.getTime(),
      });
    }
    if (event) {
      candidates.push({
        kind: "event",
        id: event.id,
        type: event.type,
        payload: event.payload,
        attempts: event.attempts,
        due: event.due.getTime(),
      });
    }
    candidates.sort((a, b) => a.due - b.due || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    return candidates[0];
  });
}

/** A busy database fails this look only. The loop tries again. */
function pickReady(
  db: Database,
  clock: Clock,
  signal?: AbortSignal,
): Effect.Effect<Candidate | undefined, DatabaseError> {
  return pick(db, clock).pipe(
    Effect.catchIf(
      (error) => error instanceof DatabaseBusy && !signal?.aborted,
      () => Effect.sleep(20).pipe(Effect.andThen(pickReady(db, clock, signal))),
    ),
    Effect.catchIf(
      (error) => error instanceof DatabaseBusy && !!signal?.aborted,
      () => Effect.succeed(undefined),
    ),
  );
}

function claimReady(
  db: Database,
  next: Candidate,
  lockedUntil: Date,
  signal?: AbortSignal,
): Effect.Effect<boolean, DatabaseError> {
  const claim =
    next.kind === "job"
      ? claimJob(db, next.id, lockedUntil)
      : claimOutbox(db, next.id, lockedUntil);
  return claim.pipe(
    Effect.catchIf(
      (error) => error instanceof DatabaseBusy && !signal?.aborted,
      () => Effect.sleep(20).pipe(Effect.andThen(claimReady(db, next, lockedUntil, signal))),
    ),
    Effect.catchIf(
      (error) => error instanceof DatabaseBusy && !!signal?.aborted,
      () => Effect.succeed(false),
    ),
  );
}

function recoverWhenReady(db: Database, signal: AbortSignal): Effect.Effect<void, DatabaseError> {
  return recover(db).pipe(
    Effect.catchIf(
      (error) => error instanceof DatabaseBusy && !signal.aborted,
      () => Effect.sleep(20).pipe(Effect.andThen(recoverWhenReady(db, signal))),
    ),
    Effect.catchIf(
      (error) => error instanceof DatabaseBusy && signal.aborted,
      () => Effect.void,
    ),
  );
}

function waitForAbort(signal: AbortSignal): Effect.Effect<void> {
  return Effect.callback((resume) => {
    if (signal.aborted) {
      resume(Effect.void);
      return;
    }
    const stop = (): void => resume(Effect.void);
    signal.addEventListener("abort", stop, { once: true });
    return Effect.sync(() => signal.removeEventListener("abort", stop));
  });
}

function runClaimed(
  db: Database,
  item: Candidate,
  handler: JobHandler,
  clock: Clock,
  signal?: AbortSignal,
): Effect.Effect<void, DatabaseError> {
  return Effect.gen(function* () {
    const timeout = AbortSignal.timeout(Duration.toMillis(handler.timeout));
    const outcome = yield* handler.run({ id: item.id, payload: item.payload }, timeout).pipe(
      Effect.timeout(handler.timeout),
      Effect.map(() => ({
        failed: undefined as PermanentJobFailure | RetryableJobFailure | undefined,
      })),
      Effect.catch((error: unknown) =>
        Effect.succeed({
          failed:
            error instanceof PermanentJobFailure || error instanceof RetryableJobFailure
              ? error
              : new RetryableJobFailure({
                  code: timedOut(error) ? "timeout" : "handler",
                }),
        }),
      ),
      Effect.catchDefect(() =>
        Effect.succeed({ failed: new RetryableJobFailure({ code: "handler" }) }),
      ),
    );
    if (!outcome.failed) {
      yield* finish(
        db,
        item,
        { status: "done", attempts: item.attempts, lastError: null },
        clock,
        signal,
      );
      return;
    }
    const next = afterFailure(item.attempts, outcome.failed instanceof PermanentJobFailure);
    if (item.kind === "job" && item.type === MAIL_JOB && next.status === "failed") {
      yield* recordMailFailure(db, item.id, outcome.failed.code);
    }
    yield* finish(
      db,
      item,
      { status: next.status, attempts: next.attempts, lastError: outcome.failed.code },
      clock,
      signal,
    );
    if (next.status === "failed") {
      log("error", { jobId: item.id, type: item.type, attempts: next.attempts });
    }
  });
}

function timedOut(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "_tag" in error &&
    (error as { _tag: unknown })._tag === "TimeoutError"
  );
}

function finish(
  db: Database,
  item: Candidate,
  patch: { status: "pending" | "done" | "failed"; attempts: number; lastError: string | null },
  clock: Clock,
  signal?: AbortSignal,
): Effect.Effect<void, DatabaseError> {
  const write = () =>
    item.kind === "job"
      ? finishJob(db, item.id, patch, clock.now())
      : finishOutbox(db, item.id, patch, clock.now());
  // Busy means the mark was not stored. The handler already ran, so only the mark is retried.
  const attempt = (): Effect.Effect<void, DatabaseError> =>
    write().pipe(
      Effect.catchIf(
        (error) => error instanceof DatabaseBusy && !signal?.aborted,
        () => Effect.sleep(20).pipe(Effect.andThen(attempt())),
      ),
    );
  return attempt();
}
