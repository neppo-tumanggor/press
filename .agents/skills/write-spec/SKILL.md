---
name: write-spec
description: Write or update a Press spec (requirements, design, tasks) before any product code is written.
---

Specs live in `.docs/docs-dev/specs/`, which is kept in a separate private repository. If that folder is missing, get it as the Documents section of `AGENTS.md` describes.

1. Read `specification-index.md`, then the requirements, architecture, and module documents the spec refers to. Do not contradict them.
2. Copy `_template-SPEC-xxx-slug/` to `SPEC-<number>-<slug>/`, using the number in the index.
3. Write `requirements.md`: user stories and numbered acceptance criteria in EARS notation. Keywords are in English, the rest in Indonesian.
4. Write `design.md`: components, data, failure handling, correctness properties, and tests. List open decisions with a recommendation for each.
5. Write `tasks.md`: small tasks in waves, riskiest first. Each task names the criteria it satisfies.
6. Check that every criterion has a test and a task.
7. Set the status to `Ditinjau` in all three files and in the index. Ask the maintainer to approve it. Never approve it yourself, and write no product code yet.
