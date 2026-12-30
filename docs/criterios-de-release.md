# Critérios de bloqueio da release

Este documento define o que precisa estar verdadeiro antes de cada portão de release. Um item não cumprido **bloqueia** o portão: não se mescla nem se lança até resolver, ou até a pessoa que decide a release registrar a exceção no PR, com o motivo e a issue de acompanhamento.

O Flomo em produção já está aberto ao público. Por isso o beta não é um ambiente à parte: é o **acesso antecipado em produção**, em que algumas pessoas usam funcionalidades novas, com a mesma conta e os mesmos dados de produção, antes das demais (#449, #450). Os testes feitos por quem desenvolve acontecem antes, no ambiente local e na preview do PR, com o `flomo-dev`. Desde 2026-12-05 não há branch intermediária: o PR da funcionalidade vai direto para a `main`. A `develop` continua existindo, mas não é usada enquanto houver uma só pessoa implementando.

Fluxo de uma funcionalidade nova:

1. **Teste em dev** (alguns dias, por quem desenvolve), no ambiente local ou na preview do PR, com o `flomo-dev`. A migration do PR é aplicada no `flomo-dev` antes do merge. Quanto mais arriscada a funcionalidade, mais dias.
2. **Acesso antecipado em produção:** o código vai para a `main` com a funcionalidade desligada por padrão e liberada só para o grupo beta. Duração mínima: **14 dias** sem bug crítico aberto.
3. **Liberação para todos:** a funcionalidade é ligada para todas as pessoas.

Dois portões de release, nesta ordem:

1. **Portão 1: PR único `develop` para `main`** (ponte). Leva à produção o que já existe, sem regressão. Referências: #393, #394. Já cumprido; desde 2026-12-05 a lista abaixo é só histórico.
2. **Portão 2: lançamento 1.0.0.** Marco de produto com os itens legais e de negócio (idade, consentimento, licença, moderação) que precisam estar prontos antes de anúncios, assinaturas e divulgação ampla. Só depois do portão 1, que já foi cumprido.

O número da versão **não** é definido aqui: quem decide a release o escolhe na hora de mesclar (ver [versionamento.md](versionamento.md)). Tags oficiais novas não têm prefixo `v` (por exemplo `1.0.0`); as tags antigas (`v0.12.4`, `v0.13.0-beta.N`) ficam como estão.

Como usar: copie a lista do portão para o corpo do PR e marque cada item com a evidência (link do job, da issue ou do comando). Item que não se aplica leva "N/A" e o motivo. O repositório é público: nenhuma evidência pode conter segredo, dado pessoal nem valor de proteção.

---

## Portão 1: PR único `develop` para `main`

> Histórico: lista do PR ponte, usada enquanto a `develop` era o caminho dos PRs. Desde 2026-12-05 os PRs vão direto para a `main`, então os itens abaixo ficam como referência e só voltam a valer se a `develop` for retomada.

### 1.1 Código e automação (bloqueiam sempre)

- [ ] **CI verde na cabeça do PR:** o job `verify` (lint, typecheck, test, migrations em dia com o schema, testes de integração no Postgres do CI e build) e o job de E2E passam. Evidência: link da execução.
- [ ] **Nenhum teste pulado ou desligado** para fechar o PR: `git diff origin/main...origin/develop` sem novos `skip`, `todo` ou `fixme` em testes que não existiam, sem `eslint-disable` novo em `src/domain/` e `src/contracts/`.
- [ ] **Branch em dia:** `git merge origin/main` na `develop` (sem rebase, sem `--force`) antes de abrir o PR. O histórico não é reescrito.
- [ ] **Merge por "Create a merge commit"**, nunca squash nem rebase.
- [ ] **Nada fora do PR único:** a #378 (postgres 4.x) e a #386 ficam em PR próprio, antes ou depois.

### 1.2 Banco e migrations

Migrations desta entrega: `0026` a `0041` (a pasta `drizzle/` da `develop` é a fonte; conferir se a numeração não mudou).

- [ ] **Banco do zero:** `pnpm db:migrate` seguido de `pnpm test:integration` num banco vazio passam (o CI faz isso; conferir também num `flomo-dev` recriado).
- [ ] **Atualização a partir da `main`:** um banco no estado da `main` (v0.12.4), com dados sintéticos, recebe as migrations `0026` a `0041` sem erro e sem perder dados. O workflow **Atualização das migrations** cobre esse caminho a partir da última versão lançada (#457, `docs/deploy.md`, seção A.4.2). Uma verificação à mão, se preciso, usa um banco de teste descartável, nunca a produção.
- [ ] **Migrations compatíveis com o código da `main`:** nenhum `drop` ou `rename` que o código da `main` ainda use durante a janela entre a migration e o deploy. Revisar cada arquivo de `0026` a `0041`. A única incompatibilidade conhecida é a `0029` (próximo item), aceita como exceção com a mitigação descrita.
- [ ] **Revisão cruzada** de todo `security definer`, de todo `grant` para `flomo_app` e de toda mudança de RLS nessas migrations (regra do `AGENTS.md`).
- [ ] **Grants de banco novo:** as tabelas anteriores à `0035` têm grant explícito (migration `0038`, #427), de modo que um banco criado do zero não dá `permission denied`.
- [ ] **Workflow de produção entendido antes de mesclar:** o merge na `main` dispara "Migrations (produção)" (`drizzle/**`). Confirmar que o segredo e o ambiente `supabase-prod` estão válidos e que quem mescla vai acompanhar a execução até o fim.
- [ ] **Exceção conhecida, migration `0029` e o código antigo:** ela troca o código de erro da recusa por bloqueio (de `42501` para `FL003`). Entre a migration e o deploy novo, o código da `main` trata essa recusa como erro inesperado. A janela dura até o deploy novo entrar; a exceção é aceita porque o efeito se limita a uma mensagem de erro genérica nesse caso. Mescle em horário de pouco uso, acompanhe o deploy logo depois da migration e confirme que seguir uma pessoa bloqueada mostra a mensagem correta.
- [ ] **Plano de volta:** antes de mesclar, registrar no PR como voltar atrás (backup do `flomo-prod` feito e conferido; qual migration é irreversível, se houver). Nenhum acesso à produção sem o ok escrito de quem decide a release.

### 1.3 Segurança e dependências

- [ ] **Revisão de segurança** (`security-review`) da diferença `main...develop`, sem achado alto ou crítico aberto. Achados médios ou baixos viram issue.
- [ ] **Revisão de código** (`code-review`) rodada, achados resolvidos ou com issue.
- [ ] **`pnpm audit`** sem vulnerabilidade alta ou crítica em dependência de produção; as que restarem têm issue e justificativa.
- [ ] **Segredos:** `git grep -n -i -E "secret|service_role|api[_-]?key"` na diferença só encontra nomes de variável, nunca valor. `.env.example` lista toda variável nova.
- [ ] **Variáveis de ambiente novas** da `develop` estão criadas na Vercel (produção) antes do merge. Listar no PR.
- [ ] **Cabeçalhos de segurança** (`src/lib/security-headers.ts`): continuam valendo, com a CSP aplicada. Origem nova de script, imagem, conexão ou iframe entra na política no mesmo PR.

### 1.4 Regressões e produto

- [ ] **Sem regressão em relação à `main`** nas áreas que a `main` já tinha: login e recuperação de senha, busca, página do título, biblioteca, nota, perfil. Roteiro manual no preview do PR, com o resultado anotado.
- [ ] **Regressões conhecidas fechadas:** Novelas e Animes alcançáveis no Descobrir (#433, #434) e gêneros de séries sem lista vazia ou com aviso (#430, #453). Evidência: o item está no changelog e funciona no preview.
- [ ] **Privacidade testada com 3 contas** (pública, privada e bloqueada) no ambiente de dev: perfil de quem bloqueou, listas de seguidores, comentários de autor privado e curtidas. Nenhuma conta enxerga o que não deveria, inclusive chamando a API direto.
- [ ] **Canal mínimo de denúncia:** os comentários e as curtidas chegam a todos pela primeira vez neste merge. Antes dele existe ao menos um contato de denúncia visível no app (e-mail ou formulário) e um jeito documentado de remover conteúdo abusivo. A moderação completa (#89) fica no portão 2.
- [ ] **Bug crítico:** nenhuma issue com label `bug` de severidade crítica aberta (perda de dado, falha de login, vazamento de dado de outra pessoa, tela principal quebrada). Bug não crítico pode seguir, com issue. O beta (#84) deixa de ser fase prévia fechada e vira o acesso antecipado abaixo.
- [ ] **Teste em dev concluído:** a `develop` rodou no ambiente fixo de testes (`beta.flomo.com.br`, #451, que usa o `flomo-dev` e não é o acesso antecipado em produção) ou no `flomo-dev` local, usada por quem desenvolve, por alguns dias sem bug crítico aberto. Os bugs encontrados viraram issue.
- [ ] **O que a `develop` já tem vai para todos no merge** (decisão de 2026-12-04), depois do teste em dev acima. Não é preciso proteger essas funcionalidades por acesso antecipado.
- [ ] **A regra de acesso antecipado vale para as funcionalidades novas**, depois da #449 e da #450: cada uma que possa conter bug relevante chega à `main` desligada por padrão e liberada só ao grupo beta, com a decisão tomada no servidor, e segue o item 1.6.
- [ ] **Acessibilidade e responsividade** das telas novas conferidas em celular e desktop, com "reduzir movimento" respeitado.

### 1.5 Versão, changelog e documentação

- [ ] **Tags e numeração:** conferir as tags beta da `develop` (`git tag --sort=-creatordate`) e checar que a versão escolhida é maior que todas elas. Quem decide a release escolhe o número ao mesclar (perguntar nesse momento). Tags publicadas não são movidas nem apagadas: se algo estiver incoerente, cria-se uma tag nova. Tags novas sem `v`.
- [ ] **Changelog:** `## [Não lançado]` cobre tudo o que o usuário percebe; entradas no formato de [versionamento.md](versionamento.md), sem nome antigo do produto, sem segredo.
- [ ] **PR de release separado** (`chore: release X.Y.Z`), depois do merge: sobe `version` no `package.json`, renomeia `[Não lançado]` e atualiza os links do rodapé. O workflow `release` cria a tag e o GitHub Release ao mesclar esse PR; a tag e o Release são conferidos em seguida.
- [ ] **Lista de fechamento:** o corpo do PR traz `Closes #N` para cada issue entregue pela `develop` (#455), conferida com o board. O PR não fecha issue que ficou pela metade.
- [ ] **Documentação em dia:** `docs/regras-de-negocio.md`, `docs/design-system.md` e as ideias de `/em-breve` (status no banco) refletem o que a `develop` entrega.

### 1.6 Liberação para todos (por funcionalidade protegida)

Cada funcionalidade liberada só ao grupo beta só é ligada para todos quando:

- [ ] passou **14 dias** em acesso antecipado em produção, com dados reais;
- [ ] não há bug crítico aberto sobre ela e os bugs menores têm issue;
- [ ] nenhum erro novo relevante no Sentry ligado a ela no período;
- [ ] o changelog e o `/em-breve` estão coerentes com a liberação;
- [ ] há respostas de pelo menos 3 pessoas, ou de metade dos membros ativos quando forem menos de 6 (sem esse mínimo a janela é estendida);
- [ ] a nota mediana é 4 ou mais, e cada nota 2 ou menos tem issue aberta ou motivo registrado no PR de liberação;
- [ ] de quem ativou, pelo menos 60% concluiu e no máximo 20% de quem concluiu desfez (fora disso, investigar antes);
- [ ] todo texto de resposta foi lido e virou issue ou foi descartado com o motivo no PR de liberação;
- [ ] a pessoa que decide a release deu o ok.

### 1.7 Depois do merge

- [ ] "Migrations (produção)" concluída com sucesso.
- [ ] Deploy de produção saudável: página inicial, login, busca e título abrem; sem pico de erros no Sentry nas primeiras horas.
- [ ] Board: issues entregues em "Concluído".

---

## Portão 2: lançamento público 1.0.0

Só começa com o portão 1 concluído. Itens legais e de negócio são sempre bloqueantes.

### 2.1 Legal e conformidade

- [ ] **Verificação etária e vínculo com responsável no cadastro** (ECA Digital): regra registrada em `docs/regras-de-negocio.md` e telas entregues (#388, #389). Hoje o app já está aberto, então este item bloqueia a divulgação ampla e os anúncios, não o portão 1.
- [ ] **Consentimento LGPD** para anúncios e cookies não essenciais registrado antes de ligar qualquer um deles (#390). Sem publicidade comportamental para menores. Replay e funis (#429) só depois deste item.
- [ ] **Moderação completa:** denúncia, fila e ações de remoção de conteúdo de outras pessoas (#89). O canal mínimo de denúncia já é exigido no portão 1; aqui entra o fluxo completo.
- [ ] **Exportação de dados e registros de acesso** (#90), conforme LGPD e Marco Civil.
- [ ] **Termos e Política de Privacidade** (`/termos`, `/privacidade`) revisados e coerentes com o que o app coleta e com os provedores usados.
- [ ] **Marca:** consulta no INPI feita e registrada (#157). Se houver conflito, a decisão fica anotada no PR.

### 2.2 Dados e provedores

- [ ] **TMDB:** licença comercial obtida, atribuição conforme exigido, `docs/THIRD_PARTY.md` atualizado (#392). Sem a licença, nenhum anúncio nem assinatura.
- [ ] **Hospedagem paga:** saída do plano Hobby da Vercel concluída (#392).
- [ ] **Ambiente de staging** com banco próprio (#95, #451): preview e produção não compartilham banco de desenvolvimento.

### 2.3 Segurança e operação

- [ ] **Pacote de segurança pré-tráfego público:** limite por IP nas rotas públicas, Supabase Auth endurecido, CSP aplicada e validação de URL de avatar (#337, #338, #339, #340). O limite de taxa em memória é trocado por um limite de borda ou compartilhado (#373).
- [ ] **Aprovação de PR = 1** e "Required reviewers" das migrations de produção religados (#391).
- [ ] **DNSSEC, monitoramento e renovação do domínio** (#156).
- [ ] **Monitoramento e alertas** de erro (Sentry) e de disponibilidade configurados, com quem recebe o alerta definido.
- [ ] **Plano de resposta a incidente** de uma página: quem avisa, como se desliga uma função, como se volta uma versão.

### 2.4 Produto e métricas

- [ ] **Sem bug crítico aberto** e o acesso antecipado sem regressão desde o portão 1.
- [ ] **Medição** de uso funcionando de acordo com o consentimento (#456, #429).
- [ ] **Reavaliar desempenho e escalabilidade** se o número de usuários ativos tiver crescido desde a última medição (relatório em `defesa/`). A decisão de remedir é de quem decide a release.
- [ ] **Metas de desempenho** atingidas na medição:

  | Métrica | Meta |
  | --- | --- |
  | API p95 com cache | abaixo de 150 a 200 ms |
  | API p95 da busca sem cache do TMDB | abaixo de 800 ms |
  | LCP da página de título (4G) | abaixo de 2,5 s |
  | INP ao avaliar ou marcar | abaixo de 200 ms |

### 2.5 Versão

- [ ] **Versão 1.0.0:** o número é decidido por quem decide a release no momento do merge; o PR de release, a tag (sem `v`) e o GitHub Release seguem o fluxo de [versionamento.md](versionamento.md).

---

## Quando um item é adiado

Todo item que não for cumprido e for aceito como exceção vira issue (com `trilha:front` ou `trilha:back-infra`, e "Depende de #N" quando houver), citada no PR. Nada fica só em conversa.

## Manutenção deste documento

Quem mudar a forma de lançar (CI, migrations, versionamento, ambiente) atualiza este documento no mesmo PR.
