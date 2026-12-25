---
name: prepare-pr
description: Check, push, and open a GitHub pull request for the current Press branch.
---

1. Confirm the branch is not `main` and the diff holds one topic. Suggest a split above about 400 changed lines, excluding generated files.
2. Follow the `check` skill. Stop if anything fails.
3. Look through the diff for secrets, personal data, and files from `.docs/`, `.docs-master/`, or `CLAUDE.local.md`. None may be committed.
4. Confirm `CHANGELOG.md` has an entry under `[Unreleased]`, or state in the description why none is needed.
5. Write a Conventional Commit title and this description:
   - **What changes:** a summary a non-developer can follow
   - **Why:** the reason, complete without internal documents, plus the spec or issue ID
   - **How to try it:** steps
   - **Tests:** what ran, and what was not tested
   - **Screenshots:** when the interface changed
6. Push the branch and open the pull request on GitHub, for example with `gh pr create`. If the repository, network, or sign-in is missing, say exactly what is needed.
7. Unless the current version was already reviewed, have it reviewed with the `review-change` skill by an agent or session that did not write it. Fix confirmed problems and push again.
8. If you work for the maintainer and the merge conditions in `AGENTS.md` are met, merge it, delete the branch, and update local `main`. Otherwise leave it open and say what is missing.
9. Report the link and the result.
