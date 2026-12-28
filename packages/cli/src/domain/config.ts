import { type DatabaseConfig, parseConfig } from "@press/core";

export interface ServerConfig {
  database: DatabaseConfig;
  port: number;
  webProcesses: number;
}

/** Names of the settings that are wrong. Values, including passwords, are never returned. */
export function parseServerConfig(
  env: Record<string, string | undefined>,
): { config: ServerConfig } | { invalid: string[] } {
  const database = parseConfig(env);
  const invalid = "invalid" in database ? [...database.invalid] : [];
  const port = wholeNumber(env.PRESS_PORT, 3000, 1, 65535);
  const webProcesses = wholeNumber(env.PRESS_WEB_PROCESSES, 1, 1);
  if (port === undefined) invalid.push("PRESS_PORT");
  if (webProcesses === undefined) invalid.push("PRESS_WEB_PROCESSES");
  if (port !== undefined && webProcesses !== undefined && port + webProcesses - 1 > 65535) {
    invalid.push("PRESS_WEB_PROCESSES");
  }
  if (
    invalid.length > 0 ||
    !("config" in database) ||
    port === undefined ||
    webProcesses === undefined
  ) {
    return { invalid };
  }
  return { config: { database: database.config, port, webProcesses } };
}

function wholeNumber(
  raw: string | undefined,
  fallback: number,
  min: number,
  max = Number.MAX_SAFE_INTEGER,
): number | undefined {
  if (raw === undefined || raw === "") return fallback;
  if (!/^[0-9]+$/.test(raw)) return undefined;
  const value = Number(raw);
  return value >= min && value <= max ? value : undefined;
}
