// Writes migrations for both databases from the table files, then copies them into the program.
// With --check nothing is written: the command fails if the stored files are not up to date.
import { cp, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import type { Migration } from "../src/db/index.ts";

const root = join(import.meta.dir, "..");
const stored = join("src", "db", "migrations");
const generated = join(root, stored, "migrations.generated.ts");
const check = process.argv.includes("--check");
// Anything else goes to drizzle-kit, for example --name=add-pages.
const extra = process.argv.slice(2).filter((arg) => arg !== "--check");

const DIALECTS = [
  { folder: "sqlite", dialect: "sqlite", tables: "src/*/data/tables.sqlite.ts" },
  { folder: "pg", dialect: "postgresql", tables: "src/*/data/tables.pg.ts" },
] as const;

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function generate(dialect: string, tables: string, out: string): string {
  const result = Bun.spawnSync(
    [
      "bunx",
      "--bun",
      "drizzle-kit",
      "generate",
      "--dialect",
      dialect,
      "--schema",
      tables,
      "--out",
      out,
      ...(check ? [] : extra),
    ],
    { cwd: root, stdin: "ignore" },
  );
  const output = `${result.stdout}${result.stderr}`;
  if (result.exitCode !== 0) fail(output);
  return output;
}

async function read(folder: string): Promise<Migration[]> {
  const journal = Bun.file(join(folder, "meta", "_journal.json"));
  if (!(await journal.exists())) return [];
  const { entries } = (await journal.json()) as { entries: { tag: string }[] };
  return Promise.all(
    entries.map(async ({ tag }) => {
      const sql = await Bun.file(join(folder, `${tag}.sql`)).text();
      return {
        name: tag,
        hash: new Bun.CryptoHasher("sha256").update(sql).digest("hex"),
        statements: sql.split("--> statement-breakpoint").map((part) => part.trim()),
      };
    }),
  );
}

async function render(): Promise<string> {
  const sqlite = await read(join(root, stored, "sqlite"));
  const postgres = await read(join(root, stored, "pg"));
  return `// Written by "bun run db:generate". Do not edit.
import type { Migration } from "../domain/migrations.ts";

export const MIGRATIONS: Record<"sqlite" | "postgres", Migration[]> = ${JSON.stringify(
    { sqlite, postgres },
    null,
    2,
  )};
`;
}

if (check) {
  // drizzle-kit only takes paths inside the project.
  const scratch = await mkdtemp(join(root, ".db-check-"));
  const relative = scratch.slice(root.length + 1);
  const stale: string[] = [];
  try {
    for (const { folder, dialect, tables } of DIALECTS) {
      await cp(join(root, stored, folder), join(scratch, folder), { recursive: true });
      const output = generate(dialect, tables, join(relative, folder));
      // Anything else, including a question about a renamed column, means work is missing.
      if (!output.includes("No schema changes")) stale.push(folder);
    }
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
  if (stale.length > 0) fail(`Tables changed without a migration (${stale.join(", ")}).`);
  if ((await Bun.file(generated).text()) !== (await render())) {
    fail("migrations.generated.ts does not match the SQL files.");
  }
  console.log("Migrations are up to date.");
} else {
  for (const { folder, dialect, tables } of DIALECTS) {
    console.log(generate(dialect, tables, join(stored, folder)));
  }
  await Bun.write(generated, await render());
}
