# Press

Instructions for AI coding agents working in this repository. People are welcome to read them too.

Press is an open source, self-hosted CMS (MIT). People design pages in a visual editor, publish content, and extend the site with plugins and themes. It must run on one small server: 1 vCPU and 512 MB of RAM.

**Status:** setting up the foundation. `packages/core` has its database layer (`db`), accounts/login/invitations, roles/permissions, and two-step verification (`identity`), background jobs, and email sending (`operations`), `packages/cli` starts and restarts the site processes and prints the initial setup code, `packages/ui` has design tokens, shared components, and translations, `packages/admin` has the dashboard shell, auth/setup/reset/invite pages, users page, roles page, profile page, security settings page, and email settings page, `packages/web` serves the placeholder page and protected `/_press` routes, and the other packages are still empty; `prototype/` holds throwaway code with its own README and is not a workspace. The layout and scripts below are the agreed design. Check that a package or script exists before relying on it, and update this file when reality differs.

## Priorities
When goals conflict, prefer them in this order: easy to use, resilient, fast on a small server, secure. Never trade away security silently. Raise the conflict instead.

## Stack
- Bun workspaces, TypeScript (strict), Astro (full stack, no separate backend), React only for the dashboard and editor
- SQLite by default, PostgreSQL optional, both through Drizzle
- Effect for errors and background work, Zod at system boundaries, Better Auth
- Base UI, CSS Modules with CSS variables, Lucide icons, Paraglide for translations. No Tailwind.
- Biome, Vitest, Playwright, Storybook

Do not add a library without a reason stated in the pull request. New releases wait 7 days, except security fixes. Licences must be compatible with MIT.

## Layout
```
packages/core/           rules and data, no React or Astro
packages/renderer/       design JSON to page, shared by the editor and the public site
packages/ui/             components and design tokens
packages/admin/          dashboard
packages/editor/         visual editor
packages/plugin-sdk/     types and tools for plugins and themes
packages/plugin-host/    runs plugins
packages/theme-default/  default theme and site templates
packages/web/            Astro app
packages/cli/            installer and process manager
tests/e2e/               Playwright tests
docs/                    public documentation
```

Allowed imports between packages:
```
web           -> core, renderer, ui, admin, editor, theme-default, plugin-host
admin         -> ui, public types of core
editor        -> ui, renderer, public types of core
plugin-host   -> core, plugin-sdk
theme-default -> plugin-sdk
renderer      -> public types of core
cli           -> core, web (packaging only)
core, ui, plugin-sdk -> no other Press package
```

## Commands
Use Bun 1.5.0 or newer. The first `test:e2e` needs a browser: `bunx playwright install chromium`. `test` also runs against PostgreSQL when `PRESS_TEST_POSTGRES_URL` points to an empty server that may create databases; CI requires it.

| Command | Purpose |
|---------|---------|
| `bun install --frozen-lockfile` | Install exact versions |
| `bun run dev` | Start Press locally |
| `bun run check` | Format, lint, types, and import boundaries |
| `bun run test` | Unit and integration tests |
| `bun run test:e2e` | Playwright tests |
| `bun run build` | Production build |
| `bun run licenses` | Licences of the installed packages |
| `bun run db:generate` | Write migrations after a table changed |
| `bun run db:migrate` | Apply migrations to the configured database |

## Rules that always apply
- Check permissions on the server, in the `app` layer, for every action.
- Validate all input with Zod. Sanitise user HTML with the one shared sanitiser.
- Never put secrets or personal data in code, logs, or test fixtures.
- Every schema change ships with migrations for both SQLite and PostgreSQL.
- Every interface text exists in English, Indonesian, and Simplified Chinese.
- Everything works with a keyboard.
- Code, comments, commits, and public docs are in English.

## Documents
| Where | What | In Git |
|-------|------|--------|
| `AGENTS.md` | Rules for every AI tool and contributor | Yes |
| `CHANGELOG.md` | What changed in each version | Yes |
| `docs/` | Public documentation, in English | Yes |
| `.docs/` | Planning documents, in Indonesian, kept in a separate private repository. Start with `.docs/README.md` and `.docs/catatan-kerja.md` | No |
| `.docs/docs-dev/specs/` | Specs. `specification-index.md` lists each one and its status | No |

Which planning document to read:

| Question | Document in `.docs/` |
|----------|----------------------|
| Why does this exist, and for whom? | `01-visi-bisnis.md`, `docs-dev/prd.md` |
| What must it do? | `02-srs.md` |
| How good must it be? | `03-target-kualitas.md` |
| How is it built, and why? | `04-arsitektur.md`, `docs-dev/sad.md` |
| Which module owns this? | `docs-dev/module-map.md`, `docs-dev/context-map.md` |
| How should it look? | `docs-dev/ui-ux-design.md` |
| How is it tested and secured? | `05-rencana-uji.md`, `06-risiko-keamanan.md` |
| What comes next? | `07-rencana-proyek-rilis.md`, `docs-dev/specs/specification-index.md` |

Never commit `.docs/`, `.docs-master/`, or `CLAUDE.local.md`. If you work for the maintainer and `.docs/` is missing, clone the private documents repository into `.docs/`, or ask for access. Pull it before you start, and push document changes there when you finish. Outside contributors work from an accepted issue instead of a spec.

## Workflow: spec first, then a branch, then a pull request
Every change follows these steps, on a local computer and in the cloud alike.

1. **Spec.** Product code starts from a spec with status `Disetujui` (approved) or `Dikerjakan` (in progress). A spec has `requirements.md`, `design.md`, and `tasks.md`. If there is none, write it and wait. Only the maintainer approves specs.
2. **Branch.** Update `main`, then create a branch for one task or a small group of related tasks: `feat/spec-001-<slug>`, `fix/<slug>`, `docs/<slug>`, or `chore/<slug>`. Never commit to `main`.
3. **Tests and code.** Stay inside the task. If the design turns out to be wrong, change the spec and get it approved before changing the code.
4. **Changelog.** Add an entry in the same branch. See "Changelog and versions".
5. **Check and review.** See "Before you finish".
6. **Pull request.** Push the branch and open a pull request on GitHub. Work is not finished while it exists only on one computer. If you cannot reach GitHub, say so instead of stopping silently.
7. **Merge.** An agent working for the maintainer merges its own pull request once all checks pass, a separate reviewer has no open problems, and the work matches an approved spec or a direct request from the maintainer. A check that does not exist yet is reported as not run and does not block. Do not ask the maintainer to merge; a permission prompt from your tool may still appear. Everyone else leaves merging to the maintainer. Pull requests from outside contributors also need the maintainer's approval.
8. **Close.** Tick finished tasks in `tasks.md` and update the status in `specification-index.md`.

Bugs follow "Fixing bugs" below. Documentation and tool settings do not need a spec, but still need a branch, and end in a pull request.

- Use Conventional Commits, for example `feat(editor): add stack layout`.
- Keep pull requests under about 400 changed lines, excluding generated files.
- Pull requests must make sense without `.docs/`, because most readers cannot see it. Name the spec and explain the reason in the description.
- Never disable a lint rule, test, or CI check to make it pass.
- Do not release, publish, buy anything, or delete data without the maintainer's approval.
- Do not read `.env` files, force-push, or rewrite shared Git history.

Step-by-step procedures are in `.agents/skills/`: `write-spec`, `implement-task`, `fix-bug`, `write-tests`, `check`, `review-change`, `prepare-pr`, and `prepare-release`. If your tool does not load skills, read the `SKILL.md` file directly.

## Fixing bugs
Choose the path before changing code. This follows [Kiro bugfix specs](https://kiro.dev/docs/specs/bugfix-specs/).

| Path | Use it when |
|------|-------------|
| **Short** | The cause is already clear, the fix is small and local, and nothing in the next row applies |
| **Bugfix spec** | Any of these is true: the cause is not clear; it touches login, permissions, stored data, publishing, updates, or a plugin taking the site down; an earlier fix broke something else; or the fix needs a written record |

- **Short path:** branch, a test that fails because of the bug, the fix, all tests passing, a changelog entry under Fixed, then a pull request. If it turns out to be harder than expected, stop and switch to a bugfix spec.
- **Bugfix spec:** `.docs/docs-dev/specs/BUG-<number>-<slug>/` holds `bugfix.md` (what is wrong, what is right, what must not change), `design.md` (proven root cause and the fix), and `tasks.md`. Wait for the maintainer's approval before changing code. Without `.docs/`, write the same three sections of `bugfix.md` in the issue and wait for approval there.
- On both paths, the test that shows the bug must fail on the old code first. If it passes, the cause is still wrong, so go back to the analysis.
- For a bugfix spec, also write tests for the behaviour that must not change, and see them pass on the old code before fixing.
- Fix only the bug. Large new functionality gets its own feature spec.
- Do not describe an unfixed security problem in a public issue, branch name, or pull request. Tell the maintainer privately.

## Changelog and versions
`CHANGELOG.md` is the record behind every version number. Keep it current in every pull request.

- Add one short entry under `[Unreleased]` for anything a user, site owner, or plugin developer would notice. Use the headings Added, Changed, Deprecated, Removed, Fixed, and Security.
- Describe the effect in plain English, not the code. Mark breaking changes with **Breaking:** and say what to do.
- If nothing is noticeable, such as a refactor or a test, add no entry and write "No changelog entry" with the reason in the pull request.
- Never edit entries of a released version, except to correct a mistake.
- Versions follow Semantic Versioning: a breaking change raises major, a feature raises minor, a fix raises patch. Before 1.0.0, a breaking change raises minor.
- Milestones: 0.1.0 is the complete site, 0.2.0 adds plugins and themes, and 1.0.0 adds domains and updates.
- At release, `[Unreleased]` becomes `[x.y.z] - YYYY-MM-DD`, and the Git tag is `vx.y.z`. The version in `package.json`, the changelog, and the tag must match. Only the maintainer approves a release.

## Core code
Applies to `packages/core`, `packages/cli`, and `packages/plugin-host`.

- Each module in `packages/core/src/<module>/` has `domain/` (pure rules), `app/` (commands and queries, checks permissions), `data/` (Drizzle tables and queries), `events.ts`, and `index.ts`.
- `domain` does not import `app` or `data`. Other modules import only `index.ts`.
- A module never reads another module's tables.
- Expected failures are typed Effect errors, not `throw`. No empty `catch`.
- One command is one transaction. Do not call external services inside a transaction; queue a job instead.
- Calls to external services have a timeout and a retry limit.
- Never join user input into SQL text. Every list query has a limit.
- IDs are UUIDv7. Times are stored in UTC.
- Only `core/delivery` clears the page cache.
- Refuse user-supplied URLs that resolve to an internal network.
- Files are `kebab-case.ts`; tables and columns are `snake_case`.

### Database
Press uses SQLite in `PRESS_DATA_DIR` (default `./data`), or PostgreSQL 15 or newer when `PRESS_DATABASE_URL` is set.

- Read with `db.read`, and change data only inside `db.transaction`. A failed query fails the whole command.
- Write each table twice, in `data/tables.sqlite.ts` and `data/tables.pg.ts`, and pick them with `defineTables`. Then run `bun run db:generate` and commit the result.
- Write each query once, with Drizzle's builder and `await`. Do not use `.all()`, `.get()`, `.run()`, or SQL of one database.
- Types per column: SQLite `integer` with mode `timestamp_ms` or `boolean`, and `text` with mode `json`; PostgreSQL `timestamp` with time zone and precision 3, `boolean`, and `jsonb`. `integer` holds 32 bits on PostgreSQL. Text may not contain the NUL character, and dates before the year 100 are not supported.
- The databases sort and match differently: give NULLs a place of their own when ordering, and do not rely on `like` ignoring or keeping case.
- No foreign keys between the tables of different modules.
- Never edit a migration that was released. Put each trigger of a hand-written migration in a part of its own.
- Record events with `publish` inside the same transaction as the change.

## Interface code
Applies to `packages/ui`, `admin`, `editor`, `renderer`, `web`, and `theme-default`.

- One component per file, with `name.module.css` beside it. Use design tokens for colour, spacing, and type size.
- Server data goes through TanStack Query. Editor state goes through Zustand and Immer.
- Every editor change is a command that can be undone.
- `admin` and `editor` use the API and never touch the database.
- All text goes through Paraglide in `en`, `id`, and `zh-CN`.
- Meet WCAG 2.2 AA: keyboard access, visible focus, labels, and contrast in light and dark mode.
- Public pages ship no React unless a part of the page needs it. The dashboard does not load editor code.
- Below 1024 px the editor offers content editing only, not layout design.
- Each `ui` component has a Storybook story.

## Tests
- Each acceptance criterion has at least one test. Test behaviour, not implementation details.
- Integration tests run on Bun against both SQLite and PostgreSQL.
- Every server action is tested for every role, including requests that must be refused.
- Use property-based tests for design tree changes, for example undo then redo gives the same state.
- Tests do not depend on real time, order, or the internet.
- `packages/core` keeps at least 80% line coverage.

## Before you finish
1. Run `bun run check`, `bun run test`, and `bun run build`. Run `bun run test:e2e` when interface or routing code changed.
2. Read your own diff. Look for missing permission checks, unhandled failures, untranslated text, secrets, a missing changelog entry, and unrelated changes.
3. Have the final version reviewed in a separate session, by a person or another agent that did not write it. Review again only if it changed afterwards.
4. In the pull request, explain what changes, why, how to try it, and what was not tested. Add screenshots when the interface changed.
