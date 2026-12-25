import { describe, expect, test } from "vitest";
import { parseConfig } from "./config.ts";

describe("parseConfig", () => {
  test("uses SQLite in ./data without any setting", () => {
    expect(parseConfig({})).toEqual({ config: { dataDir: "data", busyTimeoutMs: 5000 } });
    expect(parseConfig({ PRESS_DATABASE_URL: "" })).toEqual(parseConfig({}));
  });

  test("takes the data folder and a PostgreSQL address", () => {
    const url = "postgresql://press:secret@db.example:5432/press?sslmode=require";
    expect(parseConfig({ PRESS_DATA_DIR: "/srv/press", PRESS_DATABASE_URL: url })).toEqual({
      config: { dataDir: "/srv/press", url, busyTimeoutMs: 5000 },
    });
  });

  test("names a wrong setting without repeating its value", () => {
    const result = parseConfig({ PRESS_DATABASE_URL: "mysql://press:secret@db/press" });
    expect(result).toEqual({ invalid: ["PRESS_DATABASE_URL"] });
    expect(JSON.stringify(result)).not.toContain("secret");
  });
});
