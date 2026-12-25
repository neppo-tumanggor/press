@AGENTS.md

# Claude Code

Project rules live in `AGENTS.md` and procedures in `.agents/skills/`. Change them there, not here.

- `/write-spec`, `/implement-task`, `/check`, `/prepare-pr`, and `/prepare-release` run the procedures.
- Use the `test-writer` agent when a change lacks tests, and the `code-reviewer` agent before opening a pull request.
- Sonnet implements and Opus reviews. The agents and `/implement-task` already set this.
