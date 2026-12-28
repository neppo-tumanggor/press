import type { Duration, Effect } from "effect";
import type { JobFailure } from "../domain/errors.ts";

export interface WorkItem {
  id: string;
  payload: unknown;
}

/** A handler must name its own time limit. There is no silent default. */
export interface JobHandler {
  timeout: Duration.Duration;
  run: (item: WorkItem, signal: AbortSignal) => Effect.Effect<void, JobFailure>;
}

const jobs = new Map<string, JobHandler>();
const events = new Map<string, JobHandler>();

export function registerJob(type: string, handler: JobHandler): void {
  jobs.set(type, handler);
}

export function registerEvent(type: string, handler: JobHandler): void {
  events.set(type, handler);
}

export function jobHandler(type: string): JobHandler | undefined {
  return jobs.get(type);
}

export function eventHandler(type: string): JobHandler | undefined {
  return events.get(type);
}

export function jobTypes(): string[] {
  return [...jobs.keys()];
}

export function eventTypes(): string[] {
  return [...events.keys()];
}

/** Tests start from an empty registry. */
export function resetHandlers(): void {
  jobs.clear();
  events.clear();
}
