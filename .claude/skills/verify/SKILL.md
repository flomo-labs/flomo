---
name: verify
description: Como conferir uma mudança de verdade neste repo, a partir de um clone limpo e sem tela. Use antes de dizer que uma tarefa terminou.
---

Funciona em sessão na nuvem (Ubuntu, sem tela, só dados de teste). Os comandos assumem um clone limpo.

1. Instalar: `corepack enable && pnpm install --frozen-lockfile`.
2. Conferir tudo: `scripts/check.sh` (use `--rapido` durante o trabalho para pular o build). O script sobe sozinho um Postgres local descartável (`flomo_ci`, com `scripts/ci/supabase-stub.sql` e as migrations) quando `DATABASE_URL_TEST` não está definida. Se o resumo disser PULOU na integração, diga por quê no relato.
3. Teste do que mudou, uma vez: `pnpm test caminho/do/arquivo`. Para banco, RLS ou grants: `pnpm test:integration caminho/do/arquivo`.
4. Tente algo que deveria falhar na parte que mudou, como uma entrada inválida ou um usuário sem permissão, e mostre a saída. Teste que só cobre o caminho feliz não prova a mudança.
5. Mudança de tela: `pnpm build` precisa passar. O E2E (`pnpm test:e2e`) pede Docker e Supabase local e só roda na CI, então diga que a conferência visual fica para o preview ou para quem revisa.
6. Relate o resumo do `scripts/check.sh` (PASSOU, FALHOU, PULOU por etapa) com a saída do passo 4.

Se algo for lento ou instável, diga em vez de repetir a execução.
