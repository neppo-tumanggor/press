import { expect, test } from "vitest";
import { catalogProblems, readCatalogs } from "./lib/translations.ts";

test("complete catalogs pass", () => {
  expect(
    catalogProblems({
      en: { hello: "Hello" },
      id: { hello: "Halo" },
      "zh-CN": { hello: "你好" },
    }),
  ).toEqual([]);
});

test("a missing key fails", () => {
  expect(
    catalogProblems({
      en: { hello: "Hello" },
      id: { hello: "Halo" },
      "zh-CN": {},
    }),
  ).toContain("zh-CN is missing hello");
});

test("an empty key fails", () => {
  expect(
    catalogProblems({
      en: { hello: "Hello" },
      id: { hello: "" },
      "zh-CN": { hello: "你好" },
    }),
  ).toContain("id:hello is empty");
});

test("the repository catalogs are complete", async () => {
  const catalogs = await readCatalogs("packages/ui/messages");
  expect(catalogProblems(catalogs)).toEqual([]);
});
