import { describe, expect, test } from "vitest";
import { parseServerConfig } from "./config.ts";

describe("server settings", () => {
  test("uses port 3000 and one web process by default", () => {
    expect(parseServerConfig({})).toEqual({
      config: {
        database: { dataDir: "data", busyTimeoutMs: 5000 },
        port: 3000,
        webProcesses: 1,
      },
    });
  });

  test("names a bad port or process count and never returns the value", () => {
    expect(parseServerConfig({ PRESS_PORT: "nope", PRESS_WEB_PROCESSES: "0" })).toEqual({
      invalid: ["PRESS_PORT", "PRESS_WEB_PROCESSES"],
    });
    const secret = parseServerConfig({
      PRESS_DATABASE_URL: "postgres://press:hunter2@localhost:not-a-port/press",
    });
    expect(secret).toEqual({ invalid: ["PRESS_DATABASE_URL"] });
    expect(JSON.stringify(secret)).not.toContain("hunter2");
  });

  test("rejects a web process count that would pass port 65535", () => {
    expect(parseServerConfig({ PRESS_PORT: "65535", PRESS_WEB_PROCESSES: "2" })).toEqual({
      invalid: ["PRESS_WEB_PROCESSES"],
    });
  });
});
