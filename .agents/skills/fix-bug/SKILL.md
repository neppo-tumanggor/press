---
name: fix-bug
description: Fix a Press bug, using the short path for small bugs and a bugfix spec for large ones.
---

1. Reproduce the bug or collect exact steps. If you cannot, report what is missing and stop.
2. Choose the path with the table under "Fixing bugs" in `AGENTS.md`, and say which one you chose and why.

**Short path**
1. Create the branch `fix/<slug>` from an up-to-date `main`.
2. Write a test that fails because of the bug, and show the failure.
3. Make the smallest fix. Stop and switch paths if the cause is not what you thought.
4. Add a changelog entry under Fixed, have the change reviewed, and follow the `prepare-pr` skill.

**Bugfix spec**
1. Copy `.docs/docs-dev/specs/_template-BUG-xxx-slug/` to `BUG-<number>-<slug>/`. If you work for the maintainer and `.docs/` is missing, get it as the Documents section of `AGENTS.md` describes. Outside contributors write the same content in the issue instead and wait for approval.
2. Write `bugfix.md`. Pair every wrong behaviour (`WHEN ... THEN the system ...`) with the right one (`WHEN ... THEN the system SHALL ...`), and list what must stay (`WHEN ... THEN the system SHALL CONTINUE TO ...`).
3. Find the root cause and prove it in the code. Write `design.md` and `tasks.md`.
4. Set the status to `Ditinjau`, add it to the index, and wait for the maintainer's approval.
5. On the branch `fix/bug-<number>-<slug>`, first write the test that fails on the old code and the tests for unchanged behaviour that pass on it.
6. Fix the bug. The same tests must now pass without being edited.
7. Add a changelog entry under Fixed, have the change reviewed, update the spec status, and follow the `prepare-pr` skill.
