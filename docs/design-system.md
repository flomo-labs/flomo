# Design system do Flomo

Referência de tokens, componentes e padrões de tela do Flomo. Fonte dos tokens: `src/app/globals.css`. Desenho aprovado dos componentes compartilhados: `design/1.8-opcoes/componentes/pr3-componentes.png` (fica no Project, não no repo).

**Regra de ouro:** ajustes visuais específicos feitos no código fazem parte do padrão, não são desvios. Ao padronizar, inventarie primeiro, preserve o que foi ajustado de propósito e atualize estes arquivos. Mudou um token, componente ou padrão? Atualize no mesmo PR, só o trecho que mudou.

**Camadas:** tokens em `globals.css` → primitivos shadcn em `src/components/ui/` → componentes do projeto em `src/components/` (por domínio: `catalog/`, `shell/`, `landing/`) → telas em `src/app/`. Nada de cor, raio ou largura fixos em tela: use o token. Trocar de direção visual depois mexe só nos tokens e nos primitivos.

## Onde está cada coisa

| Arquivo                                                                     | Conteúdo                                                                                                                                  |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/design-system.md` (este)                                              | princípios, fundamentos (temas, marca, cor, tipografia, forma, movimento, ícones, estados, voz do texto), decisões em aberto e convenções |
| [`docs/design-system/componentes.md`](design-system/componentes.md)         | primitivos (`ui/`) e componentes compartilhados, um por seção                                                                             |
| [`docs/design-system/padroes-de-tela.md`](design-system/padroes-de-tela.md) | padrões de tela, feedback de ação e carregamento                                                                                          |

## Como ler o estado de cada regra

Durante a Fase 0 do design system convivem o que já está no código e o que foi decidido e ainda não foi implementado. Cada regra declara em qual caso está:

- **Padrão**: já vale no código; novas telas e componentes seguem.
- **Em transição (#N)**: decidido, ainda não está no código; a issue citada entrega. Enquanto isso, o código segue o que está descrito como "Hoje". Não antecipe em tela nova sem passar pela issue.
- **Em aberto**: sem decisão; ver "Decisões em aberto".

Os valores de cor estão na seção Cor (#462); os de forma, tipografia e movimento entram pela #463.

## Índice

1. Princípios
2. Fundamentos: temas, marca, cor, tipografia, espaçamento, raios, profundidade, layout, movimento, ícones, estados, voz do texto, acessibilidade
3. Decisões em aberto
4. Convenções
5. Componentes (`design-system/componentes.md`) e padrões de tela (`design-system/padroes-de-tela.md`)

## 1. Princípios

Estado: **Padrão** como direção; a aplicação nos tokens e componentes está **em transição** (#463 e as issues de componentes que virão depois).

- **Personalidade:** calma e polida, pôster como protagonista, uma única cor de marca (magenta/rosa). Referência de método: HIG da Apple (detalhe, clareza, hierarquia sem caixas). Não copiar o desenho de nenhum concorrente.
- **Hierarquia por espaço, peso e tamanho**, não por bordas.
- **Superfícies preenchidas em camadas** (fundo, superfície, superfície elevada), levemente quentes; borda só onde ela tem função (campo, botão `outline`).
- **Cor com significado:** magenta = marca e ação; verde = concluído/visto; vermelho = erro e ação destrutiva. Nunca decorativa.
- **Cantos concêntricos e poucas formas:** o raio de um elemento dentro de outro é o raio externo menos o espaço entre eles.
- **Movimento curto e responsivo**, no estilo iOS; respeita "reduzir movimento".
- **Mesmo desenho em celular, desktop e app nativo:** mesmas abas (Seguintes, Descobrir, Biblioteca, Perfil), mesma ordem, mesmo lugar.
- **Dois temas desde a base:** todo componente funciona no escuro e no claro.
- **Evitar:** cartão com borda em tudo, cinza neutro puro, tamanhos diferentes para o mesmo papel, emoji como ornamento, gradiente decorativo, texto sem uma voz única.

## 2. Fundamentos

### Temas

Estado: **Padrão** (#462, entrega também a #202).

- **Dois temas desde a base:** claro e escuro. A classe `dark` em `<html>` liga o escuro; o claro é o `:root`. Estilo shadcn `base-nova`.
- **Escolha do usuário** em Configurações > Aparência: **Claro, Escuro ou Automático**; Automático (seguir o sistema) é o padrão. Fica no aparelho (`localStorage`). Ver `ThemeControl` em `design-system/componentes.md`.
- **Alto contraste (#791):** interruptor em Aparência, separado do tema e salvo no aparelho (`flomo-contrast`). Sem escolha salva, segue `prefers-contrast: more`. Marca `<html data-contrast="high">` e vale nos dois temas. O padrão, sem o atributo, não muda.
  - Tokens próprios por tema (`html[data-contrast="high"]` e `.dark`): `muted-foreground`, `border`, `field-border`, `ring` e `nav-surface` (opaca).
  - O que não tem borda no padrão (campos, botões preenchidos, cartões, trilhas, folhas) ganha contorno por `outline`, escolhido pela classe do preenchimento. Componente novo com outro preenchimento entra na lista de `globals.css`.
  - Selecionado (`aria-pressed`) e página atual da navegação ganham contorno de acento. O foco vira anel cheio. Estrela vazia vira contorno (`.star-empty`).
  - O teste de contraste confere 3:1 nos contornos, ícones e foco, e 4,5:1 no texto de apoio.
- **Regras:**
  - Todo token de cor tem um par claro e um escuro, no mesmo arquivo (`globals.css`); só os tokens mudam entre temas.
  - Nenhum componente usa cor fixa nem classe `dark:` solta. Exceções declaradas: marcas de terceiros (`GoogleButton`, azul do TMDB), texto branco e degradê preto sobre pôster, overlay de diálogo (`bg-black/20`) e o brilho/mosaico da landing, que derivam de `primary`.
  - O claro segue o HIG: fundo cinza quente e cartões brancos (a superfície "sobe" em vez de escurecer). `shadow-card` (#566: decidido **suavizar**, não remover) é só uma linha de contorno quase sem desfoque (`0 1px 2px` a 7% + `0 1px 1px` a 3%), porque o branco sobre `oklch(0.965)` quase não se destaca sozinho; sombra larga fica para `shadow-elevation-*` (o que flutua). No escuro ela vem da cor da superfície.
  - Pôsteres e fotos não mudam entre temas; muda a moldura.
  - Gráficos e marcas de progresso usam `primary` e `success-text`, nunca cor fixa.
  - Contraste conferido por teste (`src/app/globals-contrast.test.ts`, que lê `globals.css`): texto 4,5:1 ou mais; borda de campo 3:1 ou mais; texto sobre `primary` 5:1 ou mais.
- **Acento:** magenta, variante **G** (matiz ~5 em oklch). Ver "Decisões em aberto" para as variantes B e F, que continuam registradas.

### Marca

- Ícone do app (**provisório**, até termos um desenhado pela dupla): símbolo de "próximo" dos players (play + barra), mantido do ícone anterior; a ideia ⏩ (dois triângulos) fica guardada como alternativa. **Modo claro** (`prefers-color-scheme: light`): tile em degradê framboesa (`#E8478A` → `#C2185B` → `#8A0F46`, diagonal) com glifo branco, `public/icon-claro.svg`. **Modo escuro**: tile `#0A0A0A` liso com o glifo em um único degradê framboesa (`#FF7AB3` → `#E0246F` → `#B0105A`; o glifo é máscara pintada por um só `linearGradient`, nunca um degradê por forma), `public/icon-escuro.svg`. Os dois são ligados por `metadata.icons` com `media` em `src/app/layout.tsx` (cantos `rx="7"` em 32). Reserva na versão clara, em `src/app/`: `favicon.ico` (16, 32 e 48 px, navegadores antigos) e `apple-icon.png` (180 px, quadrado cheio: o iOS arredonda sozinho). Trocar o ícone = trocar os quatro arquivos. Fonte das variantes: opções F1 e G1 da exploração de logo (só mudaram as cores: antes, plano em `#A3004C`).
- **Imagem de preview ao compartilhar** (#241): `public/og-flomo.png`, 1200x630 (abaixo de 8 MB), fundo `#0A0A0A` liso, símbolo do ícone escuro (play + barra, degradê framboesa) e "Flomo" em Archivo Expanded ExtraBold branco, centrados, sem slogan; imagem única (previews não seguem o tema). Provisória como o ícone: trocar o arquivo basta. Declarada em `openGraph`/`twitter` por `sharePreview` (`src/lib/share-preview.ts`), com `metadataBase` (`NEXT_PUBLIC_SITE_URL`; em preview da Vercel, o endereço do deploy) para a URL sair absoluta. Todas as páginas herdam a imagem da marca (`twitter:card` `summary_large_image`); a página do título usa o próprio pôster (TMDB `w780`, `twitter:card` `summary`) e, sem pôster, volta à marca. O Next não mescla `openGraph` campo a campo: página que define o seu deve chamar `sharePreview` de novo. Cache dos apps: para forçar a atualização, usar o Depurador de Compartilhamento do Facebook ("Scrape Again"); Instagram e WhatsApp seguem o mesmo cache e podem demorar a trocar.

### Cor (tokens semânticos; usar `bg-*`, `text-*`, `border-*`)

Estado: **Padrão** (#462). Os nomes do shadcn (`card`, `popover`, `muted`, `secondary`, `accent`, `primary`) continuam, como apelidos dos tokens por papel; telas novas preferem o nome do papel.

| Token                                             | Escuro                                          | Claro                            | Uso                                                                                                                                                                                                                                                         |
| ------------------------------------------------- | ----------------------------------------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `background`                                      | `oklch(0.125 0.003 20)`                         | `oklch(0.965 0.004 20)`          | fundo da página                                                                                                                                                                                                                                             |
| `surface` (`card`, `popover`)                     | `oklch(0.22 0.004 20)`                          | `oklch(1 0 0)`                   | cartões, menus, grupos dentro de folhas e janelas                                                                                                                                                                                                           |
| `sheet`                                           | `oklch(0.175 0.004 20)`                         | `oklch(0.956 0.004 20)`          | fundo de folhas e janelas (`Dialog`, #1214)                                                                                                                                                                                                                 |
| `surface-raised` (`muted`, `secondary`, `accent`) | `oklch(0.30 0.004 20)`                          | `oklch(0.925 0.004 20)`          | trilhas, esqueletos, item selecionado, hover de item de menu                                                                                                                                                                                                |
| `foreground`                                      | `oklch(0.985 0 0)`                              | `oklch(0.18 0.004 20)`           | texto                                                                                                                                                                                                                                                       |
| `muted-foreground`                                | `oklch(0.708 0 0)`                              | `oklch(0.48 0 0)`                | texto de apoio                                                                                                                                                                                                                                              |
| `primary`                                         | `oklch(0.56 0.22 5)`                            | igual                            | **preenchimento** de marca: botão principal, barra de progresso, interruptor ligado (texto `primary-foreground`, branco)                                                                                                                                    |
| `accent-text`                                     | `oklch(0.72 0.19 4)`                            | `oklch(0.48 0.2 5)`              | marca **como texto ou ícone**: item ativo, "ver mais", link                                                                                                                                                                                                 |
| `success` / `success-foreground`                  | `oklch(0.78 0.2 150)` / `oklch(0.125 0.003 20)` | `oklch(0.52 0.14 150)` / `0.985` | preenchimento: barra de série em dia, botão de visto e gráficos                                                                                                                                                                                             |
| `success-text`                                    | `oklch(0.78 0.2 150)`                           | `oklch(0.45 0.14 150)`           | "Visto", concluído, variação positiva                                                                                                                                                                                                                       |
| `rating`                                          | `oklch(0.82 0.15 80)`                           | `oklch(0.56 0.12 65)`            | estrelas e média em número grande. Não usar em texto pequeno: no claro fica em 4,3:1 sobre `background`                                                                                                                                                     |
| `destructive`                                     | `oklch(0.704 0.191 22.216)`                     | `oklch(0.50 0.22 27)`            | erro, ação destrutiva (fundo translúcido 10%, 12% com o cursor, ou texto). O claro passa de 4,5:1 sobre o próprio véu (#1138)                                                                                                                               |
| `border`                                          | branco 8%                                       | preto 8%                         | linhas finas (divisor de lista, barra)                                                                                                                                                                                                                      |
| `field-border`                                    | branco 40%                                      | preto 45%                        | borda de campo e de controle (3:1)                                                                                                                                                                                                                          |
| `field`                                           | branco 5%                                       | `oklch(1 0 0)`                   | preenchimento de checkbox, rádio, aba ativa                                                                                                                                                                                                                 |
| `field-fill`                                      | branco 12%                                      | preto 8%                         | fundo de campo, select, textarea e botão secundário (`outline`): sem borda, como no HIG da Apple; véu que funciona sobre qualquer camada. O contorno fica abaixo de 3:1 por decisão de design; o alto contraste (opção em Aparência) cobre a acessibilidade |
| `segment-thumb`                                   | `oklch(0.42 0.004 20)`                          | `oklch(1 0 0)`                   | pílula neutra do `SegmentedControl`                                                                                                                                                                                                                         |
| `switch-off`                                      | `oklch(0.34 0.004 20)`                          | `oklch(0.86 0.004 20)`           | trilho do `Switch` desligado (botão sempre branco; o contorno vem no alto contraste)                                                                                                                                                                        |
| `input`                                           | branco 15%                                      | preto 6%                         | só fundo de estado desativado (`disabled:bg-input`)                                                                                                                                                                                                         |
| `ring`                                            | `oklch(0.556 0 0)`                              | `oklch(0.55 0 0)`                | foco (anel 3px a 50%)                                                                                                                                                                                                                                       |
| `rank-from` / `rank-to`                           | `accent-text` / `primary`                       | `primary` / `accent-text`        | degradê do número do ranking                                                                                                                                                                                                                                |
| `shadow-card`                                     | nenhuma                                         | linha de contorno fina           | elevação real (menu "···" da landing; barra flutuante e folhas, nas próximas fases)                                                                                                                                                                         |
| `tmdb`                                            | `#01b4e4`                                       | igual                            | só o nome do TMDB na atribuição                                                                                                                                                                                                                             |

Os `sidebar-*` e `chart-*` do shadcn saíram (nenhum código os usava além de `sidebar-primary`, que virou `accent-text`).

**Tons de campanha do Rewatch (#460, exceção registrada na #1028).** Valem só nas telas do Rewatch e no aviso dele em Seguintes (`RewatchEntryCard`, no tom `pink`). O bloco recebe `data-rewatch-tone` e o conteúdo usa `bg-rewatch`, `text-rewatch-foreground`, `text-rewatch-soft`, `text-rewatch-accent` e `bg-rewatch-bar`. `surface` acompanha o tema do app. `pink`, `ink`, `plum`, `navy`, `amber`, `cream` e `peach` são iguais no claro e no escuro (`peach` só nos stories). O contraste de cada tom é conferido em `globals-contrast.test.ts`. Fora do Rewatch, a única cor de marca continua sendo o magenta.

Padrões de uso de cor:

- **`primary` nunca é cor de texto** (contraste insuficiente); texto e ícone de marca usam `accent-text`.
- Item ativo = marca translúcida (`bg-accent-text/12 text-accent-text`), nunca o roxo do Esboço.
- Etiqueta de episódio (`T2:E4`) = `bg-accent-text/12 text-accent-text`, pílula.
- Texto de apoio = `text-muted-foreground`. Estrelas preenchidas = `text-rating` (o Rewatch usa o acento, por ter visual próprio); vazias = `text-muted-foreground/30`.
- Sobre pôster, texto sempre branco sobre degradê preto (`from-black/85 via-black/50 to-transparent`), nos dois temas.
- Escala de opacidade: hover `foreground/6`, selecionado `accent-text/12`, preenchimento sutil 4 a 5%. Passos permitidos (conferidos por `design-tokens-guard.test.ts`): 5, 6, 10, 12, 20, 30 (estrela vazia), 50 (anel de foco, fundo sutil, destaque de trilha), 80 (hover de preenchimento sólido), 85 e 90 (degradê sobre pôster e superfície translúcida). Fora deles, o teste falha.

- **Nome "Flomo" (decisão de 2026-12-07, #556; aplicada na #556 pelo componente `Logo`, `src/components/logo.tsx`: cabeçalho e landing):** escrito com F maiúsculo em **Archivo Expanded ExtraBold** (peso 800, largura 125%), espaçamento padrão da fonte, sem ajuste entre letras. Só para o nome da marca (cabeçalho, landing, rodapé, preview); o texto do app segue em Inter. Descartadas: Nunito (infantil), Outfit (o "o" redondo demais), Bricolage Grotesque (comum em arte de IA) e o nome todo em minúsculas. Cuidado em tamanhos pequenos (16 a 22 px): conferir que f e l não parecem uma letra só.

### Tipografia (papéis)

Fonte: **Inter** (`--font-sans`, também `--font-heading`); mono: Geist Mono (`--font-mono`). O nome da marca usa **Archivo Expanded ExtraBold** (ver "Marca").

| Papel                                          | Estado                                          | Uso                                                                                                                                |
| ---------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `page-title`                                   | Padrão (24px celular / 30px desktop, 700)       | **único** título de página (`h1`); todas as telas usam `text-page-title`, via `PageHeader`                                         |
| `section-title` / `section-title-lg`           | Padrão (20px 600 / 24px 700)                    | título de seção; `lg` em telas só de listas, como o Descobrir                                                                      |
| corpo (`text-sm`, 14px)                        | Padrão                                          | padrão da interface; `text-base` só em campos (evita zoom no iOS; `md:text-sm`)                                                    |
| `text-xs` (12px)                               | Padrão                                          | etiquetas e metadados                                                                                                              |
| título de cartão                               | Padrão                                          | `text-sm font-medium leading-tight line-clamp-2`                                                                                   |
| `card-title` (`text-card-title`)               | Padrão (15px, 500)                              | título de cartão de pôster e linha                                                                                                 |
| `display` (`text-display`)                     | Padrão (40px, 700, tracking -0,03em, tabulares) | números de destaque (estatísticas); ainda sem tela que o use                                                                       |
| `body-lg` (`text-body-lg`)                     | Padrão (16px, entrelinha 1,6)                   | texto de leitura um passo acima do corpo                                                                                           |
| `caption` (`text-caption`)                     | Padrão (12px)                                   | metadados, ajuda e botão `sm`                                                                                                      |
| `label-caps` (`text-label-caps`)               | Padrão (11px, 600, caixa alta, tracking 0,1em)  | rótulos de métrica e de seção (ex.: títulos das sugestões da busca)                                                                |
| `nav-label` (`text-nav-label`)                 | Padrão (10px)                                   | só o rótulo da navegação flutuante (cabe em 320px)                                                                                 |
| `rewatch-display` (`text-rewatch-display`)     | Só no Rewatch                                   | número ou título de capa em Archivo Expanded ExtraBold, pelo componente `RewatchDisplay`, que encolhe a palavra comprida até caber |
| `rewatch-body`, `rewatch-note`, `rewatch-name` | Só nos stories do Rewatch                       | texto, apoio e nome, na escala do quadro do story (`.rewatch-stage`)                                                               |

Regra: em tela não entra `text-[...]`; se o papel não existe, ele nasce aqui antes. O teste `src/app/design-tokens-guard.test.ts` falha com `text-[...]` fora da lista de exceções (a landing tem tipografia de capa própria). Logo: componente `Logo` (`font-brand font-extrabold font-stretch-expanded`, `text-lg`; a landing sobe para `md:text-xl`), sem selo ao lado (a tag "beta" saiu na #1017). Rótulo da navegação flutuante: `text-nav-label`. Landing: a frase de chamada (`h1`) também usa `font-brand font-extrabold font-stretch-expanded` (`md:max-w-[44rem]`); "Entrar" e "···" do topo são `Button variant="outline"` redondos (o "···" com `size="icon"`); os dois botões grandes forçam `h-13!` (52 px; sem o `!` o `h-control` do Button vencia no desktop). `TextLink` tem `tone="neutral"` (cor secundária, sublinhado fino) usado nos termos do rodapé da landing.

### Espaçamento

Escala Tailwind (4px). Mais usados: `gap-2` (8), `gap-3` (12), `gap-1`, `gap-4`, `gap-6` (entre blocos da página); entre seções de listas do Descobrir, `gap-10` (celular) / `gap-12` (`md+`). Grades de pôster: `gap-3`. Sem espaçamentos arbitrários.

### Raios

Base `--radius: 0.875rem` (14px). Escala shadcn: `sm` 0.6×, `md` 0.8×, `lg` 1×, `xl` 1.4×, `2xl` 1.8×, `4xl` 2.6×.
Tokens do app: `rounded-poster` (12px, pôsteres), `rounded-field` (12px, campos), `rounded-card` (20px, cartões, linhas, diálogos e painéis flutuantes: menu, popover, lista do seletor) e `rounded-sheet` (28px, folha de baixo, só em cima). Campos `rounded-field`, exceto os de **busca** (cabeçalho e `SearchForm` do celular), que são `rounded-full`; botões `rounded-full` (padrão do `Button`); **filtros, abas e etiquetas `rounded-full`**. A escala `sm`/`md` do shadcn segue para itens dentro de painéis (item de menu, aba). **Raios concêntricos:** o raio de um elemento dentro de outro = raio externo − espaço entre eles (ex.: chuvisco da `EmptyTv`: borda 8, traço 3, folga 2,5 → tela 4).

`rounded-[...]` solto só para `inherit` e o raio concêntrico (checkbox 4px, seta da dica 2px), conferido pelo teste de tokens.

### Profundidade

Cartões não têm borda e vêm do componente `Card` (`ui/card.tsx`, variantes em `docs/design-system/componentes.md`): a separação vem da cor da superfície (`bg-surface`) e, no tema claro, de `shadow-card`. Borda fica para campo, botão `outline`, divisor fino de lista e a lista flutuante da busca. Elevação em três níveis: **0** padrão (sem sombra); **1** `shadow-elevation-1` (menu, popover, lista do seletor, aba ativa, botões flutuantes); **2** `shadow-elevation-2` (avisos e menu "···" da landing). Os valores mudam por tema (`--elevation-1/2` em `:root` e `.dark`); `shadow-sm/md/lg` e `shadow-[...]` são barrados pelo teste de tokens. Painéis flutuantes mantêm `ring-1 ring-foreground/10`. Overlay de diálogo: `bg-black/20` + `backdrop-blur-xs`. Listas de linhas (configurações, ajustes) usam `ListGroup`/`ListRow` (`ui/`): um cartão com divisor fino `divide-border` entre linhas, sem cartão dentro de cartão.

Camadas (`z-index`): `z-sticky` 10 (cabeçalhos e rodapés fixos de lista), `z-nav` 40 (navegação flutuante e botão "voltar ao topo"), `z-overlay` 50 (diálogos, menus, popovers, dica) e `z-toast` 60 (avisos e a barra de progresso do topo). `z-10`/`z-20` dentro de um bloco `relative` (empilhar só ali) continuam livres.

### Layout

- `page-container`: coluna centrada, máx. `--container-page` (**75rem**), margem lateral 16px (celular) e 32px (≥768px). Textos longos: `max-w-reading` (**48rem**).
- Breakpoints: `sm` 640, `md` 768 (corte celular/desktop do shell).
- Cabeçalho: `h-16`, borda inferior. Navegação do celular: **pílula flutuante** (`FloatingNav`, versão B; #547), só logado, margem lateral `0.75rem` ou a folga lateral do aparelho (máx. `max-w-md`) a `0.75rem` do fim + `safe-area-inset-bottom`, `rounded-full`, borda `border`, `shadow-elevation-1`, `z-nav`, fundo translúcido sem desfoque (`bg-nav-surface`: `oklch(0.22 0.004 20 / 90%)` no escuro, `oklch(1 0 0 / 98%)` no claro; opaco com "reduzir transparência"; #569: 98% reduz o que vaza do conteúdo, texto passa de 4,5:1 com branco ou preto puro por trás, medido em `globals-contrast.test.ts`). Quatro itens (Seguintes, Descobrir, Biblioteca, Perfil) de `h-12`: ícone e rótulo `text-nav-label` (cabe em 320px); o ativo traz ícone preenchido, `bg-nav-active` (um indicador único que desliza entre as abas por `transform`, `duration-slow` + `ease-standard`, #570) (token: véu preto 10% no claro, para aparecer também sobre pôster escuro; `oklch(0.28 0.004 20)` no escuro, um pouco abaixo de `surface-raised` para se destacar da pílula) e `text-accent-text`; o campo de busca do cabeçalho usa o mesmo `bg-nav-active`. O `body` reserva `5rem` + a folga (`[data-bottom-nav]`) e o botão "voltar ao topo" fica acima da pílula. **Desktop (`md+`, #548):** a mesma pílula (`HeaderNav`) centralizada no cabeçalho, com Seguintes, Descobrir (bússola) e Biblioteca; rótulos visíveis só de `lg` em diante; o Perfil fica no menu da foto. **Botão da foto (#627):** vira item de pílula (`h-control-lg`, `rounded-full`): nome de usuário (`text-sm`, até 15 caracteres e depois reticências, sem o "@"; à esquerda) + foto à direita (concêntrica ao trilho) de `lg` em diante, só a foto abaixo disso e no celular; continua abrindo o menu; na página do próprio perfil ganha `bg-nav-active text-accent-text` (igual às abas) e "Meu perfil" no menu também. A busca do cabeçalho passa a `lg:w-52` para dar espaço. O cabeçalho é **flutuante e fixo no topo** (`sticky top-2`, `z-nav`, sem borda inferior; no celular são duas pílulas, logo e foto/Entrar, e no desktop três): logo, pílula de navegação (só desktop) e grupo busca + foto são pílulas soltas, todas com `bg-nav-surface`, `border`, `shadow-elevation-1` e `md:backdrop-blur-md` (vidro só no desktop; no celular fica sem desfoque, por desempenho; opaco com "reduzir transparência"), 50px de altura; a busca (`h-control-lg`, fundo `surface-raised`, sem borda) e a foto (`size-control-lg`) preenchem o trilho da pílula da direita, com raio concêntrico; o espaço entre elas deixa o conteúdo aparecer. **Telas estreitas (#1017):** abaixo de 360px os botões da pílula da direita ficam sem espaço entre si (seguem com 40px) e o vão entre as pílulas cai para `gap-2`, para caber até quatro botões em 320px. **Lupa no celular (#601):** na pílula da direita, antes da foto/Entrar, em todas as telas (logado ou não): círculo `size-control-lg` (40px, concêntrico com a pílula de 50px), ícone `search` `size-5`, `text-muted-foreground`, só abaixo de `md`; abre a busca em tela cheia (`MobileSearchTrigger`, `SearchCombobox` com `mobileScreen`), com o campo já focado. A pílula se transforma na barra de busca e encolhe de volta ao fechar (#604; detalhes em `design-system/componentes.md`). Atrás das pílulas há uma faixa de desfoque progressivo (`nav-blur-fade`, `h-14.5`: do topo da tela até o fim da barra; `md:backdrop-blur-sm` (sem desfoque no celular, só o degradê) com máscara em degradê de vários passos e `from-background/80`, para o conteúdo não aparecer nos vãos entre as pílulas): discreta, forte no topo e some a partir da metade da barra, sem linha onde o degradê muda. Por cima de todo o desfoque passa um degradê contínuo `from-black/30` até transparente, na mesma altura e sem máscara, que escurece de leve e disfarça a borda do desfoque. Cabeçalhos fixos dentro das telas (temporada aberta) começam em `top-16`, abaixo dele, com fundo opaco `bg-surface`, `border` e `shadow-elevation-2` para se destacarem do conteúdo que rola atrás.
- Alvos de toque: com `pointer-coarse`, botões, abas e ícones sobem para **44px** (`h-touch`/`size-touch`); abas, 50px de lista (44px + 3px de folga de cada lado).
- Celular deitado/entalhe: `viewport-fit=cover` + `page-container` com `padding-left/right: max(margem, env(safe-area-inset-*))`. Altura de camadas sobrepostas em `dvh`, nunca `vh`.

**Controles** em quatro tamanhos, por token de espaçamento: `control-xs` 28 (compacto), `control-sm` 32, `control` 36 (padrão: `Button`, `Input`, `Select`) e `control-lg` 40 (principais), e `touch` 44 com `pointer-coarse` (`h-touch`). Ícones em 16, 20 e 24px (`size-4`, `size-5`, `size-6`). Altura e lado de controle usam só esses nomes (`h-control`, `size-control-sm`, `min-h-touch`, `pointer-coarse:size-touch`); `h-8..h-11`, `size-8..size-11` e `min-h-8..min-h-11` soltos são barrados por `design-tokens-guard.test.ts`. Exceções: ícones decorativos de 32px (`size-8`) e a caixa de estrelas de 40px, que não são controles. Botão só de ícone: `IconButton` (`ui/icon-button.tsx`, #544), `filled` ou `translucent`, ícone 16px (20px no toque).

**Grade de pôsteres** (`POSTER_GRID_CLASS` em `src/components/catalog/poster-grid.ts`, usada por Descobrir, prateleiras, Biblioteca, perfil e seus esqueletos): `gap-3`, **3 colunas** no celular, **4** a partir de 640px e **6** a partir de 1024px. Na página de 75rem o pôster fica com cerca de 180px (como ficava com 5 colunas em 60rem); de 640 a 1023px varia de 140 a 230px. As listas do Descobrir ficam em uma linha que rola (`PosterRail`) e abrem em grade pelo título (`ShelfSection`). "Em alta", "Nos cinemas" e as listas de amigos trazem até **24 itens** (`BROWSE_SHELF_SIZE`) e as demais até **12** (`SHELF_SIZE`), ambos múltiplos de 3, 4 e 6, para a grade aberta não terminar em linha incompleta. Ao mudar as colunas, conferir que os números continuam múltiplos de todas. Os pôsteres das prateleiras e da grade mostram o ano abaixo do título (`PosterCard`, #550). A prévia da Biblioteca no perfil mostra 6 pôsteres numa linha a partir de 640px (e 3 no celular).

**Vidro no celular (#549, em teste):** interruptor por aparelho em Configurações > Aparência ("Vidro na navegação (teste)", `localStorage` `flomo-nav-glass`, desligado por padrão; script no head marca `<html data-nav-glass>`). Ligado, as pílulas com a classe `nav-glass` (barra de baixo e as do cabeçalho) ganham `backdrop-filter: blur(14px)` abaixo de `md`, só com suporte do navegador e sem "reduzir transparência"; sem isso vale o fundo translúcido de `--nav-surface` (fundo de reserva, contraste inalterado). Toda pílula nova de navegação leva `nav-glass`. **Decisão (2026-12-07):** adotada como opção, não como padrão. No iPhone do dono, com o vidro ligado, a rolagem e a abertura de telas não pareceram mais lentas; não houve medição em Android de entrada. O interruptor fica, desligado por padrão (o celular segue sem desfoque); se algum usuário reclamar de lentidão, rever e, se preciso, remover o interruptor. A regra de "reduzir transparência" usa consulta positiva (`@media (prefers-reduced-transparency: reduce)` desliga o vidro): a forma `not (...)` nunca liga no Safari.

### Movimento

- Movimento: respeitar `prefers-reduced-motion` (onda dos pôsteres da landing e chuvisco da TV vazia param). Regra global em `globals.css`: com "reduzir movimento", toda animação e transição (diálogos, menus, dicas, hover) vira instantânea; não precisa de `motion-safe:` em componente novo.
- **Stories do Rewatch (#460):** é o único lugar do app com cenas em 3D, desenhadas em um canvas WebGL sobre o HTML do story. O texto nunca é animado: ele já está pronto e aparece quando o objeto da cena sai da frente. Um story troca para o outro como quadro de filme, os dois andando juntos. Com "reduzir movimento", cada story abre já no fim da cena e a troca é um esmaecer curto. Sem WebGL, fica só o texto. Todo degradê leva um grão leve, para não marcar faixas.
- **Durações:** `duration-fast` 120ms (hover, menus e diálogos), `duration-base` 200ms (padrão: transições de estado) e `duration-slow` 350ms (indicador deslizante). Curvas: `ease-standard` `cubic-bezier(.2,.8,.2,1)` (resposta rápida, estilo iOS) e `--ease-spring` (mola leve) **só em toque e confirmação**, como o check de "marcar como visto" (`animate-confirm`). Animações decorativas infinitas (onda dos pôsteres, chuvisco, barra de progresso) mantêm ritmo próprio. O teste de tokens barra `duration-<número>`.
- **Abrir e fechar** (#1218, #1220): menus, listas, popovers, dicas, folhas e janelas usam transição (`popup-motion` ou `data-starting-style` e `data-ending-style`), nunca keyframes, que piscavam ao fechar no meio da abertura.

### Ícones

- **Padrão:** Ionicons v8 copiados como dados no componente `Icon` (`src/components/icon.tsx`); tamanho por `size-*`. Não importar outra biblioteca de ícones em tela (o `Spinner` é um SVG próprio porque o Ionicons não tem um arco de carregamento). O `check` é a exceção ao desenho do Ionicons: pernas a 45° e traço 48, para não ficar fino nem parecer torto em tela de baixa densidade (#1217).
- **Traço regular** (contorno) como estilo-base; a versão preenchida (`filled`) é só para o item ativo (navegação) e estados marcados (check de visto, coração curtido).
- **Logos de redes sociais** (`SocialIcon`, Simple Icons, `currentColor`): alinhamento óptico por rede em `OPTICAL` (`social-icon.tsx`). Cada logo é envolvido por um círculo mínimo de apoio (nunca desenhado; centro e raio medidos no desenho), o viewBox é um quadrado centrado nele, então todos os círculos ficam iguais e centralizados; `adj` é o ajuste fino por forma (X, Bluesky, YouTube e Letterboxd, de traço fino ou largos, ampliados; Facebook, maciço, reduzido). Rede nova: medir o círculo e ajustar `adj` olhando a fileira inteira (#793).
- Ícone sem texto leva rótulo acessível (`aria-label` ou `sr-only`). Ícone decorativo leva `aria-hidden`.
- Campo de formulário: rótulo, ajuda e erro sempre pelo `FormField`/`FieldError` (`role="alert"`, `aria-describedby`, `aria-invalid`); ver `design-system/componentes.md`.
- Abas (Seguintes: círculo com play; Descobrir: bússola no celular e no desktop (a busca tem a lupa do cabeçalho no celular); Biblioteca: marcador; Perfil: pessoa em círculo). No celular a navegação flutuante já usa esses ícones (`NAV_ICONS` em `shell/nav-icons.ts`), os mesmos da pílula do cabeçalho do desktop (#548).
- Emoji não é ícone nem ornamento. Só entra na escolha de reação do episódio (decisão de 2026-12-07, #559): 12 reações (amei, gostei, entretido, empolgado, emocionado, chocado, assustado, tenso, confuso, triste, com raiva, entediado, nessa ordem e sem títulos de grupo), sempre com rótulo de texto; escolha múltipla. A folha do episódio abre ao clicar no card (fora do botão de marcar como visto); as reações e o voto no personagem aparecem depois de marcar como visto. Entrega nas issues de back e front da reação (#614 e #615).

### Estados dos componentes

Todo componente interativo cobre os estados abaixo, no escuro e no claro:

| Estado      | Regra                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Normal      | o desenho de referência da seção do componente                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Hover       | só em ponteiro (`hover:`); cursor de mão global; na transição, passo fixo da escala de opacidade                                                                                                                                                                                                                                                                                                                                                                                       |
| Foco        | anel visível (`ring`) em todo elemento focável; nunca removido sem substituto                                                                                                                                                                                                                                                                                                                                                                                                          |
| Pressionado | resposta curta de movimento (ver "Movimento"); no toque não depende de hover                                                                                                                                                                                                                                                                                                                                                                                                           |
| Desativado  | `disabled` ou `aria-disabled="true"`; sem cursor de mão; quando a razão não é óbvia, explicar (tooltip ou texto de apoio)                                                                                                                                                                                                                                                                                                                                                              |
| Erro        | `aria-invalid` no campo e mensagem `role="alert"` `text-sm text-destructive` perto do campo; mensagem de bloco no próprio bloco                                                                                                                                                                                                                                                                                                                                                        |
| Carregando  | esqueleto do bloco dentro de `LoadingRegion`, ou botão com texto curto ("Salvando...") e o mesmo tamanho; ver "Carregamento" em `padroes-de-tela.md`                                                                                                                                                                                                                                                                                                                                   |
| Vazio       | `EmptyState` **preenchido**, sem borda tracejada (decisão de 2026-12-07, #557; aplicado na #613), com texto que diz o que fazer. Ação principal em `action` (`Button` padrão) e ação secundária em `secondaryAction` (`Button variant="secondary"`, nunca `outline`): mesma altura e forma, lado a lado quando cabem. `compact` é o convite baixo no meio de uma tela com conteúdo (título e botão lado a lado, sem ilustração), usado no Descobrir para quem não segue ninguém (#738) |

### Voz do texto

Estado: **Padrão** (já praticado; vale para texto novo).

- Português do Brasil, tratamento **"você"**, frases curtas e diretas.
- Rótulo de ação em verbo no infinitivo ("Salvar", "Vincular Google", "Marcar").
- Contagem de vezes assistido: entra no rótulo que o controle já tem, só a partir de 2 ("Assistido 3× · data"), com o nome acessível por extenso ("Assistido 3 vezes · data"), sem selo nem linha extra. No cabeçalho da temporada, "10 de 10 · 4 reassistidos". A palavra é "reassistido" (#1003, `watchedLabel` em `src/app/_library/watched-label.ts`).
- Filtro de tipo na ordem Tudo, Séries, Filmes ("Tudo", não "Todos" nem "Ambos").
- O identificador público é "nome de usuário" ou "handle". O "@" antes do handle segue como já aparece nos componentes de pessoa e no endereço do perfil.
- Erro diz o que houve e o que fazer, sem culpar e sem exclamação. Mensagens de conta não revelam se um e-mail já tem cadastro.
- A interface explica a finalidade e o que a pessoa controla, não o mecanismo (#757). Telas de ação não mostram limiares de idade, contagem ou tempo que sirvam para contornar uma regra, limites de uso e como são medidos, formato de código de acesso, critérios de moderação e anti-abuso, nem diferença de resposta que revele se uma conta existe. Requisito de formulário (tamanho de senha ou de nome de usuário) pode aparecer. O que a lei exige informar fica nos Termos, na Política de privacidade ou num aviso único no ponto de decisão.
- Todo limite de uso responde com o mesmo texto, `RATE_LIMITED_MESSAGE` em `src/contracts/rate-limit.ts`.
- Sem emoji como ornamento (ver "Ícones").
- Texto de interface vem do `next-intl`; texto fixo em página é dívida a tratar à parte.
- Produto, UI, docs e commits dizem só "Flomo" (ADR-002).

### Acessibilidade

Foco visível (ring), `aria-current` no item ativo, `sr-only` em ícones sem texto, alvos de 44px no toque, `prefers-reduced-motion` respeitado e contraste conferido nos dois temas (ver "Temas").

## 3. Decisões em aberto

| Tema                                        | Situação                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Acento                                      | variante **G** aplicada; B e F continuam registradas e a escolha final acontece antes de a #462 fechar. Trocar é editar `primary` e `accent-text` em `globals.css` (B: `0.56 0.215 358` / `0.72 0.19 356`; F: `0.565 0.215 12` / `0.72 0.19 10`; no claro o texto de acento acompanha o matiz com `0.48 0.2`) e rodar o teste de contraste |
| Tema claro                                  | o claro quente (fundo cinza, cartões brancos) está implementado e validado em telas reais (#462 fechada)                                                                                                                                                                                                                                   |
| Estado vazio                                | **decidido (2026-12-07, #557): preenchido**; aplicação na #613                                                                                                                                                                                                                                                                             |
| Fonte e nome do logo                        | **decidido (2026-12-07, #556): "Flomo" em Archivo Expanded ExtraBold**; aplicado na #556 (`Logo`)                                                                                                                                                                                                                                          |
| Reação com emoji no episódio                | **decidido (2026-12-07, #559): 12 reações (#765, #928), folha aberta pelo card, depois de marcar como visto**; entrega nas #614 (back) e #615 (front, depende da #561)                                                                                                                                                                     |
| Barra de navegação de vidro                 | começa na versão translúcida sem desfoque; o vidro só entra se medido em aparelho fraco, nos dois temas                                                                                                                                                                                                                                    |
| Estatísticas e bloco "A seguir" do episódio | estrutura a validar com usuários                                                                                                                                                                                                                                                                                                           |

## 4. Convenções

- Reutilizar antes de criar (AGENTS.md, "UI componentization"): shadcn, depois `src/components/`. Um componente por arquivo, agrupado por domínio.
- Só vira componente o que aparece em 2+ telas.
- Cursor de mão é global (`globals.css`): botões, abas, itens de menu/opção, checkbox/radio/switch e `summary`, exceto desabilitados (`disabled`, `aria-disabled="true"`, `data-disabled`), que ficam com o cursor padrão. Itens de `dropdown-menu`/`select` e `checkbox`/`radio` trazem `cursor-pointer` no próprio componente; não repetir `cursor-pointer` nas telas.
- Acessibilidade: foco visível (ring), `aria-current` no item ativo, `sr-only` em ícones sem texto, alvos de 44px no toque.
- Mockups partem do app real e se comparam pixel a pixel com o aprovado; medir antes de codar.
- Todo componente novo ou alterado funciona nos dois temas e usa só tokens (sem cor fixa e sem `dark:` solto).
- PR que muda token, componente compartilhado, variante ou padrão atualiza o arquivo certo desta documentação: fundamentos aqui, componentes em `design-system/componentes.md`, telas em `design-system/padroes-de-tela.md`. Em entrada nova de componente, separar **Visual** (tokens, tamanhos, estados) de **Comportamento** (interação, acessibilidade, dados) e manter cada parágrafo curto.
- Remover a marca "Em transição" da regra no mesmo PR que a entrega.

## E-mails de autenticação

Modelos em `docs/emails/`, gerados por `scripts/emails/gerar.mjs` (estrutura única: logo, cartão, rodapé). E-mail não lê o CSS do app, então os tokens viram hex fixos:

| Papel          | Token                            | Claro                 | Escuro    |
| -------------- | -------------------------------- | --------------------- | --------- |
| Fundo          | `background`                     | `#f6f2f2`             | `#070606` |
| Cartão         | `surface`                        | `#ffffff`             | `#161313` |
| Texto          | `foreground`                     | `#131111`             | `#fafafa` |
| Texto de apoio | `muted-foreground`               | `#5d5d5d`             | `#a1a1a1` |
| Link           | `accent-text`                    | `#af004e`             | `#ff6897` |
| Botão          | `primary` / `primary-foreground` | `#d30e63` / `#ffffff` | igual     |

- Claro por padrão, escuro por `prefers-color-scheme` (clientes sem suporte mostram o claro).
- Logo em imagem (`public/emails/flomo-claro.png` e `flomo-escuro.png`, Archivo Expanded ExtraBold + símbolo atual) com `alt="Flomo"`: clientes de e-mail não carregam fonte da web. Trocar o símbolo = regerar os dois PNGs.
- Inter com fallbacks do sistema, cartão com raio de 20px sem borda, botão em pílula, título 24px bold, apoio em `muted`. Texto em pt-BR, "você", sem exclamação, "e-mail" com hífen.

## 5. Componentes e padrões de tela

- Componentes: [`design-system/componentes.md`](design-system/componentes.md).
- Padrões de tela, feedback de ação e carregamento: [`design-system/padroes-de-tela.md`](design-system/padroes-de-tela.md).

**Série reassistida (#91):** "Assistir de novo" fica no menu "..." do título, com confirmação e aviso com "Desfazer". Os checks passam a valer para a reassistida, sem seletor, número nem marca. As datas anteriores ficam nos registros de cada episódio.

## Campos e botões no estilo HIG (decisão de 2026-12-11, PR 789)

- **Sem borda, só fundo.** Campo (`Input`, `Textarea`, `Select`, `DateField`), botão `outline`, botão de ícone `filled` e chip de filtro usam o mesmo fundo `field-fill` (véu branco 12% no escuro, preto 8% no claro), como o app da Apple. O botão do Google usa o tema neutro da marca (sem borda, `rounded-full`).
- **Uma escala de altura.** Campo, select, botão `lg` e botão de ícone padrão têm 40px no mouse e 44px no toque; o botão de 36px (`default`) fica para barras de ferramentas. Todo botão de enviar de formulário é `lg`, para alinhar com o campo ao lado.
- **Botão sem fundo não existe fora de ícone em barra.** Ação secundária tem fundo (`outline`) e ação destrutiva usa `destructive` (fundo `destructive/10`, texto vermelho, sem borda); "Remover foto" é `destructive`. `ghost` fica só para ícones em barras.
- **Chip de filtro** (Tipo e Ordenar do Descobrir, gatilho "Filtros" e filtros ativos): `field-fill` sem borda; com valor escolhido, acento suave (`accent-text/12`). Quando usar cada controle: [Filtros](design-system/componentes.md#filtros-padrão-único).
- **Acessibilidade.** O contorno dos campos fica abaixo de 3:1 por decisão de design (o HIG também usa contraste baixo); o placeholder passa de 4,5:1 em página e cartão, mas fica em 3,9:1 (escuro) e 4,4:1 (claro) sobre cartão elevado (pendente). A garantia de 3:1 virá com a opção de alto contraste em Configurações > Aparência (issue própria). `globals-contrast.test.ts` cobre o placeholder.
