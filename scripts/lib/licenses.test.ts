import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test } from "vitest";
import { ALLOWED, checkLicenses, isAllowed } from "./licenses.ts";

test.each([...ALLOWED])("%s is allowed", (license) => {
  expect(isAllowed("x", license)).toBe(true);
});

test.each([
  "GPL-3.0-only",
  "AGPL-3.0-or-later",
  "LGPL-3.0-or-later",
  "MPL-2.0",
  "SSPL-1.0",
  "BUSL-1.1",
  "UNLICENSED",
  "SEE LICENSE IN LICENSE.md",
  "mit",
  "GPL-3.0-only WITH LLVM-exception",
  "MIT AND GPL-3.0-only",
  "MIT OR",
  "(MIT",
  "",
])("%s is refused", (license) => {
  expect(isAllowed("x", license)).toBe(false);
});

test.each([
  ["MIT OR GPL-3.0-only", true],
  ["(MIT OR Apache-2.0)", true],
  ["MIT AND ISC", true],
  ["(GPL-3.0-only OR MIT) AND ISC", true],
  ["MIT AND (GPL-3.0-only OR SSPL-1.0)", false],
  ["Apache-2.0 WITH LLVM-exception", true],
  ["(Apache-2.0 WITH LLVM-exception)", true],
])("%s is allowed: %s", (license, allowed) => {
  expect(isAllowed("x", license)).toBe(allowed);
});

test("an exception covers only the packages it names", () => {
  expect(isAllowed("@img/sharp-libvips-linux-x64", "LGPL-3.0-or-later")).toBe(true);
  expect(isAllowed("@img/sharp-wasm32", "Apache-2.0 AND LGPL-3.0-or-later")).toBe(true);
  expect(isAllowed("lightningcss", "MPL-2.0")).toBe(true);
  expect(isAllowed("lightningcss-linux-x64-gnu", "MPL-2.0")).toBe(true);
  expect(isAllowed("lightningcssx", "MPL-2.0")).toBe(false);
  expect(isAllowed("lightningcss", "LGPL-3.0-or-later")).toBe(false);
  expect(isAllowed("axe-core", "MPL-2.0")).toBe(true);
  expect(isAllowed("@axe-core/playwright", "MPL-2.0")).toBe(true);
  expect(isAllowed("axe-core-extra", "MPL-2.0")).toBe(false);
});

test("installed packages are read, and a missing licence fails", async () => {
  const root = await mkdtemp(join(tmpdir(), "press-licenses-"));
  const add = async (name: string, extra: object): Promise<void> => {
    const file = join(root, "node_modules/.bun", name, "node_modules", name, "package.json");
    await mkdir(dirname(file), { recursive: true });
    await Bun.write(file, JSON.stringify({ name, version: "1.0.0", ...extra }));
  };
  try {
    await add("good", { license: "MIT" });
    await add("bad", { license: "GPL-3.0-only" });
    await add("none", {});
    const result = await checkLicenses(root);
    expect(result.count).toBe(3);
    expect(result.problems).toEqual([
      'bad@1.0.0: licence "GPL-3.0-only" is not allowed',
      "none@1.0.0: no licence stated",
    ]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
