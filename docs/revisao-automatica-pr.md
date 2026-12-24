# Revisão automática de PR

Cada PR com código recebe uma revisão consultiva de um agente novo, guiado por [REVIEW.md](../REVIEW.md). O resultado aparece como um comentário no PR e não bloqueia o merge.

## Quando roda

- Ao abrir o PR e ao marcá-lo como pronto para revisão. Não roda a cada push, para evitar rodadas intermináveis de correção.
- Não roda em rascunhos, PRs do Dependabot, PRs de forks e PRs que só alteram documentação (`*.md`, `docs/`), `public/`, `pnpm-lock.yaml` ou `drizzle/meta/`. Exceção: `AGENTS.md`, `CLAUDE.md`, `REVIEW.md`, `docs/regras-de-negocio.md` e `docs/adr/` definem regra ou processo e são revisados.
- Pular PRs só de documentação é uma escolha deliberada para economizar tokens. Mudanças em regras de negócio e em processo são revisadas por quem as aprova.

## Configuração

O workflow [revisao-pr.yml](../.github/workflows/revisao-pr.yml) usa `anthropics/claude-code-action` e o segredo de repositório `CLAUDE_CODE_OAUTH_TOKEN`. Sem o segredo, o job falha sem afetar os demais checks.

1. Gerar o token no terminal, logado na conta Claude: `claude setup-token`.
2. Em Settings, Secrets and variables, Actions do repositório, criar o segredo `CLAUDE_CODE_OAUTH_TOKEN` com o valor gerado.
3. Confirmar que o app Claude Code está instalado no repositório (https://github.com/apps/claude).

## Ajustes

- O que o agente verifica e ignora fica em `REVIEW.md`. Mantê-lo abaixo de 40 linhas e com o motivo de cada regra.
- Alterações em `REVIEW.md` passam pelo dono em `.github/CODEOWNERS`. O workflow já é coberto por `/.github/`.
