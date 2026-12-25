---
name: implement-task
description: Implement one task from an approved Press spec or accepted issue, on its own branch.
---

The user names the spec or issue and the task. Ask if it is unclear.

1. Read the spec and the task. In `.docs/docs-dev/specs/specification-index.md` its status must be `Disetujui` or `Dikerjakan`. Without `.docs/`, work only from an issue the maintainer has accepted. Otherwise stop and ask.
2. Check that the tasks it depends on are finished.
3. Update `main` and create a branch named as `AGENTS.md` describes. Never work on `main`.
4. Set the spec status to `Dikerjakan`. Write tests for the acceptance criteria, then the code. Stay inside the task.
5. If the design turns out to be wrong, stop and propose a spec change first.
6. Follow the `check` skill and fix what this task broke.
7. Have the change reviewed with the `review-change` skill by an agent or session that did not write it. Fix confirmed problems.
8. Tick the task in `tasks.md` only when its criteria are proven.
9. Follow the `prepare-pr` skill. The task ends with a pull request on GitHub, not with local commits.

Report the pull request link, how the change was tested, and what is still open.
