---
name: prepare-release
description: Prepare a Press release by turning the unreleased changelog entries into a version. Use only when the maintainer asks for a release.
---

1. Compare the commits since the last tag with `[Unreleased]` in `CHANGELOG.md`. Add missing entries and rewrite unclear ones.
2. Propose the version number using the rules in `AGENTS.md`, with the reason. Wait for the maintainer to approve the release.
3. Create the branch `chore/release-x.y.z`. Rename `[Unreleased]` to `[x.y.z] - YYYY-MM-DD`, add a new empty `[Unreleased]`, update the comparison links at the bottom, and set the same version in `package.json`.
4. Follow the `check` skill, then the `prepare-pr` skill.
5. After the pull request is merged, tag that commit `vx.y.z` and create the GitHub release from the changelog section. Never tag or publish without the approval from step 2.
