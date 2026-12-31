# Changelog

All notable changes to Press are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Users can turn on two-step verification with an authenticator app and single-use recovery codes at `/_press/profile`, and login asks for a code after the password. Admins see a reminder until they turn it on, and can require it for every user at `/_press/settings/security`; users must then set it up before using the dashboard. Secrets and recovery codes are stored encrypted or hashed, codes are protected from replay, and all new pages and messages are available in English, Indonesian, or Simplified Chinese.
- Roles and permissions are enforced on the server for every dashboard action. Four built-in roles (`admin`, `designer`, `editor`, `author`) exist from installation, and admins can create, edit, and delete custom roles with granular permissions. Role changes take effect on the next request without signing in again. The new `/_press/roles` page manages roles, `/_press/users` can assign any role, and navigation hides actions the current role cannot use, in English, Indonesian, or Simplified Chinese. Built-in roles and the last active admin are protected.
- Press now protects the dashboard and APIs with server-side sessions, CSRF checks, and login rate limiting (5 failures per 15 minutes). New pages at `/_press/setup`, `/_press/login`, `/_press/reset-password`, `/_press/invite`, and `/_press/users` let admins create the first account, sign in and out, recover passwords by email, and invite, disable, or delete users in English, Indonesian, or Simplified Chinese.
- On first startup before any admin account exists, Press generates a one-time hashed setup code and prints it to the server terminal.
- Admins can configure the site mail server at `/_press/settings/email`, send a test email, and see the latest delivery status and error code in English, Indonesian, or Simplified Chinese. Mail passwords are encrypted at rest and never returned by the API or written to logs.
- Design tokens, Inter, and interface text in English, Indonesian, and Simplified Chinese are in place for the dashboard.
- Shared buttons, fields, menus, dialogs, and tabs can be used with a keyboard. The UI package also has controls for the three languages and for light or dark mode.
- The dashboard shell at `/_press` shows navigation, language, and appearance controls. The public page still loads without React.
- Press can run more than one site process when `PRESS_WEB_PROCESSES` is set. A site or background process that stops is started again. Stopping Press runs shutdown hooks and returns unfinished jobs to the queue.
- One command starts Press: it locks the data folder, applies migrations, and runs the site and the background worker as separate processes. A health check reports when the site can read the database.
- Background jobs are stored in the site database with the change that queued them, and are retried when they fail. Outbox events are delivered to a handler and are not delivered again once they succeed.
- Press stores its data in SQLite by default, or in PostgreSQL 15 or newer when `PRESS_DATABASE_URL` is set. Tables, queries, transactions, and migrations work the same on both.
- Automatic checks run on every pull request and on `main`: formatting and linting, type checks, import boundaries, migrations, translations, tests on SQLite and PostgreSQL, the production build, end-to-end and accessibility tests, secret scanning, a known-vulnerability audit, and licence checks. Static checks and tests also run locally with `bun run check` and `bun run test`.
- Project rules for people and AI coding tools, with settings for Claude Code, OpenCode, and Codex.
- MIT license in English, with an Indonesian translation.
- README that explains what Press is and its current stage.
- Prototype in `prototype/` showing that an Astro page, SQLite and image resizing run from one program file within a 512 MB server.
