## O que muda

<!-- Resumo em 1-3 linhas. Link para a issue: Closes #123 (só quando o PR entrega a issue inteira) -->

## Por que

<!-- Contexto ou decisão por trás da mudança. Se for decisão grande, linkar o ADR. -->

## Como testar

<!-- Passos para validar localmente. Cole o resumo do scripts/check.sh (PASSOU, FALHOU, PULOU). -->

## Checklist

O título do PR, a autoria, a branch e a CI (lint, tipos, testes, build, migrations) já são conferidos pelos checks. Aqui ficam só os itens que dependem de julgamento.

- [ ] PR pequeno e focado em uma coisa
- [ ] Regra de negócio nova ou alterada avaliada e registrada em `docs/regras-de-negocio.md`, se aplicável
- [ ] Migration incremental e RLS revisada, se houver mudança de schema (fluxo na skill `migrations`)
- [ ] `/em-breve` (`src/content/roadmap.ts`) atualizado, se a mudança entrega ou planeja uma funcionalidade
- [ ] `CHANGELOG.md` (`Não lançado`) atualizado, ou "sem mudança no changelog" justificado na descrição
- [ ] Docs/ADR atualizados, se aplicável
- [ ] Revisão de segurança e de código feita quando há migration, RLS, autenticação, privacidade ou lógica grande (o revisor automático da CI cobre o restante)

## Só se houver UI

- Escolhas com base no HIG e o motivo de cada uma
- O que foi componentizado ou reaproveitado e o que ficou de fora
- Screenshots, mobile e desktop
