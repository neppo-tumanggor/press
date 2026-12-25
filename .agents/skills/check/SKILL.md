---
name: check
description: Run all Press quality checks and explain the results. Use before opening a pull request or when asked whether the project is healthy.
---

1. Read `package.json` to see which scripts exist. If there is no `package.json` or a script is missing, say so and do not invent a replacement.
2. Run these in order: `bun run check`, `bun run test`, `bun run build`. Run `bun run test:e2e` when interface or routing code changed.
3. For each failure, find the cause and show the relevant output. Do not change code unless asked.
4. Finish with a short table of each check and its result: passed, failed, or not run.
