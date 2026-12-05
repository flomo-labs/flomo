# Design system do Flomo

Referência de tokens, componentes e padrões de tela do Flomo. Fonte dos tokens: `src/app/globals.css`. Desenho aprovado dos componentes compartilhados: `design/1.8-opcoes/componentes/pr3-componentes.png` (fica no Project, não no repo).

**Regra de ouro:** ajustes visuais específicos feitos no código fazem parte do padrão, não são desvios. Ao padronizar, inventarie primeiro, preserve o que foi ajustado de propósito e atualize estes arquivos. Mudou um token, componente ou padrão? Atualize no mesmo PR, só o trecho que mudou.

**Camadas:** tokens em `globals.css` → primitivos shadcn em `src/components/ui/` → componentes do projeto em `src/components/` (por domínio: `catalog/`, `shell/`, `landing/`) → telas em `src/app/`. Nada de cor, raio ou largura fixos em tela: use o token. Trocar de direção visual depois mexe só nos tokens e nos primitivos.

## Onde está cada coisa

| Arquivo | Conteúdo |
|---|---|
| `docs/design-system.md` (este) | princípios, fundamentos (temas, marca, cor, tipografia, forma, movimento, ícones, estados, voz do texto), decisões em aberto e convenções |
| [`docs/design-system/componentes.md`](design-system/componentes.md) | primitivos (`ui/`) e componentes compartilhados, um por seção |
| [`docs/design-system/padroes-de-tela.md`](design-system/padroes-de-tela.md) | padrões de tela, feedback de ação e carregamento |

## Como ler o estado de cada regra

Durante a Fase 0 do design system convivem o que já está no código e o que foi decidido e ainda não foi implementado. Cada regra declara em qual caso está:

- **Padrão**: já vale no código; novas telas e componentes seguem.
- **Em transição (#N)**: decidido, ainda não está no código; a issue citada entrega. Enquanto isso, o código segue o que está descrito como "Hoje". Não antecipe em tela nova sem passar pela issue.
- **Em aberto**: sem decisão; ver "Decisões em aberto".

Os valores novos de token (cores, tamanhos, raios, tempos) não ficam aqui: entram em `globals.css` e neste documento pelas issues #462 (cor) e #463 (forma, tipografia e movimento). Aqui ficam o papel de cada token e a regra de uso.

## Índice

1. Princípios
2. Fundamentos: temas, marca, cor, tipografia, espaçamento, raios, profundidade, layout, movimento, ícones, estados, voz do texto, acessibilidade
3. Decisões em aberto
4. Convenções
5. Componentes (`design-system/componentes.md`) e padrões de tela (`design-system/padroes-de-tela.md`)

## 1. Princípios

Estado: **Padrão** como direção; a aplicação nos tokens e componentes está **em transição** (#462, #463 e as issues de componentes que virão depois).

- **Personalidade:** calma e polida, pôster como protagonista, uma única cor de marca (magenta/rosa). Referência de método: HIG da Apple (detalhe, clareza, hierarquia sem caixas). Não copiar o desenho de nenhum concorrente.
- **Hierarquia por espaço, peso e tamanho**, não por bordas.
- **Superfícies preenchidas em camadas** (fundo, superfície, superfície elevada), levemente quentes; borda só onde ela tem função (campo, botão `outline`, estado vazio tracejado).
- **Cor com significado:** magenta = marca e ação; verde = concluído/visto; vermelho = erro e ação destrutiva. Nunca decorativa.
- **Cantos concêntricos e poucas formas:** o raio de um elemento dentro de outro é o raio externo menos o espaço entre eles.
- **Movimento curto e responsivo**, no estilo iOS; respeita "reduzir movimento".
- **Mesmo desenho em celular, desktop e app nativo:** mesmas abas (Seguintes, Descobrir, Biblioteca, Perfil), mesma ordem, mesmo lugar.
- **Dois temas desde a base:** todo componente funciona no escuro e no claro.
- **Evitar:** cartão com borda em tudo, cinza neutro puro, tamanhos diferentes para o mesmo papel, emoji como ornamento, gradiente decorativo, texto sem uma voz única.

## 2. Fundamentos

### Temas
- **Hoje (Padrão):** tema único **escuro** (`<html class="dark">`). O tema claro existe nos tokens do shadcn mas não é usado. Estilo shadcn `base-nova`, base `neutral`.
- **Em transição (#462, entrega também a #202):** dois temas desde a base. Regras que valem a partir dela:
  - Todo token de cor tem um par claro; só os tokens mudam entre temas.
  - Nenhum componente usa cor fixa nem classe `dark:` solta (as exceções são as marcas de terceiros, como o `GoogleButton`, e a imagem de preview).
  - O claro segue o HIG: fundo cinza quente e cartões brancos (a superfície "sobe" em vez de escurecer). A elevação por sombra volta a ter função no claro; no escuro ela vem da cor da superfície.
  - Escolha do usuário em Configurações: **Claro, Escuro ou Automático**, com Automático (seguir o sistema) como padrão.
  - Pôsteres e fotos não mudam entre temas; muda a moldura.
  - Gráficos e marcas de progresso usam os tokens de acento e de sucesso, nunca cor fixa.
  - Contraste conferido nos dois temas: texto 4,5:1 ou mais; borda de campo e ícone de controle 3:1 ou mais; texto sobre o preenchimento de acento 5:1 ou mais.
- **Acento:** magenta (matiz ~4 em oklch). A variante **G** é a pré-selecionada para a #462; pode mudar antes de a issue fechar (ver "Decisões em aberto").

### Marca

- Ícone do app (**provisório**, até termos um desenhado pela dupla): símbolo de "próximo" dos players (play + barra), mantido do ícone anterior; a ideia ⏩ (dois triângulos) fica guardada como alternativa. **Modo claro** (`prefers-color-scheme: light`): tile em degradê framboesa (`#E8478A` → `#C2185B` → `#8A0F46`, diagonal) com glifo branco, `public/icon-claro.svg`. **Modo escuro**: tile `#0A0A0A` liso com o glifo em um único degradê framboesa (`#FF7AB3` → `#E0246F` → `#B0105A`; o glifo é máscara pintada por um só `linearGradient`, nunca um degradê por forma), `public/icon-escuro.svg`. Os dois são ligados por `metadata.icons` com `media` em `src/app/layout.tsx` (cantos `rx="7"` em 32). Reserva na versão clara, em `src/app/`: `favicon.ico` (16, 32 e 48 px, navegadores antigos) e `apple-icon.png` (180 px, quadrado cheio: o iOS arredonda sozinho). Trocar o ícone = trocar os quatro arquivos. Fonte das variantes: opções F1 e G1 da exploração de logo (só mudaram as cores: antes, plano em `#A3004C`).
- **Imagem de preview ao compartilhar** (#241): `public/og-flomo.png`, 1200x630 (abaixo de 8 MB), fundo `#0A0A0A` liso, símbolo do ícone escuro (play + barra, degradê framboesa) e "Flomo" em Inter Bold branco, centrados, sem slogan; imagem única (previews não seguem o tema). Provisória como o ícone: trocar o arquivo basta. Declarada em `openGraph`/`twitter` por `sharePreview` (`src/lib/share-preview.ts`), com `metadataBase` (`NEXT_PUBLIC_SITE_URL`; em preview da Vercel, o endereço do deploy) para a URL sair absoluta. Todas as páginas herdam a imagem da marca (`twitter:card` `summary_large_image`); a página do título usa o próprio pôster (TMDB `w780`, `twitter:card` `summary`) e, sem pôster, volta à marca. O Next não mescla `openGraph` campo a campo: página que define o seu deve chamar `sharePreview` de novo. Cache dos apps: para forçar a atualização, usar o Depurador de Compartilhamento do Facebook ("Scrape Again"); Instagram e WhatsApp seguem o mesmo cache e podem demorar a trocar.

### Cor (tokens semânticos; usar `bg-*`, `text-*`, `border-*`)

| Token | Escuro | Uso |
|---|---|---|
| `background` / `foreground` | `0.145` / `0.985` | página / texto |
| `card`, `popover` | `0.205` | cartões, menus, diálogos |
| `primary` | `oklch(0.459 0.187 3.815)` | botão principal, estrela da nota, badge "planejado" |
| `secondary` | `0.274` | botão secundário |
| `muted` / `muted-foreground` | `0.269` / `0.708` | trilhas, esqueletos, texto de apoio |
| `accent` | `0.269` | hover de item de menu |
| `destructive` | `oklch(0.704 0.191 22)` | erro, ação destrutiva (sempre em fundo translúcido 10–20%) |
| `success` / `success-foreground` | `oklch(0.52 0.14 150)` / `0.985` | sucesso: fundo do aviso de "salvo" (`Toaster`); verde escuro o bastante para texto branco |
| `border` | branco 10% | bordas |
| `input` | branco 15% | borda de campo; fundo de campo = `input/30` |
| `ring` | `0.556` | foco (anel 3px a 50%) |
| `sidebar-primary` | `oklch(0.656 0.241 354)` | **item ativo da navegação** (texto) e fundo a 15% (pílula) |
| `rank-from` / `rank-to` | `oklch(0.85 0.12 3.8)` / `oklch(0.62 0.22 3.8)` | degradê do número do ranking |
| `tmdb` | `#01b4e4` | só o nome do TMDB na atribuição |
| `chart-1..5` | escala de magenta | reservado (estatísticas) |

Padrões de uso de cor:
- Item ativo = **magenta translúcido** (`bg-sidebar-primary/15 text-sidebar-primary`), nunca o roxo do Esboço.
- Etiqueta de episódio (`T2:E4`) = `bg-primary/25 text-primary-foreground`, pílula.
- Texto de apoio = `text-muted-foreground`. Estrelas vazias = `text-muted-foreground/30`.
- Sobre pôster, texto sempre branco sobre degradê preto (`from-black/85 via-black/50 to-transparent`).

**Em transição (#462).** O desenho das cores muda de papéis, sem mudar a regra de usar só tokens:

| Token | Papel | Hoje |
|---|---|---|
| `background`, `surface`, `surface-raised` | três camadas de fundo: página, cartão/bloco preenchido, item selecionado/aba ativa | `background`, `card`/`popover`, `muted` |
| `accent` | **preenchimento** de marca: botão principal, barra de progresso, segmento ativo (texto branco por cima) | `primary` |
| `accent-text` | marca **como texto ou ícone**: item ativo, "ver mais", link | `sidebar-primary` (e `primary` em alguns textos, com contraste insuficiente) |
| `success-text` | "Visto", concluído, variação positiva (texto e ícone) | sem token; `success` é só preenchimento |
| `field-border` | borda de campo, com contraste de controle (3:1) | `input` |
| `shadow-card` | uma única sombra suave, só onde há elevação real (barra flutuante, folha, menu) | sombras avulsas |
| escala de opacidade | hover, selecionado e preenchimento sutil com três passos fixos | cerca de 20 opacidades soltas |

Regras da transição: `primary` não é mais usado como cor de texto; os `sidebar-*` e `chart-*` que nenhum código usa saem (`sidebar-primary` está em uso e é substituído por `accent-text`); `rank-from`/`rank-to` passam a derivar de `accent-text` e `accent`; gráficos e progresso usam `accent` e `success-text`. Os valores de cada token nos dois temas ficam na #462.


### Tipografia (papéis)
Fonte: **Inter** (`--font-sans`, também `--font-heading`); mono: Geist Mono (`--font-mono`). O nome da fonte da marca ainda não foi escolhido (ver "Decisões em aberto").

| Papel | Estado | Uso |
|---|---|---|
| `page-title` | Padrão (24px celular / 30px desktop, 700) | **único** título de página (`h1`). Em transição (#463): as telas que usam `text-2xl font-bold` migram para ele |
| `section-title` / `section-title-lg` | Padrão (20px 600 / 24px 700) | título de seção; `lg` em telas só de listas, como o Descobrir |
| corpo (`text-sm`, 14px) | Padrão | padrão da interface; `text-base` só em campos (evita zoom no iOS; `md:text-sm`) |
| `text-xs` (12px) | Padrão | etiquetas e metadados |
| título de cartão | Padrão | `text-sm font-medium leading-tight line-clamp-2` |
| `display` | Em transição (#463) | números de destaque (estatísticas), com algarismos tabulares |
| `body-lg` | Em transição (#463) | texto de leitura um passo acima do corpo |
| `label-caps` | Em transição (#463) | rótulos de métrica em caixa alta |

Regra: em tela não entra `text-[...]`; se o papel não existe, ele nasce aqui antes. Hoje há `text-[...]` soltos; a #463 os migra ou justifica. Logo: `text-lg font-bold`, com a tag "beta" ao lado (`Badge variant="outline"` em `text-muted-foreground`, `gap-1.5`, fora do link; #232). Rótulo da barra inferior: `0.625rem`.

### Espaçamento
Escala Tailwind (4px). Mais usados: `gap-2` (8), `gap-3` (12), `gap-1`, `gap-4`, `gap-6` (entre blocos da página); entre seções de listas do Descobrir, `gap-10` (celular) / `gap-12` (`md+`). Grades de pôster: `gap-3`. Sem espaçamentos arbitrários.

### Raios
Base `--radius: 0.875rem` (14px). Escala shadcn: `sm` 0.6×, `md` 0.8×, `lg` 1×, `xl` 1.4×, `2xl` 1.8×, `4xl` 2.6×.
Tokens do app: `rounded-poster` (12px, pôsteres) e `rounded-card` (16px, cartões e linhas). Campos `rounded-lg`, exceto os de **busca** (cabeçalho e `SearchForm` do celular), que são `rounded-full`; botões `rounded-full` (padrão do `Button`); diálogos `rounded-xl`; **filtros, abas e etiquetas `rounded-full`**; bottom sheet `rounded-t-2xl`. **Raios concêntricos:** o raio de um elemento dentro de outro = raio externo − espaço entre eles (ex.: chuvisco da `EmptyTv`: borda 8, traço 3, folga 2,5 → tela 4).

**Em transição (#463):** escala de raios com nome (pílula para botões, filtros, busca e abas; campo; cartão; pôster; folha de baixo) e o fim dos `rounded-[...]` soltos. O `rounded-card` passa de 16px para o valor da #463.

### Profundidade
Quase sem sombra: profundidade vem de borda (`border-border`) e `ring-1 ring-foreground/10` (diálogo). Exceções: aba ativa `shadow-sm`; menu "···" da landing com sombra forte própria (`.landing-menu`). Overlay de diálogo: `bg-black/10` + `backdrop-blur-xs`.

**Em transição (#462, #463):** sem borda em cartões; a separação vem da cor da superfície (e, no tema claro, de `shadow-card`). Borda fica para campo, botão `outline`, estado vazio tracejado e divisor fino de lista. Elevação em três níveis (0 padrão; 1 barra flutuante e folhas; 2 avisos) e camadas de z-index nomeadas (sticky, navegação, sobreposições, avisos) em lugar de números soltos.

### Layout
- `page-container`: coluna centrada, máx. `--container-page` (**60rem**), margem lateral 16px (celular) e 32px (≥768px). Textos longos: `max-w-reading` (**48rem**).
- Breakpoints: `sm` 640, `md` 768 (corte celular/desktop do shell).
- Cabeçalho: `h-16`, borda inferior. Barra inferior do celular: `h-16` + `safe-area-inset-bottom`, só logado, com quatro itens (Seguintes, Descobrir, Biblioteca, Perfil; ícone preenchido e rótulo `0.625rem` no ativo, cabe em 320px; #253); o `body` reserva o espaço (`[data-bottom-nav]`).
- Alvos de toque: com `pointer-coarse`, botões, abas e ícones sobem para **44px** (`h-11`/`size-11`); abas, 50px de lista.
- Celular deitado/entalhe: `viewport-fit=cover` + `page-container` com `padding-left/right: max(margem, env(safe-area-inset-*))`. Altura de camadas sobrepostas em `dvh`, nunca `vh`.

**Em transição (#463):** controles em quatro tamanhos (compacto, padrão, principal e toque; o padrão passa de 32px para 36px e os principais para 40px, mantendo 44px no toque), página de desktop mais larga (hoje 60rem) com mais pôsteres por prateleira, e a barra inferior do celular evoluindo para a navegação flutuante (fase de navegação, fora da Fase 0).

### Movimento
- Movimento: respeitar `prefers-reduced-motion` (onda dos pôsteres da landing e chuvisco da TV vazia param). Regra global em `globals.css`: com "reduzir movimento", toda animação e transição (diálogos, menus, dicas, hover) vira instantânea; não precisa de `motion-safe:` em componente novo.
- **Em transição (#463):** três durações (rápida, base e lenta), uma curva padrão responsiva no estilo iOS e uma mola leve só em toque e confirmação (por exemplo, marcar como visto). Hoje as animações usam os valores do `tw-animate-css` e as durações escritas nas próprias classes (documentadas em cada componente).

### Ícones
- **Padrão:** Ionicons v8 copiados como dados no componente `Icon` (`src/components/icon.tsx`); tamanho por `size-*`. Não importar outra biblioteca de ícones em tela (o `Spinner` é um SVG próprio porque o Ionicons não tem um arco de carregamento).
- **Traço regular** (contorno) como estilo-base; a versão preenchida (`filled`) é só para o item ativo (navegação) e estados marcados (check de visto, coração curtido).
- Ícone sem texto leva rótulo acessível (`aria-label` ou `sr-only`). Ícone decorativo leva `aria-hidden`.
- Abas (Seguintes: círculo com play; Descobrir: lupa no celular e bússola no desktop; Biblioteca: marcador; Perfil: pessoa em círculo): **Em transição**, junto com a navegação flutuante. Hoje a barra usa os ícones atuais do `BottomNav`.
- Emoji não é ícone nem ornamento. Só entra, no futuro, na escolha de reação do episódio.

### Estados dos componentes
Todo componente interativo cobre os estados abaixo, no escuro e no claro:

| Estado | Regra |
|---|---|
| Normal | o desenho de referência da seção do componente |
| Hover | só em ponteiro (`hover:`); cursor de mão global; na transição, passo fixo da escala de opacidade |
| Foco | anel visível (`ring`) em todo elemento focável; nunca removido sem substituto |
| Pressionado | resposta curta de movimento (ver "Movimento"); no toque não depende de hover |
| Desativado | `disabled` ou `aria-disabled="true"`; sem cursor de mão; quando a razão não é óbvia, explicar (tooltip ou texto de apoio) |
| Erro | `aria-invalid` no campo e mensagem `role="alert"` `text-sm text-destructive` perto do campo; mensagem de bloco no próprio bloco |
| Carregando | esqueleto do bloco dentro de `LoadingRegion`, ou botão com texto curto ("Salvando...") e o mesmo tamanho; ver "Carregamento" em `padroes-de-tela.md` |
| Vazio | `EmptyState` (forma final em aberto) com texto que diz o que fazer |

### Voz do texto
Estado: **Padrão** (já praticado; vale para texto novo).
- Português do Brasil, tratamento **"você"**, frases curtas e diretas.
- Rótulo de ação em verbo no infinitivo ("Salvar", "Vincular Google", "Marcar").
- Filtro de tipo na ordem Tudo, Séries, Filmes ("Tudo", não "Todos" nem "Ambos").
- O identificador público é "nome de usuário" ou "handle". O "@" antes do handle segue como já aparece nos componentes de pessoa e no endereço do perfil.
- Erro diz o que houve e o que fazer, sem culpar e sem exclamação. Mensagens de conta não revelam se um e-mail já tem cadastro.
- Sem emoji como ornamento (ver "Ícones").
- Texto de interface vem do `next-intl`; texto fixo em página é dívida a tratar à parte.
- Produto, UI, docs e commits dizem só "Flomo" (ADR-002).

### Acessibilidade
Foco visível (ring), `aria-current` no item ativo, `sr-only` em ícones sem texto, alvos de 44px no toque, `prefers-reduced-motion` respeitado e contraste conferido nos dois temas (ver "Temas").

## 3. Decisões em aberto

| Tema | Situação |
|---|---|
| Acento | variante **G** pré-selecionada; as variantes B e F continuam à mão e a escolha final acontece antes de a #462 fechar. O G pode pedir ajuste fino no texto de acento do tema claro |
| Tema claro | o claro quente (fundo cinza, cartões brancos) precisa ser validado em telas reais antes de fechar a #462 |
| Estado vazio | preenchido ou tracejado (hoje tracejado) |
| Fonte e nome do logo | a fonte do nome ainda não foi escolhida; trava só as issues que dependem dela |
| Reação com emoji no episódio | conjunto de emojis e lugar; só quando a funcionalidade existir |
| Barra de navegação de vidro | começa na versão translúcida sem desfoque; o vidro só entra se medido em aparelho fraco, nos dois temas |
| Estatísticas e bloco "A seguir" do episódio | estrutura a validar com usuários |

## 4. Convenções
- Reutilizar antes de criar (AGENTS.md, "UI componentization"): shadcn, depois `src/components/`. Um componente por arquivo, agrupado por domínio.
- Só vira componente o que aparece em 2+ telas.
- Cursor de mão é global (`globals.css`): botões, abas, itens de menu/opção, checkbox/radio/switch e `summary`, exceto desabilitados (`disabled`, `aria-disabled="true"`, `data-disabled`), que ficam com o cursor padrão. Itens de `dropdown-menu`/`select` e `checkbox`/`radio` trazem `cursor-pointer` no próprio componente; não repetir `cursor-pointer` nas telas.
- Acessibilidade: foco visível (ring), `aria-current` no item ativo, `sr-only` em ícones sem texto, alvos de 44px no toque.
- Mockups partem do app real e se comparam pixel a pixel com o aprovado; medir antes de codar.
- Todo componente novo ou alterado funciona nos dois temas e usa só tokens (sem cor fixa e sem `dark:` solto), a partir da #462.
- PR que muda token, componente compartilhado, variante ou padrão atualiza o arquivo certo desta documentação: fundamentos aqui, componentes em `design-system/componentes.md`, telas em `design-system/padroes-de-tela.md`. Em entrada nova de componente, separar **Visual** (tokens, tamanhos, estados) de **Comportamento** (interação, acessibilidade, dados) e manter cada parágrafo curto.
- Remover a marca "Em transição" da regra no mesmo PR que a entrega.

## 5. Componentes e padrões de tela

- Componentes: [`design-system/componentes.md`](design-system/componentes.md).
- Padrões de tela, feedback de ação e carregamento: [`design-system/padroes-de-tela.md`](design-system/padroes-de-tela.md).
