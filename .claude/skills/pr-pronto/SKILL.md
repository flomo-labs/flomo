---
name: pr-pronto
description: Confere a branch atual antes de abrir PR (verificação, dados sensíveis, nome do produto) e sugere commits e texto do PR.
disable-model-invocation: true
---

Prepare the current branch for a PR; do not push or open it.

1. Run `scripts/check.sh` (full, with build) or the `verificador` subagent. On failure, stop and show the failures. Say which steps were skipped.
2. Review `git --no-pager diff origin/main...HEAD`. The repo is public: look for secrets, keys, personal/corporate emails, absolute machine paths (e.g. `C:\Users`), private links, text copied from "UpNext" files. List findings.
3. Check commits follow Conventional Commits in Portuguese, one purpose each, with the owner as author and no `Co-Authored-By` or `Claude-Session` trailers. CI (`Regras de PR`) repeats this check.
4. Write the PR text following `.github/pull_request_template.md`: impersonal, no semicolons, no "@" mentions, title ending with the issue number, and the HIG choices, what was componentized or reused, and whether `security-review` and `code-review` ran (or why not).
5. End with what is still missing.
