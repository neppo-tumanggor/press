// Runs every static check, even after one fails, so that one run shows all the problems.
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
];

const failed: string[] = [];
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
