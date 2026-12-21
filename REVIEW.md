# Guia de revisão automática

Este arquivo orienta o agente que revisa cada PR. Ele lê o diff, as regras de `AGENTS.md` e este guia. A revisão é consultiva e roda uma vez por PR.

## O que verificar

- Bugs de lógica, condições de borda, tratamento de erro e regressões visíveis para o usuário. Um erro aqui chega à produção sem ninguém perceber.
- Migrations, RLS, grants e funções `security definer`. Uma tabela nova sem grant só falha em produção, porque o CI usa um stub que concede tudo.
- Autenticação, autorização e privacidade. Conferir se um usuário lê ou altera dados de outro, se algo vaza em log ou resposta e se o cadastro revela que um e-mail tem conta.
- Regras de `AGENTS.md`: camadas e imports (`domain/`, `contracts/`, `infra/`), SQL sempre pelo Drizzle, nome "Flomo" (nunca "UpNext"), regras de negócio registradas em `docs/regras-de-negocio.md` e reaproveitamento de componentes.
- Texto de interface em português, sem ponto e vírgula e sem "@usuário" (usar nome de usuário, username ou handle).

## O que ignorar

- Estilo e formatação que o lint, o Prettier ou o typecheck já cobrem.
- Problemas que já existiam antes do PR e que o diff não tocou.
- Preferências pessoais de nomes ou estrutura sem impacto no comportamento.
- Arquivos gerados, como `pnpm-lock.yaml` e snapshots do `drizzle/meta`.

## Como responder

- Escrever em português, de forma curta e impessoal.
- No máximo 5 observações menores (nits) por revisão. Bugs reais não entram nessa conta e vêm primeiro.
- Cada observação diz o arquivo, o problema, o motivo e uma correção sugerida.
- Se nada relevante for encontrado, dizer isso em uma linha. Não inventar problemas.
- Não repetir o que o CI já reporta.
