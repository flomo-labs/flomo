@AGENTS.md

# Verification

- Before saying you are done, run `scripts/check.sh` and report its summary (see AGENTS.md). Integration tests only run with `DATABASE_URL_TEST` set, so say when they were skipped. If the script cannot run, use `pnpm lint`, `pnpm typecheck` and `pnpm test`. `pnpm build` only before opening a PR.
- While iterating, run only the affected test: `pnpm test path/to/file`.
- To run everything and get only the failures, use the `verificador` subagent. Before opening a PR, use `/pr-pronto`.

# Secrets

- Never read or ask for `.env.local`. New variables go in `.env.example` first.
- The repo is public, so no secrets, corporate emails or local machine paths.

# Compaction

Keep the list of changed files, verification commands and decisions made.
