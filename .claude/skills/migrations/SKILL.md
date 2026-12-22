---
name: migrations
description: Passo a passo para criar, revisar e aplicar migrations do banco (Drizzle, grants, RLS, flomo-dev). Use ao mudar o schema ou qualquer arquivo em drizzle/.
---

Contexto: o merge na `main` aplica a migration na produção (workflow **Migrations (produção)**), e não há como desfazer. Por isso o fluxo abaixo existe.

## Antes de gerar

1. Rode `git fetch origin`, faça `git merge origin/main` e confira que nenhum PR aberto contém migration (`gh api repos/flomo-labs/flomo/pulls/N/files` ou a lista de PRs). Só uma migration fica em andamento por vez (#936), porque dois números iguais quebram a sequência. O coordenador lista os PRs abertos com migration no briefing da thread.
2. Uma história que depende de outra migration espera o merge dela.

## Gerar e aplicar

1. Mude o schema e rode `pnpm db:generate`. Revise o SQL gerado.
2. Compatibilidade: a PR da migration é separada do código que a usa e precisa funcionar com o código que está em produção. Primeiro adicione, depois remova ou renomeie. `drop` e `rename` só quando nenhum código usa a coluna.
3. Nunca edite uma migration já aplicada.
4. Grants em tabela nova (#98): o Supabase não concede privilégios em tabelas novas de `public`, o app roda como `authenticated` e o stub da CI concede tudo, então a CI não pega grant faltando. Na mesma migration que cria a tabela, acrescente à mão, depois do `pnpm db:generate`, `grant ... on table public.x to authenticated` só com os comandos que as políticas de RLS e o código usam. Tabelas de catálogo também recebem grant e política para `flomo_app`. Nunca conceda a `anon` (visitantes leem por funções `app.*`) e `service_role` não é usado. Tabelas alcançadas só por funções `security definer` usam `revoke all on table public.x from authenticated, anon`. Vale o mesmo para sequências e funções novas. `src/infra/db/migrations-grants.test.ts` falha se uma migration depois da 0036 cria tabela sem grant nem revoke.
5. Aplique no `flomo-dev` (`pnpm db:migrate`, manual) e rode `pnpm test:integration` **antes** do merge. Só aplique depois do passo de sequência acima e nunca aplique um número que ainda pode mudar.
6. Em mudança de `security definer`, grants de `flomo_app` ou RLS, rode `security-review` e `code-review`, além dos testes de migration.

## Se houver colisão

Quem veio depois faz `git merge origin/main`, apaga a própria migration (`.sql`, snapshot e entrada do journal) e roda `pnpm db:generate` de novo.

## O que a CI confere

`scripts/ci/migrations-sequencia.mjs` (também no `scripts/check.sh`) falha em número duplicado, buraco, entrada do journal fora de ordem ou fora de sincronia com os `.sql` e snapshot cujo `prevId` não encadeia com o anterior. Datas e encadeamento só valem depois da 0083, porque o histórico antigo teve renumerações e nunca é reescrito.
