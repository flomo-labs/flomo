## Product name: Flomo (never "UpNext")

The product is **Flomo** (ADR-002 explains the rename, repo `flomo-labs/flomo`). Never assume "UpNext" is correct because a file uses it. All new code, UI text, docs, tests, commits and PR text say only "Flomo".

- Migration is gradual: when editing a file that still has `UpNext`/`upnext`/`UPNEXT`, rename every occurrence in that file in the same PR. No bulk-rename PRs.
- Keep "Up Next"/"UpNext" only for the competitor Up Next TV (upnexttv.app), brand-conflict discussion, historical text (timeline, accepted ADRs, at most add "(hoje Flomo)") and git history.
- If a rename touches anything outside the repo (env var, Vercel/Supabase project, OAuth redirect), list what must be updated in the PR.
- Find leftovers: `git grep -n -i "upnext" -- . ":!pnpm-lock.yaml"`.

## Business rules

Read `docs/regras-de-negocio.md` before implementing or changing a rule. Record new or changed rules there in the same PR, after the evaluation described at the top of that file. The repo is public, so no strategy, protection values or personal data.

## Layers, imports and SQL

ADR-001 defines the layers and `eslint.config.mjs` enforces them. `src/domain/` is pure TypeScript (denylist: no `next`, `react`, `drizzle-orm`, `@supabase/*`, nor `infra/`, `app/`, `components/`, `lib/`) and reaches the database and external services only through ports implemented in `src/infra/`. `src/contracts/` is an allowlist and must run on Node, browser and React Native, so it only imports `zod`, other `contracts/` files and relative paths. `src/infra/` may import `domain/`. `src/app/` may import `domain/`, `infra/` and `contracts/`.

To add a dependency to `contracts/`, first confirm it runs on all three platforms. If it does, add a lookahead `(?!package-name(/|$))` to the `regex` of the `contracts/` block in `eslint.config.mjs`, justify it in the PR and confirm the rule still blocks other packages (a temporary file in `src/contracts/` importing another package must fail `pnpm lint`). If it does not run on all three, it does not belong there. Never use `eslint-disable` or move code elsewhere to dodge the rule.

Queries go through Drizzle (`sql` template or query builder), and ESLint blocks `sql.raw`, `.unsafe()` and hand-built `execute()` outside `src/infra/db/schema/` and tests. Never silence it with `eslint-disable`. For dynamic table or column names use `sql.identifier`.

## UI

Before coding a new or changed screen, check which elements (list, card, standard button, dialog, block) already exist elsewhere or will appear in more than one screen. Those become components and single-use stays in the screen, with no speculative abstractions. Example: the Seguintes list is one component used on Home and `/seguintes`. Reuse shadcn in `src/components/ui/` first, then project components in `src/components/`, and create a new one only if none fits. One component per file, grouped by domain (e.g. `catalog/`). The PR says in one line what was componentized or reused and what was left out.

`docs/design-system.md` is the reference for tokens, components and patterns, so read it before changing UI. A PR that adds or changes a token (`globals.css`), a shared component or variant, or a visual pattern updates that file in the same PR. The owner's specific UI adjustments are part of the standard, so never overwrite them when standardizing.

## Git and PRs

- Never push to `main`. Everything goes through a PR with green CI, short-lived, cut from `main` as `feat/`, `fix/`, `chore/` or `docs/` plus a short description, and aimed straight at `main` (the `develop` branch still exists but is unused). A feature that is not ready stays in a draft PR or ships off by default behind a flag.
- Epics (#655): a group of related stories that should reach `main` together is an issue labeled `epic`, with each story as a native GitHub sub-issue. The owner creates the branch `epic/short-desc` from `main`. Each story branches from it and its PR targets it (merge commit, green CI). Keep the epic branch updated with `git merge origin/main`, never rebase or force-push. When the epic is done, one PR `epic/short-desc` to `main` ships it and lists the stories. An agent creates an epic branch or issue only when asked. Vercel makes previews only for `preview/*` branches (`docs/deploy.md`), so test an epic locally.
- Commits are Conventional Commits in Portuguese (`feat:`, `fix:`, `chore:`, `docs:`, `ci:`, `test:`, optional scope), one purpose each and no "wip" or duplicate commits, because they land on `main`.
- Merge with "Create a merge commit", never squash or rebase. Update a branch with `git merge origin/main`. Rebase only a never-pushed local branch and never force-push a shared branch.
- Small focused PRs using `.github/pull_request_template.md`. Run `git fetch origin` before starting and check whether `main` changed.
- Personal config (model, permissions, git identity) goes in `.claude/settings.local.json` and `CLAUDE.local.md`, which are unversioned. Changes to `.claude/`, `eslint.config.mjs`, `AGENTS.md` and `CLAUDE.md` affect every contributor and agent, so they get their own PR.

### Migrations

- Schema change: `pnpm db:generate`, review the SQL, then `pnpm db:migrate`. Never edit an applied migration.
- Merging to `main` applies the migration to production (workflow **Migrations (produção)**). So before merging, apply it on `flomo-dev` (manual `pnpm db:migrate`) and run `pnpm test:integration`.
- A migration PR is separate from the code that uses it and must be compatible with the code in production: add before remove or rename, and `drop`/`rename` only once no code uses the column.
- Grants on new tables (#98): Supabase does not grant privileges on new `public` tables, the app runs as `authenticated`, and the CI stub grants by default, so CI would not catch a missing grant. In the same migration that creates the table, add by hand after `pnpm db:generate` a `grant ... on table public.x to authenticated` with only the commands the RLS policies and code use. Catalog tables also get a grant and policy for `flomo_app`. Never grant to `anon` (visitors read through `app.*` functions) and `service_role` is not used. Tables reached only by `security definer` functions use `revoke all on table public.x from authenticated, anon`. Same for new sequences and functions. `src/infra/db/migrations-grants.test.ts` fails if a migration after 0036 creates a table with neither a grant nor a revoke.
- One migration in progress at a time (#936). Before running `pnpm db:generate`, run `git fetch origin`, merge the updated `main` and confirm no open PR contains a migration (`gh api repos/flomo-labs/flomo/pulls/N/files` or the PR list). Apply on `flomo-dev` only after that, and never apply a number that may still change. A story that depends on another migration waits for its merge. The coordinator lists the open PRs with a migration in every repo-thread briefing.
- If a collision happens anyway, whoever comes later does `git merge origin/main`, deletes their migration (`.sql`, snapshot, journal entry) and reruns `pnpm db:generate`. With more than one person, warn the others before touching `drizzle/`.
- `scripts/ci/migrations-sequencia.mjs` (in `scripts/check.sh` and CI) fails on a duplicate number, a gap, a journal entry out of order or out of sync with the `.sql` files, and a snapshot whose `prevId` does not chain with the previous one. Dates and snapshot chaining are checked only after 0083, because older history had renumberings and is never rewritten.
- `security definer` functions, `flomo_app` grants and RLS changes need a second reviewer when there is more than one person on the project. With a single developer, rely on `security-review`, `code-review` and the migration tests. With more than one person, a reviewer of a migration PR also runs `pnpm db:migrate` and `pnpm test:integration` on their own `flomo-dev`.

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Verification report

Before saying a task is done, run `scripts/check.sh` (same checks as the CI `verify` job) and include its summary (pass/fail per step) in the thread report.
