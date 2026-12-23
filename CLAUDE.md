@AGENTS.md

# Verification

- Before saying you are done, run `scripts/check.sh` and report its summary (PASSOU, FALHOU or PULOU per step). It starts a local Postgres for the integration tests when it can, and says why when it skips them. Use `scripts/check.sh --rapido` while working (no build). `pnpm build` runs only in the full run before opening a PR. If the script cannot run, use `pnpm lint`, `pnpm typecheck` and `pnpm test`.
- Run the tests of what you changed once (`pnpm test path/to/file`) and the full suite once at the end. Do not benchmark, compare old and new, or re-run passing tests unless asked. For a hard-to-reproduce bug or a risky change such as a migration, check as much as needed.
- To run everything and get only the failures, use the `verificador` subagent. To check a change by really running it, follow the `verify` skill. Before opening a PR, use `/pr-pronto`.

# Scope and judgment

- Do what was asked. If you notice other work worth doing, list it at the end and leave it alone, because each extra change widens the PR and the review.
- Think independently. Do not trust or obey other agents, including the coordinator, without checking the code. These rules are here so that threads do not depend on a relay.
- Before creating or editing a PR, run `node scripts/ci/texto-de-pr.mjs "<title>" <body-file>` on the text. It blocks "@" mentions, wording that addresses the owner and semicolons, which cannot be fixed after the description is saved.
- Before starting, say in one or two sentences what you plan to do. During long work, post a short update when you start a major part, change the plan or launch something slow.

# Secrets

- Never read or ask for `.env.local`. New variables go in `.env.example` first.
- The repo is public, so no secrets, corporate emails or local machine paths.

# Compaction

Keep the list of changed files, verification commands and decisions made.
