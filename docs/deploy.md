# Deploy do Flomo (Vercel + Supabase + Google)

Guia para colocar o Flomo no ar do zero, ou para refazer o ambiente se algo for perdido. Foi escrito a partir do primeiro deploy real (Fase 0.5), incluindo os erros que apareceram. Quase tudo é feito à mão, em painéis de terceiros, então cada passo diz **onde clicar**, **o que preencher** e **por que**.

> Os nomes de menus mudam de vez em quando. Se algo não estiver onde o guia diz, procure pelo nome do campo.
>
> **Nada aqui é segredo, e nada que seja segredo vai para este repositório (ele é público).** Chaves, senhas e URLs de banco são digitadas só nos painéis ou no seu terminal, nunca em arquivos versionados, issues, PRs ou chats.

## Visão geral

O Flomo usa três serviços:

| Serviço          | Para quê                                            |
| ---------------- | --------------------------------------------------- |
| **Supabase**     | Banco Postgres e autenticação (login com Google).   |
| **Vercel**       | Hospeda o app Next.js.                              |
| **Google Cloud** | Cliente OAuth: é o que permite "Entrar com Google". |

Há dois ambientes de dados, separados de propósito:

| Ambiente                       | App               | Banco e login                              |
| ------------------------------ | ----------------- | ------------------------------------------ |
| **Local**                      | `pnpm dev`        | `flomo-dev`                                |
| **Preview** (um por PR/branch) | Vercel Preview    | `flomo-dev`                                |
| **Produção** (branch `main`)   | Vercel Production | `flomo-prod`, com a **Data API desligada** |

Os previews usam o `flomo-dev` para que testar um PR nunca toque nos dados reais.

**Previews sob demanda (#655).** A Vercel Hobby limita a 100 deploys por dia, 100 por hora e 60 a cada 5 minutos, e cada push em branch com PR gerava um preview. Por isso o `vercel.json` desliga o deploy automático das branches `feat/*`, `fix/*`, `docs/*`, `chore/*` e `epic/*` (`git.deploymentEnabled`); `main` continua publicando em produção. O CI do GitHub segue rodando em todo PR. Épicas (`epic/*`, ver AGENTS.md) também ficam sem preview: teste-as localmente. Para ver um preview de qualquer branch, publique a mesma alteração numa branch com outro prefixo (por exemplo `git push origin feat/minha-branch:preview/minha-branch`), que a Vercel publica a cada push, ou use `vercel deploy` pela CLI. Apague a branch `preview/*` ao terminar. Com mais de uma pessoa no projeto, avisar quem usa os previews antes de mexer nessa regra. As funções da Vercel rodam em `gru1` (São Paulo, definido em `vercel.json`), a mesma região do Supabase, para que cada consulta ao banco não atravesse o continente.

### Ordem dos passos

1. **A.** Supabase de produção (`flomo-prod`)
2. **B.** Vercel
3. **C.** Google (cliente OAuth de produção)
4. **D.** Supabase (login e URLs) e teste
5. **E.** Publicar o app OAuth do Google
6. **G.** Domínio próprio (`flomo.com.br`), depois que o app já funciona em `*.vercel.app`
7. **H.** E-mail no domínio (envio pela Resend e contato no iCloud+), depois da G
8. **I.** Manutenção do domínio (monitor, lembretes, decisão sobre DNSSEC), depois que G e H estão estáveis

A ordem importa: a B precisa dos valores da A; a C precisa da URL da B e do ref da A; a D precisa dos valores da C.

### Antes de começar

- Contas em supabase.com, vercel.com e console.cloud.google.com, e acesso de administrador ao repositório no GitHub.
- Um gerenciador de senhas aberto: vários valores aparecem uma vez só.
- O repositório clonado no seu computador, com `pnpm install` feito e a `main` atualizada (`git switch main` e `git pull`).
- O projeto de **desenvolvimento** (`flomo-dev`) já criado. Ver `.env.example` e o README para o `.env.local`.

---

## A. Supabase de produção (`flomo-prod`)

**Objetivo:** um banco novo, separado do de desenvolvimento, com as tabelas criadas e a Data API desligada.

### A.1 Criar o projeto

1. Em supabase.com/dashboard, clique em **New project**, na mesma organização do `flomo-dev`.
2. Preencha:
   - **Name:** `flomo-prod`.
   - **Database password:** use o botão de gerar e **guarde no gerenciador de senhas agora**. O Supabase não mostra a senha de novo (dá para redefinir depois, mas é trabalho).
   - **Region:** `South America (São Paulo)`.
3. Clique em **Create new project** e espere alguns minutos até o projeto ficar ativo.

### A.2 Desligar a Data API

**Por quê:** o Supabase publica as tabelas do schema `public` numa API REST (a Data API). Com ela ligada, qualquer usuário logado poderia alterar o próprio perfil direto por ela, usando a chave pública, sem passar pelas regras do app (por exemplo, a validação de nomes de usuário reservados). O Flomo acessa o banco só pelo Drizzle (ADR-003 e ADR-004), então a Data API não é necessária.

Em **Project Settings > Data API** (ou **Integrations > Data API**), desative a API. Se a tela só oferecer escolher os schemas expostos, desmarque `public`. Depois, confira que ficou desligada.

### A.3 Anotar os valores

Anote em local seguro. Você vai usá-los na parte B.

- Em **Project Settings > API Keys**:
  - **Project URL** (`https://<ref>.supabase.co`). O trecho `<ref>` é o **ref do projeto**; ele não é segredo, e você o usará na parte C.
  - Chave **publishable** (`sb_publishable_...`).
  - Em **Secret keys**, a chave **secret** (`sb_secret_...`). Se não houver, crie com **New secret key**. Ela ignora as regras de acesso do banco: nunca vai para o navegador nem para o repositório.
- No botão **Connect** (topo do projeto), seção **Pooler** (ORMs/Connection string). Existem dois modos, e o app usa cada um para uma coisa:

  | Modo                   | Porta | Usado em                                               |
  | ---------------------- | ----- | ------------------------------------------------------ |
  | **Transaction pooler** | 6543  | `DATABASE_URL`: o app, em produção.                    |
  | **Session pooler**     | 5432  | `DATABASE_URL_MIGRATIONS`: só para aplicar migrations. |

  Nas duas URLs, troque `[YOUR-PASSWORD]` pela senha do passo A.1. Se a senha tiver caracteres especiais (`@`, `#`, `/`, `:`), use a versão **codificada** que o painel mostra.

> **Atenção ao usuário da URL.** No pooler, o usuário é **`postgres.<ref>`** (com o ref do projeto). Só `postgres` (conexão direta) não funciona no pooler e dá o erro `password authentication failed for user "postgres"`.

> **Usuário do app.** A `DATABASE_URL` usa o usuário **`flomo_app`**, criado pela migration 0019: ele não é dono das tabelas, não ignora o RLS e, sozinho, só alcança o catálogo (dados de usuário só pelas policies, como o usuário logado). A `DATABASE_URL_MIGRATIONS` continua com `postgres`. Só depois do passo A.4 (o usuário nasce na migration), no **SQL Editor** do projeto, rode `alter role flomo_app with password '<senha forte>';` e monte a `DATABASE_URL` com a URL do Transaction pooler trocando o usuário por **`flomo_app.<ref>`** e a senha por essa nova. O SQL Editor guarda o histórico de consultas: apague a consulta com a senha depois de rodar. Logo depois de trocar a `DATABASE_URL`, abra `/cadastro` e uma página de título para conferir a conexão.

### A.4 Aplicar as migrations

As migrations (pasta `drizzle/`) criam as tabelas, as políticas de acesso (RLS) e os gatilhos. No `flomo-prod`, quem aplica é o GitHub Actions (`.github/workflows/migrations-prod.yml`): a cada merge na `main` que muda a pasta `drizzle/`, o workflow **Migrations (produção)** roda `pnpm db:migrate` sozinho, sem pedir aprovação (decisão de 2026-10-16; ver A.4.2). A URL do banco fica só como segredo no GitHub e não passa pelo seu computador. O GitHub esconde o valor do segredo nos logs, mas não pedaços dele que apareçam numa mensagem de erro: se um job falhar, leia o log antes de compartilhá-lo.

#### A.4.1 Configurar uma vez

No GitHub, em **flomo-labs/flomo > Settings > Environments > New environment**:

1. Nome: `supabase-prod` (exatamente assim; não use `Production`, que a Vercel já usa para os deploys).
2. **Required reviewers:** deixe **desmarcado** para a migration rodar sozinha depois do merge. Para exigir um clique de aprovação (recomendado antes de ligar ads e assinaturas), marque e adicione você (e o Victor), com **Prevent self-review** desmarcado.
3. **Deployment branches and tags:** escolha **Selected branches and tags** e adicione a regra `main`. Assim, só a `main` consegue usar o segredo. Com "Required reviewers" desmarcado, essa regra é a única proteção do segredo: mantenha-a sempre.
4. **Environment secrets > Add environment secret:** nome `DATABASE_URL_MIGRATIONS`, valor a URL do **Session pooler** do `flomo-prod` (A.3, porta 5432, usuário `postgres.<ref>`). Cole direto no campo do GitHub, sem passar por outro lugar.
5. **Environment variables > Add environment variable:** nome `FLOMO_PROD_DB_REF`, valor o ref do `flomo-prod` (não é segredo). O workflow confere que a URL do segredo é a do Session pooler desse projeto (usuário `postgres.<ref>`, porta 5432) e recusa rodar se não for.

#### A.4.2 A cada migration

Antes do merge, o PR que muda `drizzle/` passa pelo workflow **Atualização das migrations** (`.github/workflows/atualizacao-migrations.yml`, #457): um Postgres descartável é montado no estado da última versão lançada, recebe os dados sintéticos de `scripts/ci/atualizacao-semente.sql` e depois as migrations do PR. Ele falha se uma migration der erro, for pulada pelo Drizzle ou apagar linhas. Uma remoção proposital entra em `PERDAS_ESPERADAS`, em `scripts/ci/atualizacao-migrations.mjs`. A contagem não percebe dado perdido dentro de uma coluna, e o workflow não é uma checagem obrigatória do merge, então um resultado vermelho precisa ser visto antes de mesclar.

1. Confira que o CI do PR está verde **antes** do merge: sem a trava de aprovação, a migration roda logo depois do merge e não espera o CI da `main`. Faça o merge do PR com a migration.
2. O workflow **Migrations (produção)** (aba **Actions**) começa sozinho. Se a trava de aprovação estiver ligada (A.4.1), ele aparece como **Waiting**: clique nele, em **Review deployments**, marque `supabase-prod` e **Approve and deploy**.
3. O job termina verde quando as migrations foram aplicadas; o log do passo **Aplicar migrations no flomo-prod** mostra o que rodou. Se falhar, o `drizzle-kit` desfaz as migrations pendentes, porque rodam numa única transação (exceto comandos que o Postgres não aceita em transação, como `CREATE INDEX CONCURRENTLY`: esses vão numa migration separada). Confira em A.5.

Se aparecer uma execução **Cancelled**, é porque chegou outra mais nova enquanto ela esperava (por outra execução em andamento ou pela aprovação): vale a mais nova, que aplica tudo o que estiver pendente. Nenhuma migration é pulada.

A Vercel publica o código assim que o merge acontece, e a migration roda em paralelo, sem garantia de ordem. Por isso, a migration entra **antes** do código que depende dela. Um PR que traga migration e o código que a usa é risco de erro 500 em produção: o código novo pode subir antes de a migration terminar.

- Tabela ou coluna nova que o código já vai usar: um PR só com a migration (e o que não depende dela); espere o job ficar verde (com a trava ligada, aprove antes); só então o merge do PR com o código que lê a tabela ou coluna nova.
- Remover ou renomear algo que o código em produção ainda usa: o contrário. Primeiro o código deixa de usar, depois a migration remove.

Para aplicar sem merge (ex.: uma migration que entrou antes deste workflow existir): **Actions > Migrations (produção) > Run workflow**, na `main`, e, se a trava de aprovação estiver ligada, aprove como acima.

#### A.4.3 Plano B: pelo seu computador

Só se o GitHub Actions estiver indisponível. Rode no PowerShell, na pasta do repositório. **Uma linha por vez**, sem colar várias de uma vez:

1. **Impedir que o PowerShell grave estes comandos no histórico** (vale só para esta janela; a URL tem a senha do banco):

   ```powershell
   Set-PSReadLineOption -HistorySaveStyle SaveNothing
   ```

2. Guardar a URL do **Session pooler** do `flomo-prod` na variável do terminal:

   ```powershell
   $env:DATABASE_URL_MIGRATIONS = "postgresql://postgres.<ref>:<senha>@<host-do-pooler>:5432/postgres"
   ```

   Isso não imprime nada. A variável do terminal vale mais que a do `.env.local`, então o `.env.local` (flomo-dev) não é tocado.

3. **Conferir** que a variável foi definida (não imprime a URL):

   ```powershell
   if ($env:DATABASE_URL_MIGRATIONS) { "definida" } else { "VAZIA" }
   ```

   Se aparecer `VAZIA`, **pare**: sem a variável, o `drizzle-kit` usaria o `.env.local` e aplicaria as migrations no `flomo-dev` (inofensivo, mas não é o que você quer).

4. Aplicar:

   ```powershell
   pnpm db:migrate
   ```

   O comando aplica só as migrations que ainda não estão no banco. Se só aparecerem avisos de "already exists, skipping", ele provavelmente rodou em outro banco. A prova de que deu certo é o passo A.5.

5. Limpar a variável e fechar a janela do terminal:

   ```powershell
   Remove-Item Env:DATABASE_URL_MIGRATIONS
   ```

   Se você não executou o passo 1 e a URL ficou no histórico, apague o histórico do PowerShell (`Remove-Item (Get-PSReadLineOption).HistorySavePath`; isso apaga **todo** o histórico de comandos) e, se achar necessário, redefina a senha do banco em **Project Settings > Database**.

### A.5 Conferir

No Supabase, em **Table Editor**, a tabela `profiles` deve existir com o selo de **RLS** ativo. E a Data API continua desligada (A.2).

Para uma migration nova, confira no **SQL Editor**: `select id, created_at from drizzle.__drizzle_migrations order by id;` lista uma linha por migration aplicada (a quantidade deve bater com a de arquivos `.sql` em `drizzle/`), e as tabelas novas aparecem no **Table Editor** com o selo de **RLS**.

---

## B. Vercel

**Objetivo:** o app publicado em uma URL `https://<nome>.vercel.app`, ligado ao `flomo-prod`.

### B.1 Importar o repositório

1. Em vercel.com, **Add New > Project** e **Import** de `flomo-labs/flomo`. Autorize o GitHub da organização se for pedido.
2. Confira: **Vercel Team** (o seu time, plano Hobby), **Project Name** `flomo`, **Root Directory** `./`, **Application Preset** Next.js.
3. **Não** adicione a integração opcional do Supabase (botão Add). As variáveis são cadastradas à mão, para controlar qual projeto cada ambiente usa.

> Plano **Hobby** é só para **uso não comercial**. Quando houver anúncios ou assinaturas, será preciso mudar de plano (ver `docs/regras-de-negocio.md`).

### B.2 Variáveis de ambiente

Abra **Environment Variables** na mesma tela e cadastre, uma a uma (nome, valor e em **Environments** escolha onde vale):

| Variável                               | Production                                                           | Preview                                                             |
| -------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`                 | URL de produção (passo B.4)                                          | **não definir**                                                     |
| `NEXT_PUBLIC_SUPABASE_URL`             | Project URL do `flomo-prod`                                          | Project URL do `flomo-dev`                                          |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable do `flomo-prod`                                          | publishable do `flomo-dev`                                          |
| `SUPABASE_SECRET_KEY`                  | secret do `flomo-prod`                                               | secret do `flomo-dev`                                               |
| `DATABASE_URL`                         | Transaction pooler do `flomo-prod` (6543), usuário `flomo_app.<ref>` | Transaction pooler do `flomo-dev` (6543), usuário `flomo_app.<ref>` |
| `TMDB_API_KEY`                         | chave do TMDB                                                        | a mesma chave                                                       |
| `CRON_SECRET`                          | valor longo e aleatório (ex.: `openssl rand -hex 32`), B.2.2         | **não definir**                                                     |
| `RESEND_API_KEY`                       | chave da Resend só de envio (H.4)                                    | **não definir**                                                     |
| `EMAIL_JOB_SECRET`                     | valor longo e aleatório (H.4)                                        | **não definir**                                                     |
| `EMAIL_UNSUBSCRIBE_SECRET`             | valor longo e aleatório, diferente do anterior (H.4)                 | **não definir**                                                     |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`       | chave do site do Turnstile (H.5)                                     | **não definir**                                                     |
| `SENTRY_DSN` (opcional)                | DSN do projeto no Sentry (B.2.1)                                     | **não definir** (ou um projeto de teste)                            |

#### B.2.1 Sentry (erros do servidor)

1. Crie conta em sentry.io (plano gratuito) e um projeto da plataforma **Next.js** chamado `flomo`. Escolha a região da UE ou dos EUA e anote qual, pois a política de privacidade cita o serviço.
2. Em **Settings > Projects > flomo > Client Keys (DSN)**, copie o DSN.
3. Na Vercel, cadastre `SENTRY_DSN` **só em Production**, e faça **Redeploy** (o servidor lê a variável ao subir).
4. Sem `SENTRY_DSN` o Sentry fica desligado (local, testes, previews). Só erros do servidor são enviados, sem IP, cookies nem cabeçalhos.

Pontos importantes:

- **A mesma variável, valores diferentes por ambiente.** A Vercel aceita o mesmo nome em Production e em Preview com valores distintos. Se o formulário da primeira tela marcar todos os ambientes, cadastre só as de Production agora e as de Preview depois, em **Settings > Environment Variables** do projeto, desmarcando os outros ambientes.
- **`NEXT_PUBLIC_*` vai para o navegador:** só valores públicos. A `SUPABASE_SECRET_KEY` e a `DATABASE_URL` **nunca** levam esse prefixo.
- **Sensitive:** se a opção **Sensitive** aparecer, marque em `SUPABASE_SECRET_KEY`, `DATABASE_URL` e `TMDB_API_KEY`. O app funciona igual; o valor só deixa de ser exibido depois de salvo (guarde o original). Uma variável Sensitive não pode ser editada nem lida depois: se marcar o ambiente errado, apague e cadastre de novo. Por isso, confira os ambientes **antes** de salvar.
- **Não cadastre** `DATABASE_URL_MIGRATIONS`, `DATABASE_URL_TEST` nem `FLOMO_PROD_DB_REF`: migrations e testes rodam no seu computador ou no CI, não na Vercel.

#### B.2.2 Atualização das datas dos títulos (Vercel Cron)

A rota `/api/cron/atualizar-titulos` atualiza as datas de lançamento dos títulos que estão em bibliotecas (#740). O `vercel.json` a agenda seis vezes por dia, a cada 4 horas (03, 07, 11, 15, 19 e 23 UTC), o que dá até 240 títulos por dia. A Vercel manda sozinha o cabeçalho `Authorization: Bearer <CRON_SECRET>` quando a variável existe, e a rota responde 401 sem ela. Cadastre `CRON_SECRET` só em Production, com **Sensitive**, e faça **Redeploy**. Em Preview não há cron. Para testar à mão, com o valor em mãos: `curl -H "Authorization: Bearer <valor>" https://<domínio>/api/cron/atualizar-titulos` devolve as contagens da execução. No plano Hobby cada entrada roda no máximo uma vez por dia e pode atrasar até 59 minutos, por isso há uma entrada por horário com o mesmo caminho. Cada execução escreve as contagens no registro da função, que no Hobby dura pouco. Quando o lote vem cheio (`queueFull`) ou o tempo acaba (`stoppedByTime`), também vai ao Sentry o aviso "Atualização de títulos: fila cheia". Um aviso isolado é normal (depois de uma importação, por exemplo). Avisos repetidos ao longo do dia indicam que a capacidade ficou pequena. Se o agendador mudar, só o agendamento muda (`docs/troca-de-ferramentas.md`, seção 3.10).

A rota `/api/cron/continuar-importacoes` retoma as importações em segundo plano (#580). Usa o mesmo `CRON_SECRET`. O próprio servidor a chama (em `NEXT_PUBLIC_SITE_URL`, só em Production) quando o tempo de uma execução acaba, e o `vercel.json` a agenda uma vez por dia (06:30 UTC) como garantia. A tela de importar também retoma um envio parado quando é aberta.

### B.3 Primeiro deploy

Clique em **Deploy** e espere o build (1 a 3 minutos). Se falhar, abra o deploy, **Build Logs**, e leia as últimas linhas em vermelho.

### B.4 Definir a URL do site e refazer o deploy

1. Copie a URL de produção (por exemplo, `https://flomo-xxxx.vercel.app`, sem barra no final).
2. Em **Settings > Environment Variables**, cadastre `NEXT_PUBLIC_SITE_URL` com essa URL, marcada **só em Production**.
3. Em **Deployments**, no último deploy, menu **...** > **Redeploy**.

**Por quê o Redeploy:** variáveis `NEXT_PUBLIC_*` são embutidas no código durante o build. Mudar o valor sem refazer o deploy não tem efeito. Em Preview a variável não é definida: o app usa o endereço do próprio deploy (`src/app/_auth/site-url.ts`), porque cada preview tem uma URL diferente.

Com domínio próprio, o valor de Production passa a ser `https://www.flomo.com.br` (parte G).

### B.5 Conferir

- A URL abre a página inicial, e `<URL>/privacidade` e `<URL>/termos` também.
- Em **Settings > Git**, a branch de produção é a `main`.
- Em **Settings > Deployment Protection**, mantenha a proteção padrão dos previews: eles usam o `flomo-dev` e têm login real, então não devem ficar públicos sem necessidade.
- A região das funções vem do `vercel.json` (`gru1`). Em **Settings > Functions** ou nos detalhes do deploy pode aparecer a região; no plano Hobby a tela às vezes não mostra o valor.

Anote o **slug do time** (em **Settings > General > Team URL**, `vercel.com/<slug>`): ele entra no padrão das URLs de preview na parte D.

---

## C. Google: cliente OAuth de produção

**Objetivo:** permitir que o Google devolva o usuário logado para o Supabase de produção.

No console.cloud.google.com, no projeto do Flomo, menu **Google Auth Platform**:

1. **Clientes > Criar cliente**, tipo **Aplicativo da Web**, nome `Flomo prod`.
2. **Origens JavaScript autorizadas:** a URL de produção da Vercel (`https://<nome>.vercel.app`).
3. **URIs de redirecionamento autorizados:** `https://<ref-do-flomo-prod>.supabase.co/auth/v1/callback`. É o endereço do **Supabase**, não do app: o Google devolve o usuário ao Supabase, que depois o devolve ao app.
4. Crie e guarde o **Client ID** e o **Client Secret**. O secret é colado só no painel do Supabase (parte D).
5. **Branding:**
   - **Nome do app:** Flomo.
   - **Página inicial:** a URL de produção.
   - **Política de privacidade:** `<URL>/privacidade`.
   - **Termos de serviço:** `<URL>/termos`.
   - **E-mail de suporte** e de contato do desenvolvedor.
   - Domínio autorizado: sem domínio próprio, deixe em branco (`vercel.app` não é aceito). Para o beta isso não bloqueia o login. Com domínio próprio, preencha `flomo.com.br` e verifique a marca (G.5).
6. **Acesso a dados:** só os escopos básicos `openid`, `.../auth/userinfo.email` e `.../auth/userinfo.profile`.
7. **Público-alvo:** deixe **Externo**. A publicação é a parte E, depois do teste.

---

## D. Supabase: login e URLs

### D.1 No `flomo-prod`

(Confira o nome do projeto no canto superior esquerdo do painel.)

1. **Authentication > Sign In / Providers > Google:** ative, cole o **Client ID** e o **Client Secret** da parte C e salve. A **Callback URL** exibida na tela deve ser igual à cadastrada no Google (passo C.3).
2. **Authentication > URL Configuration:**
   - **Site URL:** a URL de produção.
   - **Redirect URLs:** acrescente `<URL de produção>/auth/callback`.
3. Em Sign In / Providers, deixe desligados telefone e anônimo. O provedor **Email** está **ligado** em produção (Fase 1.7), com **Confirm email LIGADO** (sem ela, alguém cadastra o e-mail alheio com senha própria e, quando a vítima entra com Google, a conta é ligada à do atacante) e **Allow manual linking** ativo (vínculo do Google), ambos em **Authentication > Sign In / Providers** (a tela **User Signups** reúne os dois). O template **Confirm signup** está em pt-BR (H.1, passo 8) e o link de confirmação volta para `/auth/callback` (Redirect URLs).

### D.2 No `flomo-dev` (para o login funcionar nos previews)

Em **Authentication > URL Configuration > Redirect URLs**, **acrescente**, sem apagar as existentes:

```
https://flomo-*-<slug-do-time>.vercel.app/auth/callback**
```

O `**` no fim é necessário nesta entrada com curinga: o app volta para `/auth/callback?next=...`, e o padrão precisa cobrir também os parâmetros. Sem ele, o login em preview cai no Site URL (`localhost:3000/?code=...`). Ele só é seguro porque o host continua preso a `flomo-*-<slug-do-time>`; o `**` vale apenas para o que vem depois do host. Quem já cadastrou a versão antiga (sem `**`) deve **substituí-la** por esta.

> **Nunca** use `https://*.vercel.app/**`. Qualquer pessoa publica um app em `vercel.app`, e um padrão tão aberto permitiria que um site de terceiros recebesse o código do login. O padrão acima restringe ao seu time.

### D.3 Teste de ponta a ponta

Em uma aba anônima, em `<URL de produção>`:

1. **Entrar com Google** e escolher a conta.
2. Primeiro login: o app leva a `/cadastro`; escolha um nome de usuário e continue (volta para a página inicial com "Olá, @nome").
3. Abra `/configuracoes`, troque o nome e salve.
4. **Sair** (volta deslogado) e entre de novo: deve ir direto para a página inicial, com o nome novo.
5. No navegador, F12 > **Application > Cookies**: o cookie `sb-…-auth-token` deve estar marcado como **HttpOnly** e **Secure**.

---

## E. Publicar o app OAuth do Google

Enquanto o app estiver em modo **Testando**, só as contas da lista de testadores conseguem entrar. Para abrir a qualquer conta Google:

1. Google Auth Platform > **Público-alvo > Publicar app** e confirme. Antes de confirmar, abra o link de privacidade e o de termos cadastrados em **Branding** e confira se abrem em produção. O aviso sobre "enviar para verificação" costuma valer só com mais de 10 domínios, logotipo ou escopos restritos; com os escopos básicos de e-mail e perfil, normalmente não se aplica. Se o Google mostrar "app não verificado" para contas fora da lista de testadores, abra a **Central de verificação** do Google Auth Platform e siga o que ela pedir (pode exigir domínio próprio).
2. Teste o login com uma conta Google que **não** esteja na lista de testadores.

---

## F. Limite de requisições das sugestões da busca (recomendado)

`GET /api/sugestoes` é público e tem só um freio parcial na memória de cada instância (`src/lib/rate-limit.ts`, 60 por minuto por IP). O corte firme é uma regra de rate limit na Vercel, que barra na borda antes de o código rodar:

1. No projeto da Vercel, abra **Firewall** e crie uma regra de rate limit (o nome dos botões pode mudar; veja a documentação "Vercel WAF rate limiting").
2. Condição: caminho igual a `/api/sugestoes`. Limite sugerido: 100 requisições por minuto por IP. Ação: responder 429.
3. Se o plano não permitir a regra, o freio da memória e o cache de 1 dia da resposta continuam valendo.

## G. Domínio próprio (`flomo.com.br`)

**Objetivo:** servir a produção em `https://www.flomo.com.br`, mantendo `*.vercel.app` ativo. Os previews continuam em `*.vercel.app` e usam o `flomo-dev`. O domínio foi registrado no Registro.br em 2026-10-23, com o DNS do próprio Registro.br (não os servidores da Vercel; sobre DNSSEC, ver I.4). Quem é o titular e quem acessa a conta não fica neste repositório (ele é público).

A ordem importa: o Site URL do Supabase só muda depois que o domínio responde em HTTPS e que a Redirect URL nova já existe.

### G.1 Vercel e DNS

1. Na Vercel, **Settings > Domains > Add**: adicione `flomo.com.br` e `www.flomo.com.br`. O `www` é o principal (Production); a raiz redireciona para ele (308).
2. A Vercel mostra os registros exatos (use sempre os valores do painel; podem ser diferentes dos antigos): um **A** na raiz e um **CNAME** em `www`.
3. No Registro.br, **DNS > Configurar zona DNS** (modo avançado), **Nova entrada**: o A com o **nome em branco** (a raiz; o campo não aceita `@`) e o CNAME com o nome `www`. Salve. Não use "Alterar servidores DNS".
4. Domínio novo `.br`: a zona fica "em transição" por alguns minutos e a propagação pode levar de minutos a poucas horas. Confira em dnschecker.org e clique em **Refresh** na Vercel até os três domínios ficarem em **Valid Configuration**. O certificado HTTPS é emitido sozinho.

### G.2 Variável de ambiente

`NEXT_PUBLIC_SITE_URL` de **Production** = `https://www.flomo.com.br` (sem barra no final) e **Redeploy** (B.4).

### G.3 Supabase `flomo-prod`

Em **Authentication > URL Configuration**, nesta ordem:

1. **Redirect URLs:** acrescente `https://www.flomo.com.br/auth/callback`, sem apagar a do `.vercel.app`.
2. Faça o Redeploy da G.2.
3. **Site URL:** troque para `https://www.flomo.com.br`.

O `flomo-dev` e o padrão de previews (D.2) não mudam.

### G.4 Google: cliente OAuth

No cliente `Flomo prod`, acrescente `https://www.flomo.com.br` em **Origens JavaScript autorizadas**. A URI de redirecionamento (`https://<ref>.supabase.co/auth/v1/callback`) **não muda**.

### G.5 Google: branding e verificação do domínio

1. **Branding:** página inicial `https://www.flomo.com.br`, privacidade `.../privacidade`, termos `.../termos` e **domínio autorizado** `flomo.com.br`.
2. O Google responde "o site da página inicial não está registrado para você". Prove a propriedade no **Google Search Console** (mesma conta Google dona do projeto do Google Cloud): propriedade do tipo **Domínio** `flomo.com.br`, e publique o registro **TXT** que ele mostrar na zona do Registro.br (**Nova entrada**, tipo TXT, nome em branco), sem apagar o A nem o CNAME. Clique em **Verificar**; se falhar, é propagação: espere e repita.
3. Na tela de Branding, escolha **Corrigi os problemas** e, depois de verificada, **Publicar branding** (a verificação expira em 7 dias se não for publicada).

### G.6 Depois

- Teste de ponta a ponta no `www` (D.3): "Entrar com Google" volta ao `www`, e o cookie `sb-…-auth-token` fica `HttpOnly` e `Secure`. Quem estava logado em `*.vercel.app` entra de novo.
- E-mail (envio e contato): parte H. Depois dele, trocar `contactEmail` e os textos de `/privacidade` e `/termos`.
- DNSSEC, monitor de disponibilidade e lembretes de renovação do domínio: parte I.
- Renovação: o domínio é cancelado se a manutenção não for paga, e fica livre para registro por qualquer pessoa. Mantenha lembretes e prefira pagar vários anos.

---

## H. E-mail no domínio

**Objetivo:** enviar e-mail do app (confirmação de conta e recuperação de senha, Fase 1.7) como `no-reply@flomo.com.br` e ter uma caixa de contato `contato@flomo.com.br`. Os dois usam a mesma zona DNS do Registro.br e **não conflitam**: o envio fica no subdomínio `send`, e o contato, na raiz.

### H.1 Envio: Resend + SMTP do Supabase

1. Em resend.com, crie a conta e adicione o domínio `flomo.com.br`, com a região **São Paulo** (`sa-east-1`). Deixe o **Tracking Subdomain** vazio e os rastreios de clique e de abertura desligados (e-mails de login não devem ter link reescrito) e o **Enable Receiving** desligado.
2. A Resend mostra os registros a criar. Use sempre os valores do painel; no momento da configuração eram quatro: **TXT** `resend._domainkey` (DKIM), **CNAME** `rsend`, **CNAME** `send` e **TXT** `_dmarc` com `v=DMARC1; p=none;`. No Registro.br (**Configurar zona DNS > Nova entrada**), o nome é só a parte antes de `.flomo.com.br`.
3. Na Resend, clique em **I've added the records**; o status vira **Verified** em minutos a poucas horas.
4. **API Keys > Create API Key**, permissão **Sending access**, nome `supabase-flomo-prod`. A chave `re_...` só aparece uma vez: guarde no gerenciador de senhas, nunca no repositório, em issue, PR ou chat.
5. Supabase `flomo-prod`, **Authentication > Emails > SMTP Settings**: ative **Custom SMTP** e preencha remetente `no-reply@flomo.com.br`, nome `Flomo`, host `smtp.resend.com`, porta `465`, usuário `resend` e senha a chave `re_...`. Se a 465 falhar, use `587`.
6. O provedor de e-mail em **Sign In / Providers** está ligado em produção (D.1, passo 3). Com ele desligado, o Supabase recusa o envio com "Email logins are disabled": esse erro não é falha do SMTP, é o provedor desligado.
7. Para testar sem ligar nada em produção, repita o SMTP no `flomo-dev` (com outra chave, `supabase-flomo-dev`) e use **Send password recovery** num usuário de teste. A Resend mostra o e-mail como **Delivered**, e no Gmail (**Mostrar original**) SPF, DKIM e DMARC devem estar `PASS`.
8. Template **Confirm signup** (**Authentication > Emails > Templates**): assunto `Confirme seu e-mail no Flomo` e corpo igual a [`docs/emails/confirm-signup.html`](emails/confirm-signup.html), com o visual do app (tema claro, com versão escura em `prefers-color-scheme`, botão em pílula na cor primária) e a variável `{{ .ConfirmationURL }}`. Os três arquivos de `docs/emails/` são gerados por `node scripts/emails/gerar.mjs` (estrutura única em `scripts/emails/gerar.mjs`, conferida por teste): mude texto ou cor lá, rode o comando e cole o HTML novo nos painéis do `flomo-dev` **e** do `flomo-prod`. O logo vai como imagem de `public/emails/` (servida em `https://www.flomo.com.br/emails/`).
9. Template **Reset password** (mesmo menu): assunto `Redefina sua senha no Flomo` e corpo igual a [`docs/emails/recovery.html`](emails/recovery.html). O link leva o token para `<Site URL>/redefinir-senha`, que só o usa depois do botão "Continuar", então abre em qualquer navegador (#715). Cole o modelo **só depois** que o código que aceita `token_hash` estiver publicado. O modelo anterior continua funcionando até lá, no navegador do pedido. Como o link usa o **Site URL** do projeto, um pedido feito num preview leva ao Site URL do `flomo-dev` (para testar ali, troque o endereço no começo do link).
10. Template **Change email address** (mesmo menu): assunto `Confirme seu e-mail no Flomo` e corpo igual a [`docs/emails/change-email.html`](emails/change-email.html). É o e-mail que confirma quem adiciona e-mail e senha a uma conta do Google, em Configurações.
11. Limite de envios: em **Authentication > Rate Limits**, deixe o de e-mails no padrão e confira que ele protege o pedido de redefinição. Ao mudar os arquivos de `docs/emails/`, cole o novo HTML no painel do `flomo-prod`.

Os demais templates do Supabase (**Invite user**, **Magic link**, **Reauthentication**) não são usados pelo app: o convite e o magic link não têm fluxo, e a reautenticação é feita pelo app com senha. Seguem no padrão do Supabase, sem envio. Se algum virar necessário, crie o modelo em `scripts/emails/gerar.mjs` antes de ligar o fluxo.

12. **Conferir os dois painéis.** Em `flomo-dev` e `flomo-prod`, abra **Authentication > Emails > Templates** e confirme que **Confirm signup**, **Reset password** e **Change email address** têm o assunto e o corpo dos arquivos. Se o e-mail chegar em inglês, o painel daquele projeto ainda está no padrão. Teste pelo `flomo-dev` e confira no Gmail (web e app), Apple Mail e Outlook, nos temas claro e escuro e com imagens bloqueadas (o texto alternativo do logo e a cor de fundo seguram o layout). 13. Teste de fumaça em produção (aba anônima): cadastre um e-mail de teste em `/entrar`, abra o e-mail recebido, confirme no mesmo navegador (o link usa PKCE), escolha o nome de usuário, vincule e desvincule o Google em `/configuracoes` e exclua a conta de teste.

### H.2 Contato: iCloud+ (Domínio de e-mail personalizado)

1. Em iCloud.com > configurações da conta > **Domínio de e-mail personalizado** (ou nos Ajustes do iPhone), adicione `flomo.com.br`, escolha **Nenhum endereço de e-mail** (o domínio não tinha caixa) e crie só `contato`.
2. A Apple mostra os registros da **raiz**. No Registro.br, o campo **Nome** fica em branco no lugar de `@`: dois **MX** (`mx01.mail.icloud.com` e `mx02.mail.icloud.com`, prioridade 10), um **TXT** `apple-domain=...` (copie do iCloud, é um valor por conta), um **TXT** `v=spf1 include:icloud.com ~all` e um **CNAME** `sig1._domainkey` apontando para `sig1.dkim.flomo.com.br.at.icloudmailadmin.com`. Se um valor recusar o ponto final ou as aspas que a Apple mostra, tire-os.
3. Só pode haver **um SPF** na raiz. O da Resend fica em `send`, e os dois convivem.
4. No iCloud, **Verificar**. Teste receber (de outra conta) e responder como `contato@flomo.com.br`, conferindo SPF, DKIM e DMARC.
5. A caixa pertence à conta Apple de quem a criou. Quem mais precisar ler o contato precisa de outro caminho (por exemplo, encaminhar uma cópia ou migrar para um serviço de encaminhamento, mudando só os MX).

### H.3 Depois

- DMARC começa em `p=none`; endurecer (`quarantine`, depois `reject`) só depois de acompanhar os relatórios.
- A Resend e o iCloud passam a ser operadores de dados: a política de privacidade deve citá-los (issue de textos legais).
- Troque `contactEmail` em `src/content/legal.ts` quando esta parte estiver pronta.

### H.4 Avisos por e-mail enviados pelo app (#783)

O app envia um e-mail único de aviso de lançamento a quem já tem conta (primeiro aviso: a biblioteca no perfil). O envio usa a API HTTP da Resend, com o mesmo domínio verificado em H.1, e sai de `Flomo <no-reply@flomo.com.br>` com resposta para `contato@flomo.com.br`.

1. Na Resend, crie uma chave **Sending access** só para o app (nome `flomo-app`, domínio `flomo.com.br`). Não reaproveite a chave do SMTP do Supabase.
2. Vercel, projeto `flomo`, só em **Production**, com **Sensitive**: `RESEND_API_KEY` (a chave `re_...`), `EMAIL_JOB_SECRET` e `EMAIL_UNSUBSCRIBE_SECRET` (dois valores longos e aleatórios, `openssl rand -hex 32`, diferentes entre si). Faça **Redeploy**. `EMAIL_FROM` só se o remetente mudar. Trocar o `EMAIL_UNSUBSCRIBE_SECRET` invalida os links de descadastro dos e-mails já enviados.
3. A migration 0085 precisa estar aplicada no banco de produção antes do envio (o merge em `main` aplica).
   O envio do dia a dia é em `/admin/acesso-antecipado`, seção **E-mails de aviso**, que mostra quantas contas faltam, envia um teste para a própria conta e envia a todos. Os passos 4 a 6 são a alternativa por linha de comando.

4. Ensaio, sem enviar nada (devolve quantas pessoas receberiam): `curl -X POST -H "Authorization: Bearer <EMAIL_JOB_SECRET>" "https://www.flomo.com.br/api/emails/aviso?aviso=biblioteca-no-perfil&ensaio=1"`.
5. Primeiro envio só para a própria conta (a conta precisa ter e-mail confirmado e data de nascimento de adulto): acrescente `&usuario=<uuid da conta>` e tire `ensaio=1`. Confira no Gmail (**Mostrar original**) SPF, DKIM e DMARC `PASS`, o visual claro e escuro e o link de descadastro.
6. Envio a todos: repita sem `usuario`. Cada chamada envia no máximo 50 pessoas, e a resposta traz `sent`, `failed` e `remaining`. Repita até `remaining` chegar a zero. Repetir nunca reenvia a quem já recebeu, e quem falhou volta a entrar na próxima chamada.
7. Quem pede para não receber (link do e-mail ou botão "cancelar inscrição" do app de e-mail) deixa de receber avisos por e-mail. Os e-mails da conta (confirmação, redefinição de senha) não são afetados.
8. Quem recebe: conta criada antes da data de corte do aviso, com e-mail confirmado, data de nascimento informada e 18 anos ou mais. Menores e quem não informou a data veem só o banner.
9. Operadores de dados: a Resend recebe o endereço de e-mail e o texto de cada envio. Confira que a política de privacidade cita a Resend (H.3).
10. **Aviso de funcionalidade (`feature` em `notices.ts`):** ao mudar para **Para todos** em `/admin/acesso-antecipado`, a tela pede confirmação, libera e envia o e-mail na sequência. Antes disso, use **Testar em mim** em **E-mails de aviso**. Se sobrar alguém (falha do provedor ou tela fechada no meio), o aviso continua na lista para **Enviar a todos**. Enviado a todos, sai da lista.
11. **E-mails de notificação (#828):** usam as mesmas variáveis e `CRON_SECRET`, sem passo manual. Saem logo após a ação e, o que sobrar, na rotina diária `/api/cron/enviar-emails` (12:00 UTC, no `vercel.json`). Sem `RESEND_API_KEY` e `EMAIL_UNSUBSCRIBE_SECRET` nada sai.

---

### H.5 Verificação anti-robô (Cloudflare Turnstile, #338)

O cadastro, a entrada com senha e a redefinição de senha mandam um token do Turnstile, e o **Supabase Auth** é quem o confere (a chave secreta fica só lá). Trocar senha, excluir a conta e apagar o histórico também pedem o token, porque conferem a senha. O login com Google não passa por isso.

A ordem importa: ligar no Supabase antes de o site mandar o token derruba toda entrada com senha.

1. No painel da Cloudflare, em **Turnstile**, crie um widget no modo **Managed** com os domínios `flomo.com.br` (vale também para o `www`) e o endereço `.vercel.app` de produção, sem curinga. Copie a chave do site e a chave secreta.
2. Na Vercel, cadastre `NEXT_PUBLIC_TURNSTILE_SITE_KEY` **só em Production** e faça **Redeploy** (variável `NEXT_PUBLIC_*` entra no build).
3. No site publicado, abra `/entrar` e confira no código da página que o campo `captchaToken` recebe um valor.
4. No Supabase `flomo-prod`, em **Authentication > Attack Protection**, ligue **Enable CAPTCHA protection**, escolha **Turnstile**, cole a chave secreta e salve.
5. Teste entrar com senha, criar uma conta e pedir a redefinição de senha.

Para desfazer, desligue a opção no Supabase: o efeito é imediato e não pede deploy.

O `flomo-dev`, o Supabase local e os previews ficam sem CAPTCHA.

## I. Manutenção do domínio (monitor, lembretes e DNSSEC)

**Objetivo:** saber quando o site sai do ar, não perder o domínio por esquecimento e registrar a decisão sobre DNSSEC. Tudo é feito à mão, em painéis de terceiros.

### I.1 Monitor de disponibilidade

1. Foi escolhido o **monitor de uptime do Sentry** (organização `flomo-uu`, o mesmo de B.2.1): o plano gratuito inclui 1 monitor, sem possibilidade de extras. O monitor `Flomo produção (www.flomo.com.br)` faz GET em `https://www.flomo.com.br/` a cada 5 minutos, com timeout de 10 s, e marca queda após 2 falhas seguidas. Se o plano mudar ou o Sentry sair, o UptimeRobot (plano gratuito, 50 monitores, checagem a cada 5 minutos; confira os termos de uso comercial) é a alternativa.
2. Confira em **Sentry > Alerts** que há uma regra de alerta por e-mail para problemas de uptime, e que o e-mail de notificação da conta do Sentry é `alertas@flomo.com.br` (caixa do iCloud+, parte H.2), lido todo dia. A home é pública e não exige login; não há endpoint de saúde dedicado.
3. A raiz `https://flomo.com.br/` (308 para o `www`) não tem monitor próprio, porque o plano gratuito permite só um.
4. **Teste o alerta**: pause o monitor ou aponte-o para uma URL que dê 404 e confira que o e-mail chega. Volte à URL correta.
5. O monitor só enxerga o site, e não o banco do `flomo-prod`. Erros do servidor continuam no Sentry (B.2.1).

### I.2 Vencimento e certificado

O Registro.br mostra a data de vencimento em **Meus domínios > flomo.com.br**. Registre-a abaixo e crie os lembretes no calendário (de preferência com alerta por e-mail também):

| Item                                    | Valor      |
| --------------------------------------- | ---------- |
| Vencimento do domínio                   | 2027-10-23 |
| Lembrete 1: 60 dias antes do vencimento | 2027-08-24 |
| Lembrete 2: 15 dias antes do vencimento | 2027-10-08 |

- A cobrança de renovação vai para o e-mail de contato da conta do Registro.br: confirme que ele é lido e que o cartão ou o boleto está em dia. Prefira renovar por vários anos de uma vez.
- Certificado HTTPS: a Vercel emite e renova sozinha enquanto o DNS apontar para ela (A e CNAME de G.1). Só precisa de ação se o DNS for alterado: depois de qualquer mudança em G.1, confira em **Vercel > Settings > Domains** que `www.flomo.com.br` está **Valid Configuration** e abra o site pelo navegador.
- Os registros de e-mail (H) também vivem nessa zona: ao mexer no DNS, não apague os TXT, MX e CNAME da Resend e do iCloud.

### I.3 Titularidade e acesso

Este repositório é público, então **não** registre aqui nome, CPF, e-mail pessoal nem telefone. O que vale registrar:

- O titular do domínio é a pessoa dona do projeto (Renato), no Registro.br; os dados ficam só na conta do Registro.br.
- Quem tem acesso técnico à conta: apenas o titular. Se alguém mais precisar, use o recurso de contato técnico do próprio Registro.br, e não compartilhe a senha.
- A conta do Registro.br deve ter senha forte no gerenciador de senhas e a verificação em duas etapas, se o painel oferecer. Anote no gerenciador a recuperação de acesso (e-mail da conta).

### I.4 DNSSEC

**Situação (2026-12-09):** no painel do Registro.br, com a zona hospedada por eles (modo avançado, "DNSSHIM"), **não existe opção para assinar a zona**. O único campo de DNSSEC (**+ DNSSEC**, em **Alterar servidores DNS**) serve para informar registros DS de um DNS hospedado em **outro** provedor, que seria quem assina a zona. Portanto o DNSSEC não pode ser ativado hoje sem mudar a hospedagem do DNS.

**Decisão: não ativar por enquanto.** O ganho é pequeno para o risco: mudar os servidores DNS exige recriar toda a zona (A e CNAME da Vercel, TXT de verificação do Google, MX e TXT do iCloud, DKIM e DMARC da Resend) e um erro derruba site, login e e-mail. Os servidores DNS da Vercel também não oferecem DNSSEC.

**Se for reavaliar no futuro:** escolha um provedor de DNS que assine a zona (por exemplo Cloudflare), recrie todos os registros da parte G e H antes de trocar os servidores, e só então publique o DS no Registro.br, com o monitor (I.1) ligado. Plano de volta: remover o DS e devolver os servidores ao Registro.br. Um DS errado derruba a resolução do domínio inteiro.

---

## J. Backup do banco de produção

O plano Free do Supabase não faz backup automático. O workflow **Backup (produção)** (`.github/workflows/backup-prod.yml`) copia o `flomo-prod` todo dia às 04:17 (Brasília), criptografa a cópia com [age](https://github.com/FiloSottile/age) e a envia a um bucket privado no Cloudflare R2 (#657). A chave que abre os arquivos não fica no GitHub nem na Cloudflare. **Sem ela, nenhum backup pode ser restaurado.**

### J.1 Configurar uma vez

**Chave de criptografia**, em um computador de confiança (no Windows, `winget install FiloSottile.age`, versão 1.3 ou mais nova):

1. Fora da pasta do repositório, rode `age-keygen -o flomo-backup.key`. O comando mostra a chave pública (`age1...`).
2. Guarde o conteúdo de `flomo-backup.key` no gerenciador de senhas e apague o arquivo.

**Cloudflare** (os nomes de menus podem mudar):

1. Na conta da Cloudflare, ative a verificação em duas etapas. Quem administra a conta consegue remover o bloqueio do bucket.
2. Em **R2**, ative o serviço e crie o bucket `flomo-backups`, classe **Standard**, sem acesso público.
3. Em **Settings** do bucket, **Bucket lock rules > Add rule**: sem prefixo, reter por **30 dias**. Enquanto a regra existir, os arquivos não podem ser apagados nem sobrescritos nesse prazo.
4. Em **Object lifecycle rules**, adicione uma regra para **excluir os objetos após 35 dias**. É o prazo citado em `/privacidade`: mudar um exige mudar o outro.
5. Em **R2 > API Tokens**, crie um token com permissão **Object Read & Write**, limitado a esse bucket. Não use permissão de administrador. Anote o **Access Key ID**, o **Secret Access Key** (só aparece uma vez) e o **Account ID**.

**GitHub**, no ambiente `supabase-prod` (A.4.1):

| Tipo     | Nome                   | Valor                      |
| -------- | ---------------------- | -------------------------- |
| Secret   | `R2_ACCOUNT_ID`        | Account ID da Cloudflare   |
| Secret   | `R2_ACCESS_KEY_ID`     | Access Key ID do token     |
| Secret   | `R2_SECRET_ACCESS_KEY` | Secret Access Key do token |
| Variable | `R2_BUCKET`            | `flomo-backups`            |
| Variable | `BACKUP_AGE_RECIPIENT` | chave pública (`age1...`)  |

O workflow usa o mesmo `DATABASE_URL_MIGRATIONS` e o mesmo `FLOMO_PROD_DB_REF` das migrations.

Depois, em **Actions > Backup (produção) > Run workflow**, rode uma vez, confira o arquivo no bucket e tente apagá-lo pelo painel: o bloqueio tem de recusar.

### J.2 O que fica guardado

- Entram os papéis, a estrutura, os dados (inclusive contas e senhas em hash), o histórico das migrations e os gatilhos do app em `auth.users`.
- Ficam de fora as sessões e os tokens de login e os **arquivos** do Storage (as fotos de perfil).
- Os logs do workflow são públicos e não mostram a saída das ferramentas. Para investigar uma falha, rode o comando que falhou em um computador de confiança.

### J.3 Acompanhar

- Falha do workflow gera e-mail do GitHub para quem acompanha o repositório: confira se as notificações de Actions estão ligadas.
- O workflow falha, depois de guardar o backup, quando o banco passa de 350 MB (70% dos 500 MB do plano Free).
- Com **Required reviewers** ligado no `supabase-prod`, cada execução fica esperando aprovação.
- O GitHub desliga workflows agendados de repositório público após 60 dias sem atividade: reative em **Actions**.

### J.4 Restaurar em um projeto novo

Precisa de `bash` (no Windows, o Git Bash), `psql`, `tar`, `age` 1.3 ou mais novo e a chave privada.

1. Baixe o arquivo mais recente pelo painel do R2.
2. Crie um projeto novo no Supabase (A.1 e A.2), sem rodar migrations.
3. Salve a chave privada em um arquivo temporário e rode, na pasta do repositório:

   ```bash
   read -rs DESTINO_DB_URL && export DESTINO_DB_URL   # cole a URL do Session pooler do projeto novo
   scripts/backup/restaurar.sh <arquivo>.tar.gz.age <chave>.key
   ```

4. Apague a chave temporária e o arquivo baixado.
5. Passos finais: defina a senha do `flomo_app` (A.3), troque as variáveis na Vercel (B.2) e o segredo no GitHub (A.4.1), configure o login (D.1) e refaça o deploy. Todos precisam entrar de novo.
6. **Contas excluídas depois da data do backup voltam com a restauração.** Exclua de novo as que tiverem sido pedidas nesse intervalo.

Para **testar** a restauração sem um projeto novo, use um banco local vazio (`npx supabase@latest init` em uma pasta temporária e `npx supabase@latest db start`, com Docker). Use a CLI mais recente: uma versão antiga cria o schema `auth` defasado em relação ao de produção e a restauração falha por coluna inexistente. Sem `psql` no computador, rode `restaurar.sh` em um container que tenha `psql` e `age`, apontando para `host.docker.internal:54322`. Não restaure dados de produção no `flomo-dev`, que é usado em desenvolvimento e previews. Apague o banco de teste em seguida (`supabase stop --no-backup`).

### J.5 Quando passar para o Supabase Pro

O Pro inclui backups diários. Passar quando ocorrer o primeiro destes casos: banco acima de 300 MB, usuários além dos de teste, ou antes de qualquer monetização.

---

## Armadilhas conhecidas

| Sintoma                                                                                                                     | Causa e solução                                                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `password authentication failed for user "postgres"` (ou `"flomo_app"`) nos logs, `/cadastro` com "A server error occurred" | Usuário sem o `.<ref>` (conexão direta) ou senha errada. Use a URL do **Transaction pooler**, com usuário `flomo_app.<ref>` e a senha definida em A.3, e refaça o Redeploy.         |
| `$env:DATABASE_URL_MIGRATIONS` vazio e migrations "aplicadas" que só mostram `already exists, skipping`                     | No plano B (A.4.3), a variável não foi definida e o `drizzle-kit` usou o `.env.local` (flomo-dev). Defina a variável e confira antes de rodar.                                      |
| Workflow **Migrations (produção)** falha com "Defina o segredo..." ou "não é a URL do Session pooler"                       | Falta o segredo ou a variável no ambiente `supabase-prod`, ou a URL é de outro projeto (A.4.1). Confira se `FLOMO_PROD_DB_REF` está em **Environment variables**, e não em secrets. |
| Workflow parado em **Waiting**                                                                                              | A trava de aprovação do `supabase-prod` está ligada: aprove (A.4.2) ou desligue em A.4.1.                                                                                           |
| Login em preview termina em `localhost:3000/?code=...` (`ERR_CONNECTION_REFUSED`)                                           | O padrão de preview no `flomo-dev` não casa com a URL de volta: confira o `**` no fim e o slug do time (D.2).                                                                       |
| Login volta para `/entrar?erro=google`                                                                                      | Redirect URL ausente no Supabase (D.1 e D.2), ou `NEXT_PUBLIC_SITE_URL` errada.                                                                                                     |
| Mudei `NEXT_PUBLIC_SITE_URL` e nada mudou                                                                                   | Variáveis `NEXT_PUBLIC_*` só valem após um novo build: faça **Redeploy**.                                                                                                           |
| Login funciona em produção e falha em previews                                                                              | Falta o padrão de previews no `flomo-dev` (D.2), falta o `**` no fim dele, ou o slug do time está errado.                                                                           |

## Depois do deploy

- Cada pessoa do time atualiza o próprio `.env.local` com `DATABASE_URL_TEST`, apontando para o `flomo-dev`. Sem ele, `pnpm test:integration` recusa rodar. Opcional: `FLOMO_PROD_DB_REF` com o ref do `flomo-prod`, como trava extra.
- Tratar os alertas do Dependabot da `main` antes de divulgar a URL.
- Trocar `contactEmail` em `src/content/legal.ts` quando houver e-mail do projeto no domínio (G.6).
- Mudar para outro host ou serviço: ver `docs/troca-de-ferramentas.md`.

## CPU de função da importação (#656)

A Vercel Hobby dá 4 h de CPU ativa por mês; o consumo é conferido à mão em vercel.com/flomo/~/usage (alertas só existem no Pro), toda semana e depois de importações grandes. Passou de 3 h dentro do ciclo de 30 dias: trocar para o Pro.

Invocações por importação (lotes de 100 itens): `3 × ceil(N / 100) + 2` (casar, prévia e enviar as partes à fila, mais abrir e fechar o envio), fora as consultas de andamento e as pendências resolvidas à mão. Exemplo: 20 mil episódios = cerca de 600 invocações. A gravação roda no servidor, em execuções de até 180 s encadeadas pela rota `/api/cron/continuar-importacoes` (#580). O que reduz o custo:

- O navegador agrupa os itens da mesma série no mesmo lote (`groupBySeries`), então cada série é consultada e preparada uma vez por lote, e não em todo lote em que aparece. Em teste com 3 séries intercaladas, as séries por lote caem de 36 para 12.
- Teto por pessoa: 5 importações novas em 24 horas (`IMPORT_DAILY_BATCH_LIMIT`), com mensagem clara ao atingir.
- A consulta de andamento começa em 5 s, se espaça até 30 s e para com a aba escondida. Num envio de 5 minutos com a aba aberta, cai de cerca de 60 consultas para cerca de 13.

Medição em produção, de 12 a 29/12/2026 (`import_metrics`, só totais), com a gravação ainda feita com a tela aberta:

| Ação    | Chamadas | Itens  | CPU total | CPU por item |
| ------- | -------- | ------ | --------- | ------------ |
| match   | 100      | 9.681  | 13,2 s    | 1,36 ms      |
| preview | 119      | 11.581 | 4,7 s     | 0,41 ms      |
| apply   | 144      | 13.920 | 44,0 s    | 3,16 ms      |

São cerca de 4,9 ms de CPU por item: uma importação de 20 mil itens gasta perto de 100 s, menos de 1% das 4 h do mês. O número não inclui o proxy, o envio das partes à fila, o fechamento nem as pendências, e não há medição anterior às otimizações para comparar.

Medição automática: cada chamada de importação (`match`, `preview`, `apply`) grava uma linha em `import_metrics` (ação, itens, CPU em ms, tempo em ms; sem dado do arquivo, apagada com a conta). CPU por item = `sum(cpu_ms) / sum(items)` por ação. Chamadas simultâneas na mesma instância somam CPU, então vale a média de muitas chamadas. Quem administra lê pela conexão de administração do banco (o app só insere).
