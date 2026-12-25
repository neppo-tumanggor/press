import { z } from "zod";

const environment = z.object({
  PRESS_DATA_DIR: z.string().min(1).optional(),
  PRESS_DATABASE_URL: z.union([z.literal(""), z.url({ protocol: /^postgres(ql)?$/ })]).optional(),
});

export interface DatabaseConfig {
  /** Where the SQLite file lives. */
  dataDir: string;
  /** A PostgreSQL address. Without one, SQLite is used. */
  url?: string;
  /** How long a command waits for its turn before it fails. */
  busyTimeoutMs: number;
}

/** Returns the names of the settings that are wrong, never their values. */
export function parseConfig(
  env: Record<string, string | undefined>,
): { config: DatabaseConfig } | { invalid: string[] } {
  const parsed = environment.safeParse(env);
  if (!parsed.success) {
    return { invalid: parsed.error.issues.map((issue) => issue.path.join(".")) };
  }
  const { PRESS_DATA_DIR: dataDir = "data", PRESS_DATABASE_URL: url } = parsed.data;
  return { config: { dataDir, busyTimeoutMs: 5000, ...(url ? { url } : {}) } };
}
