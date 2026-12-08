# Cache no navegador dos dados do catálogo (análise)

Pergunta: vale copiar o que o Bingers faz na primeira visita (baixar tudo, mostrar progresso e guardar no navegador) de um jeito adaptado ao Flomo, em que títulos, pôsteres e detalhes seriam salvos no navegador (IndexedDB, Cache API, service worker) na primeira vez em que são pedidos, para não serem baixados de novo?

Só análise: nenhum código do app foi alterado.

## Conclusão

**Não vale construir agora.** O ganho percebido é pequeno, porque o Flomo já tem quatro camadas de cache e as imagens já ficam no cache HTTP do navegador. O custo é alto: invalidação, vários aparelhos, privacidade, Safari, deploys na Vercel e termos do TMDB. Recomendação: não criar cache próprio (IndexedDB ou service worker), fazer só dois ajustes baratos de cabeçalho e ajuste fino do cache de telas (escopo mínimo, abaixo), e reavaliar quando houver app mobile ou requisito de uso offline.

## O que já é cacheado hoje

| Camada | Onde | Prazo | Referência |
| --- | --- | --- | --- |
| Banco (catálogo vindo do TMDB) | Postgres/Supabase | busca 1 dia; série em exibição 1 dia; encerrada ou filme lançado 30 dias; filme a lançar 2 dias; prateleiras 6 h; Descobrir 6 h (15 min nas páginas fundas) | `src/domain/catalog/freshness.ts` |
| Memória do Next (`use cache`) | servidor | `hours` | `src/app/_catalog/cached-title.ts`, `cached-shelf.ts` |
| CDN/cabeçalho da Vercel | borda | sugestões da busca: `s-maxage=86400, stale-while-revalidate=86400` | `src/app/api/sugestoes/route.ts` |
| Cache de telas do Next no navegador | navegador | `staleTimes.dynamic = 30` s, invalidado por `revalidatePath` nas ações que gravam | `next.config.ts` |
| Imagens | navegador | pôsteres vão direto do CDN do TMDB (`<Image unoptimized>`), que responde `cache-control: public, max-age=31919000` (cerca de 1 ano) | `src/components/catalog/poster.tsx`, `src/infra/catalog/tmdb/images.ts` |

Pontos importantes:

- **Imagens não passam pela Vercel.** Hoje não gastam CPU, banda nem deploys do Flomo. O navegador já guarda cada pôster pelo cache HTTP padrão, por cerca de um ano. Guardar de novo em IndexedDB ou Cache API não acrescenta nada.
- **O catálogo é público e compartilhado**: a primeira pessoa a pedir um título paga a ida ao TMDB; as demais leem do banco ou da memória. O cache de servidor serve todos os usuários, o do navegador serviria um por vez.
- **O que é caro e por usuário** (biblioteca, Seguintes, progresso, importação) não é catálogo e não deve ir para um cache de longa duração no navegador (dado sensível a mudanças feitas em outro aparelho).

## Por que o Bingers faz isso e o Flomo não precisa

O Bingers é um app que guarda a biblioteca no aparelho (local first): na primeira abertura baixa os detalhes de todas as séries para funcionar sem rede. O Flomo é o oposto: a fonte da verdade é o servidor com conta, as páginas são renderizadas no servidor (Server Components, cache components, prefetch parcial) e o usuário nunca precisa do catálogo inteiro. Uma tela "Preparando sua biblioteca" só faria sentido se o Flomo passasse a funcionar offline.

## Análise por tema

### O que cachear: dados ou imagens
- **Imagens:** já resolvido pelo navegador (item acima). Não fazer cópia própria.
- **Dados de catálogo (título, sinopse, elenco):** chegam como HTML/RSC já pronto pelo servidor, não como JSON que o cliente guarda. Para ter algo em IndexedDB seria preciso criar API JSON, camada de leitura no cliente e telas que renderizem a partir dela. É reescrever o modelo de dados do front, não um ajuste.
- **Sugestões da busca:** única parte que já é JSON de API; já tem cache na CDN por 1 dia. O navegador pode ajudar com um `max-age` curto (ver escopo mínimo).

### Onde guardar (se um dia for feito)
- HTTP cache: grátis, automático, ideal para imagens e JSON público.
- Cache API/service worker: controla requisições, mas traz o maior risco de manutenção (ver deploys).
- IndexedDB: serve para dado estruturado e offline; exige esquema, versões e migração do próprio cache.
- localStorage: só para valores pequenos (já usado para tema e "novidade vista"), síncrono e sem estrutura.

### Invalidação e dado desatualizado
Títulos mudam (sinopse, nota, status) e séries em exibição ganham episódios. O servidor já resolve isso com prazos por tipo e atualização em segundo plano. Um cache no navegador seria uma segunda camada com prazo próprio, somando atrasos (pior caso: soma dos prazos) e sem como o servidor avisar o aparelho. Hoje o `revalidatePath` invalida o cache de telas na hora após uma ação do usuário; um IndexedDB não receberia esse aviso, a menos que se criasse um mecanismo de versão ou de eventos.

### Consistência com várias abas e aparelhos
Dado do catálogo é igual para todos, então o risco é só ficar velho. Mas qualquer dado com estado do usuário (assistido, nota, lista) mudado em outro aparelho ficaria errado até expirar. Várias abas precisam de coordenação (BroadcastChannel ou eventos de armazenamento) para não sobrescrever uns aos outros.

### Impacto em CPU, banda e deploys na Vercel
- Imagens: nenhum (não passam pela Vercel).
- Dados: um cache no navegador pouparia renderizações de servidor, mas só nas visitas repetidas do mesmo aparelho, e o cache de servidor já faz as leituras serem baratas. O ganho de CPU ativa é pequeno; a importação (#656, #580) é o consumo grande e não depende do catálogo no navegador.
- **Deploys:** service worker que guarda HTML/JS gera "skew" (casca antiga com JS novo) a cada deploy; seria preciso versionar e limpar. Isso aumenta o custo de cada deploy, justamente o recurso limitado na Hobby (100 por dia e por hora).
- A leitura que o Flomo mais gasta (renderização dinâmica e importação) continuaria igual; o gargalo da Vercel não se resolve com cache de catálogo no cliente.

### Limites de armazenamento e navegadores
- Safari/iOS é o mais restritivo: pode apagar dados de sites sem uso recente (regra de cerca de 7 dias sem interação para armazenamento criado por script) e tem cotas menores; no iOS, fora da tela de início o comportamento é mais agressivo. Não se pode contar com o cache existir na próxima abertura, então o app teria que funcionar sem ele de qualquer forma (o cache vira só um "bônus" e a complexidade fica).
- Chrome/Firefox: cota grande, mas o navegador pode despejar sob pressão de espaço; `navigator.storage.persist()` só ajuda em alguns casos.
- Guardar dezenas de milhares de títulos e imagens (o modelo do Bingers) pesa em aparelhos fracos.

### Privacidade
- Catálogo é público, mas qualquer cache que misture dado do usuário (biblioteca, histórico, busca recente) num aparelho compartilhado é problema. Exigiria: chave por usuário, limpeza total no logout e na troca de conta, e aviso na política de privacidade. Hoje o Flomo não deixa dado de usuário no navegador além de preferências de tela (tema e vidro da navegação).
- Cache de página com dado de usuário em service worker também colide com o login (sessão expirada servindo tela antiga).

### Termos do TMDB
- O projeto já trabalha com limite de **6 meses** de cache por dado do TMDB (`docs/THIRD_PARTY.md`, `src/domain/catalog/freshness.ts`), e todos os prazos do servidor ficam bem abaixo disso.
- **Não consegui ler o texto oficial** dos Termos nesta sessão (o domínio themoviedb.org não é alcançável pela rede da sessão); o limite de 6 meses vem de fontes secundárias e de uma nota interna, e um post do fórum do TMDB fala em "períodos razoáveis". Antes de qualquer cache durável no cliente, confirmar o texto oficial (cláusulas de cache, imagens e atribuição) e registrar a conclusão em `docs/THIRD_PARTY.md`.
- Um cache no navegador seria uma cópia fora do nosso controle; precisaria de prazo de expiração verificado no cliente (bem abaixo de 6 meses, na prática dias) e de limpeza. Copiar pôsteres para IndexedDB ou para o nosso armazenamento é mais delicado do que deixar o CDN do TMDB servi-los (uso normal, que é o que fazemos hoje), então não recomendo.
- Atribuição (aviso e logo, JustWatch para "onde assistir") vale igual em qualquer tela servida do cache.

### Futuro app mobile
Um app React Native tem armazenamento próprio (SQLite, MMKV) e outra relação com offline; ali um cache local de biblioteca e catálogo faz sentido e deve ser desenhado junto com o app. Construir agora um cache de IndexedDB no web não é reaproveitado no mobile. Melhor: manter a camada de leitura atrás de contratos (`src/contracts/`, já independente de plataforma) e decidir o cache local do mobile quando ele existir.

### Complexidade e manutenção
Esquema versionado do cache, limpeza por prazo, logout, várias abas, Safari, testes em navegador real (E2E só roda na CI) e um segundo caminho de leitura em cada tela. É manutenção contínua para um projeto de uma pessoa só, sem requisito de offline.

## Ganho percebido x custo

| | Ganho | Custo |
| --- | --- | --- |
| Pôsteres em cache próprio | nenhum (cache HTTP de cerca de 1 ano já existe) | médio, risco com Termos |
| Detalhes de título em IndexedDB | pequeno (servidor já responde rápido; abrir de novo já é cacheado 30 s no navegador e por horas no servidor) | alto |
| Tela "Preparando sua biblioteca" | só faz sentido com uso offline | muito alto |
| Service worker | possível uso offline e abertura instantânea | alto (deploys, skew, login) |

## Alternativas mais simples

1. **Cabeçalhos `Cache-Control`:** a rota de sugestões já usa `s-maxage` na CDN; falta um `max-age` curto para o próprio navegador reutilizar sem ir à rede.
2. **`staleTimes` do Next:** hoje 30 s para telas dinâmicas. Subir um pouco (por exemplo 60 s a 120 s) para telas só de catálogo, avaliando o risco de dado do usuário velho, já que as ações chamam `revalidatePath`.
3. **Prefetch:** já existe prefetch parcial; verificar se os cartões de pôster nas listas fazem prefetch do título (barato e dá a sensação de abertura imediata).
4. **ISR/tags de cache:** `use cache` com `cacheTag` permitiria invalidar título ou prateleira por evento (ex.: quando o provedor atualiza), em vez de só por prazo; útil se os prazos de horas incomodarem.
5. **SWR/React Query:** só se algum bloco passar a ser carregado pelo cliente (por exemplo, a busca instantânea); não vale adicionar biblioteca só para isso.
6. **Medir antes:** olhar tempo de resposta real das telas de título e prateleira (Server-Timing, Vercel Speed Insights/Observability) para ver se existe um problema que cache no cliente resolveria.

## Recomendação e escopo mínimo

1. **Decisão:** não construir cache durável no navegador (IndexedDB, Cache API, service worker) nem tela de preparação agora.
2. **Fazer (barato, opcional, uma PR pequena):** `max-age` curto (por exemplo 5 min, `private` ou público conforme a rota) em `/api/sugestoes`; avaliar `staleTimes.dynamic` maior para telas só de catálogo; conferir prefetch dos cartões de pôster.
3. **Antes de qualquer cache durável:** ler o texto oficial dos Termos do TMDB e registrar em `docs/THIRD_PARTY.md`.
4. **Reavaliar quando:** (a) houver requisito de uso offline; (b) começar o app mobile (cache local nativo); (c) as medições mostrarem abertura de título lenta mesmo com os caches atuais.
