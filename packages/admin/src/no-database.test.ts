import { expect, test } from "vitest";

test("admin source does not import the database or core runtime", async () => {
  const glob = new Bun.Glob("packages/admin/src/**/*.{ts,tsx}");
  let checked = 0;
  for await (const file of glob.scan(".")) {
    if (file.endsWith(".test.ts") || file.endsWith(".test.tsx")) continue;
    checked += 1;
    const source = await Bun.file(file).text();
    expect(source).not.toMatch(/@press\/core|drizzle|database/i);
  }
  expect(checked).toBeGreaterThan(0);
});
