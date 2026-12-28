// Which licences a dependency may carry, given that Press itself is MIT.
import { join } from "node:path";

export const ALLOWED = new Set([
  "0BSD",
  "Apache-2.0",
  "BlueOak-1.0.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "CC0-1.0",
  "ISC",
  "MIT",
  "Unlicense",
]);

// Approved by the maintainer for these components only, on the condition that they are used
// unchanged and that their notices are listed before the first release.
export const EXCEPTIONS: { license: string; packages: RegExp }[] = [
  { license: "LGPL-3.0-or-later", packages: /^@img\/sharp-/ },
  { license: "MPL-2.0", packages: /^lightningcss(-|$)/ },
  { license: "MPL-2.0", packages: /^(axe-core|@axe-core\/playwright)$/ },
];

/** Reads an SPDX expression: any side of OR is enough, AND needs both. Unknown forms fail. */
export function isAllowed(name: string, expression: string): boolean {
  const tokens = expression.match(/\(|\)|[^\s()]+/g) ?? [];
  let at = 0;
  const one = (): boolean | undefined => {
    const token = tokens[at++];
    if (token === "(") {
      const inner = any();
      return tokens[at++] === ")" ? inner : undefined;
    }
    if (token === undefined || token === ")" || token === "AND" || token === "OR") return undefined;
    const allowed =
      ALLOWED.has(token) || EXCEPTIONS.some((e) => e.license === token && e.packages.test(name));
    // LLVM-exception only adds permissions on top of an allowed licence.
    if (tokens[at] === "WITH") {
      at += 1;
      const exception = tokens[at++];
      return allowed && exception === "LLVM-exception";
    }
    return allowed;
  };
  const all = (): boolean | undefined => {
    let result = one();
    while (tokens[at] === "AND") {
      at += 1;
      const next = one();
      result = result === undefined || next === undefined ? undefined : result && next;
    }
    return result;
  };
  const any = (): boolean | undefined => {
    let result = all();
    while (tokens[at] === "OR") {
      at += 1;
      const next = all();
      result = result === undefined || next === undefined ? undefined : result || next;
    }
    return result;
  };
  const result = any();
  return at === tokens.length && result === true;
}

/** Checks every package that Bun installed under node_modules/.bun. */
export async function checkLicenses(root: string): Promise<{ count: number; problems: string[] }> {
  const store = join(root, "node_modules", ".bun");
  const manifest = /^[^/]+\/node_modules\/(@[^/]+\/)?[^/]+\/package\.json$/;
  let count = 0;
  const problems = new Set<string>();
  const glob = new Bun.Glob("*/node_modules/**/package.json");
  for await (const found of glob.scan({ cwd: store, dot: true })) {
    if (!manifest.test(found.replaceAll("\\", "/"))) continue;
    const { name, version, license } = await Bun.file(join(store, found)).json();
    count += 1;
    if (typeof license !== "string") problems.add(`${name}@${version}: no licence stated`);
    else if (!isAllowed(name, license)) {
      problems.add(`${name}@${version}: licence "${license}" is not allowed`);
    }
  }
  return { count, problems: [...problems].sort() };
}
