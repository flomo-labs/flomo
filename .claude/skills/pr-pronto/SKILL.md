---
name: pr-pronto
description: Confere a branch atual antes de abrir PR (verificação, dados sensíveis, nome do produto) e sugere commits e texto do PR.
disable-model-invocation: true
---

Prepare the current branch for a PR; do not push or open it.

1. Run `scripts/check.sh` (full, with build) or the `verificador` subagent. On failure, stop and show the failures. Say which steps were skipped.
2. Review `git --no-pager diff origin/main...HEAD`. The repo is public: look for secrets, keys, personal/corporate emails, absolute machine paths (e.g. `C:\Users`), private links, text copied from "UpNext" files. List findings.
3. Check commits follow Conventional Commits in Portuguese, one purpose each, with the owner as author and no `Co-Authored-By` or `Claude-Session` trailers. CI (`Regras de PR`) repeats this check.
4. Write the PR text following `.github/pull_request_template.md`: impersonal, as if the owner wrote and reviewed it, with the HIG choices and what was componentized or reused only when there is UI. Save the body to a file and run `node scripts/ci/texto-de-pr.mjs "<title>" <body-file>` before creating or editing the PR, because a mention with "@" notifies as soon as the description is saved.
5. End with what is still missing.
