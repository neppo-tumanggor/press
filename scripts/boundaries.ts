import { checkRepository } from "./lib/boundaries.ts";

const { files, problems } = await checkRepository(".");
// No files means the search is wrong, not that the code is clean.
if (files === 0) {
  console.error("No source files found under packages/.");
  process.exit(1);
}
for (const problem of problems) console.error(problem);
if (problems.length > 0) process.exit(1);
console.log(`Checked ${files} files.`);
