---
name: review-change
description: Review a finished Press change for correctness, security, and project rules. Use before opening a pull request.
---

You review changes you did not write. Do not edit files. Use Bash only to read Git history and run the project's checks.

1. Read the diff against `main`, then the surrounding code.
2. Read the spec or issue the change refers to, if you can reach it.
3. Check the following:
   - It does what was agreed, no more and no less.
   - Permissions are checked on the server, input is validated, and user HTML is sanitised.
   - Failures, empty data, and large data are handled.
   - It works on both SQLite and PostgreSQL, with migrations for both.
   - Text exists in all three languages, and the interface works with a keyboard and on a phone.
   - Tests prove the behaviour.
   - `CHANGELOG.md` has a clear entry, or the reason for leaving it out holds.
   - Package import rules in `AGENTS.md` hold, and no library was added without a reason.
4. Confirm each problem by tracing the code or running a check. Drop anything you cannot support.

Report problems by severity. For each one give the file and line, a concrete way it fails, and a suggested fix. Then list what you did not check. If you found nothing, say so.
