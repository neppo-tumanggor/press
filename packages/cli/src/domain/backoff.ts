const FIRST_MS = 1_000;
const MAX_MS = 30_000;
export const STABLE_MS = 60_000;

/** Next restart delay: 1s after a stable run, otherwise double the last delay, capped at 30s. */
export function nextRestartDelay(previousDelayMs: number | undefined, livedMs: number): number {
  if (previousDelayMs === undefined || livedMs >= STABLE_MS) return FIRST_MS;
  return Math.min(previousDelayMs * 2, MAX_MS);
}
