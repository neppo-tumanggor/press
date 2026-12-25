import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, test } from "vitest";
import { ALLOWED, checkFile, checkRepository } from "./boundaries.ts";

// Written out again from AGENTS.md on purpose, so a wrong edit to ALLOWED fails here.
const VALUE: Record<string, string[]> = {
  web: ["core", "renderer", "ui", "admin", "editor", "theme-default", "plugin-host"],
  admin: ["ui"],
  editor: ["ui", "renderer"],
  "plugin-host": ["core", "plugin-sdk"],
  "theme-default": ["plugin-sdk"],
  renderer: [],
  cli: ["core", "web"],
  core: [],
  ui: [],
  "plugin-sdk": [],
};
const TYPES_ONLY: Record<string, string[]> = {
  admin: ["core"],
  editor: ["core"],
  renderer: ["core"],
};

const names = Object.keys(VALUE);
const pairs = names.flatMap((from) =>
  names.filter((to) => to !== from).map((to) => [from, to] as const),
);

test("every package has a rule", () => {
  expect(Object.keys(ALLOWED).sort()).toEqual([...names].sort());
});

describe.each(pairs)("%s importing %s", (from, to) => {
  const file = `packages/${from}/src/a.ts`;
  const valueAllowed = VALUE[from]?.includes(to) ?? false;
  const typeAllowed = valueAllowed || (TYPES_ONLY[from]?.includes(to) ?? false);

  test("values", () => {
    const problems = checkFile(file, `import { x } from "@press/${to}";`);
    expect(problems.length === 0).toBe(valueAllowed);
  });

  test("types", () => {
    const problems = checkFile(file, `import type { X } from "@press/${to}";`);
    expect(problems.length === 0).toBe(typeAllowed);
  });
});

test.each([
  'import "@press/core";',
  'export * from "@press/core";',
  'const x = await import("@press/core");',
  'const x = require("@press/core");',
  'import { type X } from "@press/core";',
  'import x = require("@press/core");',
  'import "@press/core/src/identity/data/users";',
  'import "../../core/src/index.ts";',
  'import "../../../scripts/check.ts";',
  "const x = await import(name);",
])("ui may not write: %s", (source) => {
  expect(checkFile("packages/ui/src/a.ts", source)).toHaveLength(1);
});

test.each([
  'import.meta.glob("../../core/src/*.ts");',
  'import.meta.glob(["./*.ts", "../../core/src/*.ts"]);',
  'new Worker(new URL("../../core/src/index.ts", import.meta.url));',
  '/// <reference path="../../core/src/index.ts" />',
  '/// <reference types="@press/core" />',
  'import.meta.require("@press/core");',
  'module.require("@press/core");',
  'require.resolve("@press/core");',
  'import { createRequire } from "node:module";',
  'import "file:///repo/packages/core/src/index.ts";',
])("ui may not get round the rules with: %s", (source) => {
  expect(checkFile("packages/ui/src/a.ts", source)).toHaveLength(1);
});

test.each([
  '---\nimport "@press/core";\n---\n<p />',
  '--- \nimport "@press/core";\n--- \n<p />',
  '<p>{(await import("@press/core")).name}</p>',
  '<script src="../../core/src/index.ts"></script>',
  '<script type="module" data-a=">">import "@press/core";</script >',
  '---\nconst m = import.meta.glob("../../core/src/*.ts");\n---\n<p />',
  "<p>{[1].map((a: any) => a)}</p>",
])("ui may not write in .astro: %s", (source) => {
  expect(checkFile("packages/ui/src/a.astro", source)).toHaveLength(1);
});

test.each([
  'import "./b.ts";\nimport.meta.glob(["./*.ts", "!./c.ts"]);',
  'new URL("./a.png", import.meta.url);',
])("ui may write: %s", (source) => {
  expect(checkFile("packages/ui/src/a.ts", source)).toEqual([]);
});

test("a message names the file and the import", () => {
  expect(checkFile("packages/ui/src/a.ts", 'import "@press/core";')).toEqual([
    'packages/ui/src/a.ts: import "@press/core": ui may not import core',
  ]);
});

test.each([
  ["src/content/app/save.ts", "../../identity/index.ts", true],
  ["src/content/app/save.ts", "../../identity", true],
  ["src/content/app/save.ts", "../data/entries.ts", true],
  ["src/content/app/save.ts", "../../identity/data/users.ts", false],
  ["src/index.ts", "./identity/index.ts", true],
  ["src/index.ts", "./identity/domain/user.ts", false],
  ["src/content/domain/entry.ts", "./slug.ts", true],
  ["src/content/domain/entry.ts", "../app/save.ts", false],
  ["src/content/domain/entry.ts", "../data/entries.ts", false],
  ["src/content/domain/entry.ts", "../data.ts", false],
  ["src/content/domain/entry.ts", "../app", false],
  ["src/content/domain/entry.ts", "../index.ts", false],
  ["src/content/domain/entry.ts", "../..", false],
  ["src/content/domain/entry.ts", "../../index.ts", false],
  ["src/content/domain/entry.ts", "@press/core", false],
  ["src/content/app/save.ts", "@press/core", false],
])("core: %s importing %s is allowed: %s", (file, path, allowed) => {
  const problems = checkFile(`packages/core/${file}`, `import "${path}";`);
  expect(problems.length === 0).toBe(allowed);
});

test("the repository check reads files from disk and skips build output", async () => {
  const root = await mkdtemp(join(tmpdir(), "press-boundaries-"));
  try {
    for (const file of ["packages/ui/src/a.tsx", "packages/ui/dist/b.js"]) {
      await mkdir(dirname(join(root, file)), { recursive: true });
      await Bun.write(join(root, file), 'import "@press/core";');
    }
    const result = await checkRepository(root);
    expect(result.files).toBe(1);
    expect(result.problems).toHaveLength(1);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
