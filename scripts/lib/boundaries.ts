// The import rules of AGENTS.md, as data and as a check over source text.
import { dirname, join, relative, resolve, sep } from "node:path";
import { parse } from "@astrojs/compiler-rs";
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

export interface Findings {
  imports: Import[];
  /** Problems that are not about where an import points. */
  errors: string[];
}

const UNCHECKABLE = "createRequire builds imports that cannot be checked";

/** Reads .ts and .js files with the TypeScript parser. */
function readScript(file: string, source: string): Findings {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const found: Findings = { imports: [], errors: [] };
  const add = (node: ts.Node | undefined, typeOnly: boolean): void => {
    const path = node && ts.isStringLiteralLike(node) ? node.text : undefined;
    found.imports.push({ path, typeOnly });
  };
  // `/// <reference>` comments also tie a file to another one.
  for (const { fileName } of tree.referencedFiles) {
    const path = fileName.startsWith(".") ? fileName : `./${fileName}`;
    found.imports.push({ path, typeOnly: true });
  }
  for (const { fileName } of tree.typeReferenceDirectives) {
    found.imports.push({ path: fileName, typeOnly: true });
  }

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
    } else if (ts.isCallExpression(node)) {
      const callee = node.expression.getText(tree);
      if (
        node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        /^(require|require\.resolve|module\.require|import\.meta\.require)$/.test(callee)
      ) {
        add(node.arguments[0], false);
      } else if (/^import\.meta\.glob(Eager)?$/.test(callee)) {
        const [first] = node.arguments;
        const patterns = first && ts.isArrayLiteralExpression(first) ? first.elements : [first];
        for (const pattern of patterns) {
          const excluded =
            pattern && ts.isStringLiteralLike(pattern) && pattern.text.startsWith("!");
          if (!excluded) add(pattern, false);
        }
      }
    } else if (
      ts.isNewExpression(node) &&
      node.expression.getText(tree) === "URL" &&
      node.arguments?.[1]?.getText(tree) === "import.meta.url"
    ) {
      add(node.arguments[0], false);
    } else if (ts.isIdentifier(node) && node.text === "createRequire") {
      if (!found.errors.includes(UNCHECKABLE)) found.errors.push(UNCHECKABLE);
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return found;
}

/** A node of the syntax tree that Astro's compiler returns. */
type Node = { type?: string; [key: string]: unknown };

const asNode = (value: unknown): Node | undefined =>
  typeof value === "object" && value !== null ? (value as Node) : undefined;

const literal = (value: unknown): string | undefined => {
  const node = asNode(value);
  return node?.type === "Literal" && typeof node.value === "string" ? node.value : undefined;
};

/** `a.b.c` and `import.meta.glob` as text, for comparing callees. */
function dotted(value: unknown): string {
  const node = asNode(value);
  if (node?.type === "Identifier") return String(node.name);
  if (node?.type === "MetaProperty") return "import.meta";
  if (node?.type === "MemberExpression") return `${dotted(node.object)}.${dotted(node.property)}`;
  return "";
}

/** A `<script src>` that Astro bundles is an import too. */
function scriptSource(element: Node): string | undefined {
  const opening = asNode(element.openingElement);
  if (asNode(opening?.name)?.name !== "script") return undefined;
  const attributes = (opening?.attributes ?? []) as Node[];
  if (attributes.some((a) => JSON.stringify(a.name ?? "").includes("inline"))) return undefined;
  const src = literal(attributes.find((a) => asNode(a.name)?.name === "src")?.value);
  return src && !/^(https?:)?\/\//.test(src) ? src : undefined;
}

/**
 * Reads .astro files with Astro's own compiler, so that the frontmatter, the expressions in
 * the template and the script tags are all seen exactly as the build sees them.
 */
function readAstro(source: string): Findings {
  const { ast, diagnostics } = parse(source);
  const found: Findings = { imports: [], errors: [] };
  if (diagnostics.length > 0) found.errors.push("cannot be parsed, so it cannot be checked");
  const add = (value: unknown, typeOnly: boolean): void => {
    found.imports.push({ path: literal(value), typeOnly });
  };

  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    const node = asNode(value);
    if (!node) return;
    switch (node.type) {
      case "ImportDeclaration":
        add(node.source, node.importKind === "type");
        break;
      case "ExportNamedDeclaration":
      case "ExportAllDeclaration":
        if (node.source) add(node.source, node.exportKind === "type");
        break;
      case "ImportExpression":
        add(node.source, false);
        break;
      case "TSImportType":
        add(node.source ?? asNode(node.argument)?.literal, true);
        break;
      case "CallExpression": {
        const callee = dotted(node.callee);
        const [first] = node.arguments as unknown[];
        if (/^(require|require\.resolve|module\.require|import\.meta\.require)$/.test(callee)) {
          add(first, false);
        } else if (/^import\.meta\.glob(Eager)?$/.test(callee)) {
          const node = asNode(first);
          const patterns =
            node?.type === "ArrayExpression" ? (node.elements as unknown[]) : [first];
          for (const pattern of patterns) {
            if (!literal(pattern)?.startsWith("!")) add(pattern, false);
          }
        }
        break;
      }
      case "NewExpression": {
        const [first, second] = node.arguments as unknown[];
        if (dotted(node.callee) === "URL" && dotted(second) === "import.meta.url") {
          add(first, false);
        }
        break;
      }
      case "Identifier":
        if (node.name === "createRequire") found.errors.push(UNCHECKABLE);
        break;
      case "TSAnyKeyword":
        found.errors.push('"any" is not allowed');
        break;
      case "JSXElement": {
        const src = scriptSource(node);
        if (src !== undefined) found.imports.push({ path: src, typeOnly: false });
        break;
      }
    }
    for (const child of Object.values(node)) visit(child);
  };
  visit(ast);
  return found;
}

export function readSource(file: string, source: string): Findings {
  return file.endsWith(".astro") ? readAstro(source) : readScript(file, source);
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

const SOURCE_FILE = /\.[cm]?[jt]sx?$/;

function coreProblem(from: string[], to: string[]): string | undefined {
  const [src, target, ...rest] = to;
  const inDomain = from[2] === "domain";
  const isIndex = (name: string): boolean => /^(index(\.[cm]?[jt]s)?)?$/.test(name);
  if (src !== "src" || target === undefined || (rest.length === 0 && isIndex(target))) {
    return inDomain ? "domain may not import the index of core" : undefined;
  }
  if (rest.length === 0 && SOURCE_FILE.test(target)) return undefined;
  if (coreModule(from) !== target) {
    return isIndex(rest.join("/"))
      ? undefined
      : `only the index.ts of module "${target}" may be imported`;
  }
  if (!inDomain) return undefined;
  // An index re-exports the layers above, so domain may not go through it either.
  if (isIndex(rest.join("/"))) return "domain may not import the index of its own module";
  const layer = /^(app|data)(\.[cm]?[jt]sx?)?$/.exec(rest[0] ?? "")?.[1];
  return layer ? `domain may not import ${layer}` : undefined;
}

/** Checks one file. `file` is relative to the repository root and uses "/". */
export function checkFile(file: string, source: string): string[] {
  const from = locate(file);
  if (!from) return [];
  const rules = ALLOWED[from.pkg];
  if (!rules) return [`${file}: package "${from.pkg}" has no import rule`];

  const { imports, errors } = readSource(file, source);
  const problems: string[] = errors.map((why) => `${file}: ${why}`);
  for (const { path, typeOnly } of imports) {
    const report = (why: string): void => {
      problems.push(`${file}: import "${path}": ${why}`);
    };
    if (path === undefined) {
      problems.push(`${file}: an import whose path is not a plain string cannot be checked`);
      continue;
    }
    if (path.startsWith("file:")) {
      report("a file: address cannot be checked");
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
    if (name === undefined) continue;
    if (name === from.pkg) {
      if (name === "core") report("inside core, import a module by its path");
      continue;
    }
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
  for await (const found of glob.scan({ cwd: root, dot: true })) {
    const file = found.split(sep).join("/");
    if (/(^|\/)(node_modules|dist|\.astro|paraglide|project\.inlang)\//.test(file)) continue;
    files += 1;
    problems.push(...checkFile(file, await Bun.file(join(root, file)).text()));
  }
  return { files, problems: problems.sort() };
}
