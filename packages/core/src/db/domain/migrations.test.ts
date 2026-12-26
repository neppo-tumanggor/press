import { describe, expect, test } from "vitest";
import { code, endsTransaction } from "./migrations.ts";

describe("endsTransaction", () => {
  test.each([
    "COMMIT",
    "CREATE TABLE a (id int); commit; CREATE TABLE b (id int)",
    "-- note\nEND",
    "/* note */ ROLLBACK",
    "START TRANSACTION",
  ])("refuses %j", (sql) => {
    expect(endsTransaction(sql)).toBe(true);
  });

  test.each([
    "CREATE TRIGGER t AFTER INSERT ON a BEGIN UPDATE a SET n = 1; END",
    "UPDATE a SET n = CASE WHEN n > 0 THEN 1 ELSE 0 END",
    "CREATE FUNCTION f() RETURNS void AS $$ BEGIN NULL; END; $$ LANGUAGE plpgsql",
    "INSERT INTO a VALUES ('; commit; ')",
    "CREATE TEMP TABLE b (id int) ON COMMIT DROP",
  ])("accepts %j", (sql) => {
    expect(endsTransaction(sql)).toBe(false);
  });
});

test("a part that holds only comments has no code", () => {
  expect(code("-- Custom SQL migration file\n/* nothing yet */")).toBe("");
});
