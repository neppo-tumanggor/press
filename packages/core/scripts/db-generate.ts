// Writes migrations for both databases from the table files, then copies them into the program.
// With --check nothing is written: the command fails if the stored files are not up to date.
import { cp, mkdtemp, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { code, endsTransaction, type Migration } from "../src/db/index.ts";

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

/** drizzle-kit ends with code 0 even when it fails, so only `verify` says whether it worked. */
function generate(dialect: string, tables: string, out: string, ask: boolean): string {
  const command = ["bunx", "--bun", "drizzle-kit", "generate", "--dialect", dialect];
  command.push("--schema", tables, "--out", out, ...(ask ? extra : []));
  if (!ask) {
    const result = Bun.spawnSync(command, { cwd: root, stdin: "ignore" });
    return `${result.stdout}${result.stderr}`;
  }
  // With the terminal attached, drizzle-kit can ask whether a column was renamed.
  Bun.spawnSync(command, { cwd: root, stdio: ["inherit", "inherit", "inherit"] });
  return "";
}

async function read(folder: string): Promise<Migration[]> {
  const journal = Bun.file(join(folder, "meta", "_journal.json"));
  if (!(await journal.exists())) return [];
  const { entries } = (await journal.json()) as { entries: { tag: string }[] };
  return Promise.all(
    entries.map(async ({ tag }) => {
      const sql = (await Bun.file(join(folder, `${tag}.sql`)).text()).replace(/\r\n/g, "\n");
      return {
        name: tag,
        hash: new Bun.CryptoHasher("sha256").update(sql).digest("hex"),
        // SQLite refuses a part that holds nothing but comments.
        statements: sql.split("--> statement-breakpoint").filter((part) => code(part) !== ""),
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

/** What is wrong with the stored files, if anything. */
async function verify(): Promise<string[]> {
  const problems: string[] = [];
  // drizzle-kit only takes paths inside the project.
  const scratch = await mkdtemp(join(root, ".db-check-"));
  try {
    for (const { folder, dialect, tables } of DIALECTS) {
      const source = join(root, stored, folder);
      await cp(source, join(scratch, folder), { recursive: true });
      const out = join(scratch.slice(root.length + 1), folder);
      const output = generate(dialect, tables, out, false);
      // Anything else, including a question about a renamed column, means work is missing.
      if (!output.includes("No schema changes")) {
        problems.push(`Tables changed without a migration (${folder}).\n${output}`);
      }
      const listed = await read(source);
      for (const file of await readdir(source)) {
        if (file.endsWith(".sql") && !listed.some(({ name }) => `${name}.sql` === file)) {
          problems.push(`${folder}/${file} is not listed in meta/_journal.json.`);
        }
      }
      for (const { name, statements } of listed) {
        if (statements.some(endsTransaction)) {
          problems.push(
            `${folder}/${name} may not begin, commit or roll back a transaction. Put a trigger in a part of its own.`,
          );
        }
      }
    }
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
  if ((await Bun.file(generated).text()) !== (await render())) {
    problems.push("migrations.generated.ts does not match the SQL files.");
  }
  return problems;
}

/** How many migrations are stored for both databases together. */
async function count(): Promise<number> {
  const lists = await Promise.all(DIALECTS.map(({ folder }) => read(join(root, stored, folder))));
  return lists.flat().length;
}

if (!check) {
  const before = await count();
  for (const { folder, dialect, tables } of DIALECTS) {
    generate(dialect, tables, join(stored, folder), true);
  }
  await Bun.write(generated, await render());
  // A mistyped option makes drizzle-kit do nothing and still end with code 0.
  if (extra.length > 0 && (await count()) === before) {
    fail(`Nothing was generated. Check the options: ${extra.join(" ")}`);
  }
}
const problems = await verify();
if (problems.length > 0) fail(problems.join("\n"));
console.log("Migrations are up to date.");
