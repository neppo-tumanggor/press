import { expect, test } from "vitest";

test("admin source does not import the database or core runtime", async () => {
  const files = ["dashboard.tsx", "panel-boundary.tsx", "index.ts"];
  for (const file of files) {
    const source = await Bun.file(`packages/admin/src/${file}`).text();
    expect(source).not.toMatch(/@press\/core|drizzle|database/i);
  }
});
