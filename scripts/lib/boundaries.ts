// The import rules of AGENTS.md, as data and as a check over source text.
import { dirname, join, relative, resolve, sep } from "node:path";
import ts from "typescript";

/** "types" allows only `import type`, which leaves nothing behind at run time. */
export type Access = "any" | "types";

export const ALLOWED: Record<string, Record<string, Access>> = {
  web: {
    core: "any",
    renderer: "any",
    ui: "any",
    admin: "any",
    editor: "any",
    "theme-default": "any",
    "plugin-host": "any",
  },
  admin: { ui: "any", core: "types" },
  editor: { ui: "any", renderer: "any", core: "types" },
  "plugin-host": { core: "any", "plugin-sdk": "any" },
  "theme-default": { "plugin-sdk": "any" },
  renderer: { core: "types" },
  cli: { core: "any", web: "any" },
  core: {},
  ui: {},
  "plugin-sdk": {},
};

export interface Import {
  /** Undefined when the path is not a plain string, so it cannot be checked. */
  path: string | undefined;
  typeOnly: boolean;
}

/** An .astro file holds code in its frontmatter and in its script tags. */
function astroCode(source: string): string {
  const frontmatter = /^\s*---\r?\n([\s\S]*?)\r?\n---/.exec(source)?.[1] ?? "";
  const scripts = [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  return [frontmatter, ...scripts].join("\n;\n");
}

export function findImports(file: string, source: string): Import[] {
  const astro = file.endsWith(".astro");
  const tree = ts.createSourceFile(
    astro ? `${file}.ts` : file,
    astro ? astroCode(source) : source,
    ts.ScriptTarget.Latest,
    true,
  );
  const found: Import[] = [];
  const add = (node: ts.Node | undefined, typeOnly: boolean): void => {
    const path = node && ts.isStringLiteralLike(node) ? node.text : undefined;
    found.push({ path, typeOnly });
  };

  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node)) {
      add(node.moduleSpecifier, node.importClause?.phaseModifier === ts.SyntaxKind.TypeKeyword);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      add(node.moduleSpecifier, node.isTypeOnly);
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      add(node.argument.literal, true);
    } else if (
      ts.isImportEqualsDeclaration(node) &&
      ts.isExternalModuleReference(node.moduleReference)
    ) {
      add(node.moduleReference.expression, node.isTypeOnly);
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === "require"))
    ) {
      add(node.arguments[0], false);
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return found;
}

/** Splits "packages/<name>/src/<rest>" style paths, relative to the repository root. */
function locate(path: string): { pkg: string; inner: string[] } | undefined {
  const [top, pkg, ...inner] = path.split("/");
  return top === "packages" && pkg ? { pkg, inner } : undefined;
}

/** A module of core is a folder directly under packages/core/src. */
function coreModule(inner: string[]): string | undefined {
  return inner[0] === "src" && inner.length > 2 ? inner[1] : undefined;
}

function coreProblem(from: string[], to: string[]): string | undefined {
  const [src, target, ...rest] = to;
  if (src !== "src" || target === undefined) return undefined;
  if (rest.length === 0 && /\.[cm]?[jt]sx?$/.test(target)) return undefined;
  if (coreModule(from) !== target) {
    const entry = rest.join("/");
    return /^(index(\.[jt]s)?)?$/.test(entry)
      ? undefined
      : `only the index.ts of module "${target}" may be imported`;
  }
  const inDomain = from[2] === "domain";
  return inDomain && (rest[0] === "app" || rest[0] === "data")
    ? `domain may not import ${rest[0]}`
    : undefined;
}

/** Checks one file. `file` is relative to the repository root and uses "/". */
export function checkFile(file: string, source: string): string[] {
  const from = locate(file);
  if (!from) return [];
  const rules = ALLOWED[from.pkg];
  if (!rules) return [`${file}: package "${from.pkg}" has no import rule`];

  const problems: string[] = [];
  for (const { path, typeOnly } of findImports(file, source)) {
    const report = (why: string): void => {
      problems.push(`${file}: import "${path}": ${why}`);
    };
    if (path === undefined) {
      problems.push(`${file}: an import whose path is not a plain string cannot be checked`);
      continue;
    }
    if (path.startsWith(".") || path.startsWith("/")) {
      const root = resolve("/repo");
      const target = resolve(root, dirname(file), path);
      const to = locate(relative(root, target).split(sep).join("/"));
      if (to?.pkg !== from.pkg) report("a path may not leave its own package");
      else if (from.pkg === "core") {
        const why = coreProblem(from.inner, to.inner);
        if (why) report(why);
      }
      continue;
    }
    const name = /^@press\/([^/]+)/.exec(path)?.[1];
    if (name === undefined || name === from.pkg) continue;
    const access = rules[name];
    if (!access) report(`${from.pkg} may not import ${name}`);
    else if (access === "types" && !typeOnly) {
      report(`${from.pkg} may import only types from ${name}; use "import type"`);
    }
  }
  return problems;
}

export async function checkRepository(
  root: string,
): Promise<{ files: number; problems: string[] }> {
  const glob = new Bun.Glob("packages/*/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,astro}");
  let files = 0;
  const problems: string[] = [];
  for await (const found of glob.scan({ cwd: root, dot: false })) {
    const file = found.split(sep).join("/");
    if (/(^|\/)(node_modules|dist)\//.test(file)) continue;
    files += 1;
    problems.push(...checkFile(file, await Bun.file(join(root, file)).text()));
  }
  return { files, problems: problems.sort() };
}
