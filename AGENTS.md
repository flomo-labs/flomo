## Product name

O produto é **Flomo** (repo `flomo-labs/flomo`). O nome antigo só aparece no ADR-002 (renomeação), em texto histórico e no concorrente Up Next TV (upnexttv.app). Todo texto novo diz só "Flomo".

## Business rules

Read `docs/regras-de-negocio.md` before implementing or changing a rule. Record new or changed rules there in the same PR, after the evaluation described at the top of that file. The repo is public, so no strategy, protection values or personal data.

## Layers, imports and SQL

ADR-001 defines the layers and `eslint.config.mjs` enforces them, so `pnpm lint` shows any violation. The reasons to keep in mind: `src/domain/` is pure TypeScript and reaches the database and external services only through ports implemented in `src/infra/`. `src/contracts/` has to run on Node, browser and React Native, so it only imports `zod` and its own files. To add a dependency there, use the `contracts-dependencia` skill.

Queries go through Drizzle (`sql` template or query builder), because `sql.raw`, `.unsafe()` and hand-built `execute()` open the door to SQL injection. For dynamic table or column names use `sql.identifier`. Never use `eslint-disable` or move code elsewhere to dodge these rules.

## UI

Before coding a new or changed screen, check which elements (list, card, standard button, dialog, block) already exist elsewhere or will appear in more than one screen. Those become components and single-use stays in the screen, with no speculative abstractions. Example: the Seguintes list is one component used on Home and `/seguintes`. Reuse shadcn in `src/components/ui/` first, then project components in `src/components/`, and create a new one only if none fits. One component per file, grouped by domain (e.g. `catalog/`). The PR says in one line what was componentized or reused and what was left out.

`docs/design-system.md` is the reference for tokens, components and patterns, so read it before changing UI. A PR that adds or changes a token (`globals.css`), a shared component or variant, or a visual pattern updates that file in the same PR. The owner's specific UI adjustments are part of the standard, so never overwrite them when standardizing.

## Git and PRs

The job `Regras de PR` in CI checks branch name, Conventional Commits, author and trailers, because cloud sessions do not load this repo's deny rules or hooks. The PR text is different: a mention with "@" notifies a real person as soon as the description is saved, so check it before creating or editing the PR with `node scripts/ci/texto-de-pr.mjs "<title>" <body-file>` (no "@" mentions, impersonal wording that never addresses the owner, no semicolons).

- Never push to `main`. Everything goes through a PR with green CI, short-lived, cut from `main` as `feat/`, `fix/`, `chore/` or `docs/` plus a short description, and aimed straight at `main`. A feature that is not ready stays in a draft PR or ships off by default behind a flag.
- Epics (#655): a group of related stories that should reach `main` together is an issue labeled `epic`, with each story as a native GitHub sub-issue. The owner creates the branch `epic/short-desc` from `main`. Each story branches from it and its PR targets it (merge commit, green CI). Keep the epic branch updated with `git merge origin/main`, never rebase or force-push. When the epic is done, one PR `epic/short-desc` to `main` ships it and lists the stories. An agent creates an epic branch or issue only when asked. Vercel makes previews only for `preview/*` branches (`docs/deploy.md`), so test an epic locally.
- Commits are Conventional Commits in Portuguese (`feat:`, `fix:`, `chore:`, `docs:`, `ci:`, `test:`, optional scope), one purpose each and no "wip" or duplicate commits, because they land on `main`.
- Merge with "Create a merge commit", never squash or rebase. Update a branch with `git merge origin/main`. Never rebase (`.claude/settings.json` blocks it) and never force-push.
- Small focused PRs using `.github/pull_request_template.md`. Run `git fetch origin` before starting and check whether `main` changed.
- Personal config (model, permissions, git identity) goes in `.claude/settings.local.json` and `CLAUDE.local.md`, which are unversioned. Changes to `.claude/`, `eslint.config.mjs`, `AGENTS.md` and `CLAUDE.md` affect every contributor and agent, so they get their own PR.

### Migrations

A merge to `main` applies the migration to production, so the flow is strict. Use the `migrations` skill before touching `drizzle/` or the schema. The rules that never bend:

- A migration PR is separate from the code that uses it and works with the code in production: add before remove or rename. Never edit an applied migration.
- Apply it on `flomo-dev` (`pnpm db:migrate`) and run `pnpm test:integration` before the merge.
- One migration in progress at a time (#936): merge the updated `main` and confirm no open PR has a migration before `pnpm db:generate`.
- Every new table gets its grants in the same migration (#98), because the CI stub grants everything and would not catch a missing one.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
