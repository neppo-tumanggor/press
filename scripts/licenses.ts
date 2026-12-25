import { checkLicenses } from "./lib/licenses.ts";

const { count, problems } = await checkLicenses(".");
// No packages means the search is wrong, not that the licences are fine.
if (count === 0) {
  console.error("No installed packages found. Run bun install first.");
  process.exit(1);
}
for (const problem of problems) console.error(problem);
if (problems.length > 0) process.exit(1);
console.log(`Checked the licences of ${count} packages.`);
