import { catalogProblems, readCatalogs } from "./lib/translations.ts";

const dir = "packages/ui/messages";
const catalogs = await readCatalogs(dir);
const problems = catalogProblems(catalogs);
if (Object.keys(catalogs).length === 0) {
  console.error(`No message catalogs found in ${dir}.`);
  process.exit(1);
}
for (const problem of problems) console.error(problem);
if (problems.length > 0) process.exit(1);
console.log("Checked translations for en, id, and zh-CN.");
