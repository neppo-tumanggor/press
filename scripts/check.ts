// Runs every static check, even after one fails, so that one run shows all the problems.
export {};

const astroEnv = { ASTRO_TELEMETRY_DISABLED: "1" };

interface Step {
  name: string;
  command: string[];
  cwd?: string;
}

const projects = [".", ...new Bun.Glob("packages/*/tsconfig.json").scanSync(".")]
  .filter((path) => path !== "packages/web/tsconfig.json")
  .sort();

const steps: Step[] = [
  {
    name: "compile translations",
    command: [
      "bunx",
      "--bun",
      "paraglide-js",
      "compile",
      "--project",
      "./project.inlang",
      "--outdir",
      "./src/paraglide",
      "--emit-ts-declarations",
      "--no-emit-git-ignore",
      "--no-emit-prettier-ignore",
      "--no-emit-readme",
      "--strategy",
      "cookie",
      "baseLocale",
    ],
    cwd: "packages/ui",
  },
  { name: "format and lint", command: ["bunx", "biome", "check", "--error-on-warnings", "."] },
  ...projects.map((project) => ({
    name: `types: ${project}`,
    command: ["bunx", "tsc", "-p", project],
  })),
  {
    name: "types: web",
    command: ["bun", "--bun", "astro", "check", "--minimumFailingSeverity", "warning"],
    cwd: "packages/web",
  },
  { name: "import boundaries", command: ["bun", "scripts/boundaries.ts"] },
  { name: "migrations", command: ["bun", "packages/core/scripts/db-generate.ts", "--check"] },
  { name: "translations", command: ["bun", "scripts/translations.ts"] },
];

const failed: string[] = [];

// Ways of having a file that no type check reads, or that a check skips.
const NO_CHECK = /^\s*(\/\/|\/\*+|\*)\s*@ts-nocheck/m;
const sources = new Bun.Glob("{packages,scripts,tests}/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,astro}");
for (const file of sources.scanSync({ cwd: ".", dot: true })) {
  if (/(^|\/)(node_modules|dist|\.astro|paraglide|project\.inlang)\//.test(file)) continue;
  const unchecked = file.endsWith(".astro") && !file.startsWith("packages/web/");
  if (unchecked)
    console.error(`${file}: .astro files are only type checked in packages/web so far`);
  const silenced = NO_CHECK.test(await Bun.file(file).text());
  if (silenced) console.error(`${file}: @ts-nocheck is not allowed`);
  if (unchecked || silenced) failed.push(file);
}

for (const { name, command, cwd } of steps) {
  console.log(`\n== ${name}`);
  const result = Bun.spawnSync(command, {
    cwd: cwd ?? ".",
    env: { ...process.env, ...astroEnv },
    stdio: ["inherit", "inherit", "inherit"],
  });
  if (result.exitCode !== 0) failed.push(name);
}

if (failed.length > 0) {
  console.error(`\nFailed: ${failed.join(", ")}`);
  process.exit(1);
}
console.log("\nAll checks passed.");
