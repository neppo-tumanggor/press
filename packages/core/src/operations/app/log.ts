export type LogLevel = "debug" | "info" | "warn" | "error";

/** One JSON line. Callers pass codes and ids, never payloads or secrets. */
export function log(level: LogLevel, fields: Record<string, string | number>): void {
  process.stdout.write(`${JSON.stringify({ level, ...fields })}\n`);
}
