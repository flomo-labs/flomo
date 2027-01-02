# Componentes do Flomo

Parte do [design system](../design-system.md). Aqui ficam os primitivos (`src/components/ui/`, shadcn + Base UI) e os componentes compartilhados (`src/components/`). Tokens, temas, tipografia, ícones, estados e voz do texto estão no arquivo principal.

**Como ler:** cada componente tem "Para quê" e "Detalhes". `Poster`, `PosterCard` e `PosterRow` já separam **Visual** e **Comportamento**; as demais entradas ainda misturam os dois em "Detalhes". Cada PR que tocar um componente separa as entradas dele. Regras marcadas "Em transição (#N)" ainda não estão no código; vale o "Hoje".

**Entregue (#462, #463) para todos os componentes:** tamanhos de controle (`h-control*`, 28/32/36/40 e 44 no toque), raios nomeados (`rounded-field` 12, `rounded-card` 20, `rounded-sheet` 28, `rounded-poster` 12), elevação (`shadow-card`, `shadow-elevation-1/2`), camadas (`z-sticky/nav/overlay/toast`), durações (`duration-fast/base/slow` = 120/200/350ms) e tokens de cor nos dois temas. **Cartão** = `rounded-card bg-surface shadow-card`, sem borda; sem borda em campo e botão `outline` (fundo `field-fill`; o estado vazio é preenchido, #613). Valores soltos (`size-8`) que aparecem abaixo são os que o código ainda usa (#513); em dúvida vale o código e `docs/design-system.md`.

## Primitivos (`src/components/ui/`, shadcn + Base UI)

- **Button**: variantes `default` (magenta), `outline` (sem borda, fundo `field-fill`, igual aos campos; decisão do Renato de 2026-12-11, HIG), `ghost`, `destructive` (fundo `destructive/10`, 12% com o cursor, e texto vermelho, sem borda; todo botão precisa de fundo ou cor de ação, e `ghost` fica só para ícones em barras: "Remover foto" é `destructive`), `link`. Texto `font-semibold`. Respiro lateral: `sm` 14px, `default` 16px, `lg` 18px. O `sm` usa `text-xs`, porque o `cn` trata `text-caption` como cor e apagava o branco do botão principal (#575). Tamanhos: `xs` 28, `sm` 32, `default` 36, `lg` 40, `icon`/`icon-xs/sm/lg` (mesmas alturas). No toque vira 44px (`h-touch`). **Todo botão é pílula (`rounded-full`) por padrão, em todos os tamanhos** (#162); não repetir `rounded-full` na tela. Dentro de `button-group` os botões voltam a `rounded-field`. Ícone dentro: `data-icon="inline-start|inline-end"`.
- **IconButton** (`ui/icon-button.tsx`, #544): botão circular só com ícone, sobre o `Button` (sem marcação própria). `aria-label` obrigatório (em português). `tone="filled"` (padrão; usa o botão `outline`: fundo `field-fill`, sem contorno, igual aos campos, para telas comuns: voltar, mais) `tone="plain"` (sem fundo, só em ação repetida em cada linha de uma lista, como subir e descer do Personalizar) ou `tone="translucent"` (`bg-nav-surface`, `border`, `shadow-elevation-1`; sobre conteúdo que rola: rolar ao topo) ou `tone="contrast"` (`bg-foreground text-background`, `shadow-elevation-2`; sobre imagem, onde o translúcido some: setas do `PosterRail`; no toque só escurece, sem se mover). `size`: `default` 40 (`icon-lg`, a mesma altura dos campos e do botão `lg`), `sm` 32, `lg` 40 (todos 44 no toque) e `touch` (sempre 44, botão flutuante). O tom `translucent` mantém o contorno (precisa se separar do conteúdo que rola). O ícone entra como filho, sem classe de tamanho: 16px no mouse, 20px no toque. Aceita `render`/`nativeButton` do `Button` (link). Usado por `BackLink` e `ScrollToTopButton`. **Fora (de propósito):** o fechar da busca em tela cheia (#601), o "x" do `Dialog` e o menu "⋯" dos resultados seguem `outline`, o contorno intencional igual ao do Cancelar (#191); os botões de página da `PaginationNav` e do calendário do `DateField` seguem `Button`.
- **Badge**: pílula `h-5`, variantes `default`, `secondary`, `destructive`, `outline`, `ghost`, `link`.
- **PasswordInput** (`ui/password-input.tsx`, #676; usado por `PasswordField` e pela tela de entrar): `Input` com botão de olho à direita (`w-10`, `w-11` no toque) que alterna entre mostrar e ocultar; `aria-label` "Mostrar senha"/"Ocultar senha" e `aria-pressed`; ícones `eye` e `eyeOff`.
- **NoticeBanner** (`components/notice-banner.tsx`, #762; avisos em `src/content/notices.ts`, montado por `NoticeHost` só para quem está logado): aviso dispensável de uma linha (#1219), em superfície neutra (`Card` sem padding): a frase (`text-sm font-medium`, quebra só em tela muito estreita), a ação em link (`TextLink` sem sublinhado, cor de destaque, 44px no toque, que também dispensa) e o `IconButton` "x". Não há texto de apoio: o detalhe fica na tela para onde a ação leva, então a frase precisa se explicar sozinha. Flutua sobre a tela, sem empurrar o conteúdo (acima da barra de baixo no celular, no canto inferior esquerdo de `md` em diante), e só aparece na Biblioteca e no próprio perfil. Mostra um aviso por vez (o primeiro ainda não dispensado). A dispensa fica só no navegador (`localStorage`, por aviso) e, sem armazenamento, o aviso volta a cada visita. Só aparece depois de hidratar. Texto neutro: sem limites de idade nem regras (#757). Aviso com `feature` só aparece a quem tem a funcionalidade liberada (#731).
- **LibraryProgress** (`catalog/library-progress.tsx`, #761): barra de andamento de série sobre o `Progress` (que ganhou `indicatorClassName` e `trackClassName`), com a cor da situação (`progressTone`, em `domain/library/progress-tone.ts`): assistindo e quero ver = `primary` (rosa); em dia (todos os episódios lançados vistos, mesmo ainda em Assistindo, ou marcada como assistida) = `success` (verde); assistida e a série terminou ou foi cancelada (concluída) = `info` (azul); pausada = `warning` (laranja); abandonada = `destructive` (vermelho). `info` e `warning` são tokens novos (`globals.css`), só de preenchimento (não servem de texto). `overlay` põe a barra dentro do pôster, na parte inferior (`h-1.5`, trilha `bg-black/50`, preenchimento com degradê vertical `from-white/30` até `to-black/30` que dá volume à barra, #1219), sobre um degradê escuro suave (`from-black/50` até transparente, `rounded-b-poster`) que só existe onde há barra, para ler também sobre pôsteres claros. Vale na Biblioteca própria e na de outra pessoa (#889). Na própria, o cartão não repete "X de Y episódios" abaixo do título: a contagem vai no rótulo acessível da barra e no tooltip do pôster (`hint` do `PosterCard`, atributo `title`), e a visão Lista mantém o texto. Série sem episódio lançado fica sem barra e mantém "Sem episódios lançados". Na de outra pessoa, rótulo e tooltip trazem só a porcentagem.
- **FieldError**: `role="alert"`, texto `text-sm text-destructive` com ícone `alertCircle` preenchido (não depende só da cor, WCAG 1.4.1).
- **Input / Textarea / Checkbox / RadioGroup / Label**: campos de formulário (`Input`, `Textarea`) têm a aparência do campo de data (`DateField`): `Input`, `Select` e `DateField` em pílula (`rounded-full`) de 40px (`h-control-lg`; 44px no toque), a mesma altura do botão `size="lg"` que vai junto no formulário (todo botão de enviar de formulário usa `lg`; o de 36px fica para barras de ferramentas), `Textarea` com `rounded-card`, sem borda (HIG), fundo `field-fill`, `px-4`, texto `text-base`, foco com ring 3px, erro via `aria-invalid`. A busca usa `Input variant="search"` e mantém a aparência própria (`h-control`, `rounded-field`, mesmo fundo `field-fill`). O botão `outline` também usa `field-fill` sem borda, para ficar igual aos campos (ex.: busca e X do celular). Checkbox e RadioGroup seguem com `field-border` e `field`.
- **DataTable** (`ui/data-table.tsx`, #849): tabela de dados da administração, sem biblioteca. De `md` para cima é um `table` semântico (`caption` só para leitor de tela, `th scope="col"`) dentro de um `Card` `padding="none"`, linhas separadas por `divide-border`; abaixo de `md` cada linha vira um `Card` empilhado (título = coluna `primary` ou a primeira, pares rótulo/valor em `dl`, ações com `min-h-touch`, 44px; `collapsibleDetails` põe um `IconButton` com `chevronDown` (gira ao abrir, `aria-expanded`) que recolhe os detalhes; com `mobileActionsInTitle` a ação única sobe para a linha do título, ao lado do nome), sem rolagem horizontal (HIG). Colunas (`DataTableColumn`): `id`, `header`, `cell`, `sortValue` opcional (torna a coluna ordenável) e `primary`. Cabeçalho ordenável é um botão com `aria-sort`; o clique alterna crescente, decrescente e ordem original (`nextSort`), no navegador (`useSortedRows`/`sortRows`: sem diferenciar maiúsculas, números como número, vazio sempre no fim); se uma lista passar de poucas centenas de linhas, ordenar no servidor por `searchParams`. `actions(row)` desenha a célula de ações; `onRowClick` + `rowLabel` tornam o título da linha um botão que abre diálogo ou painel de detalhe (as ações não disparam o clique). Estado vazio: `Card` `raised` com o texto de `empty`. Linhas simples sem tabela (configurações) continuam em `ListGroup`/`ListRow`. Primeiro uso (#850): moderadores em `/admin/moderadores`, pessoa como coluna `primary` (ordenável), uma coluna com `Switch` por permissão e Remover em `actions` (`mobileActionsInTitle`: no celular o Remover fica ao lado do nome; `collapsibleDetails`: chevron que mostra/oculta os interruptores, recolhidos de início); no celular os interruptores viram pares rótulo/valor no cartão. Segundo uso (#851): as quatro listas de `/admin/acesso-antecipado` (`MemberList`, `RequestQueue`, `InviteCodeManager`, `FeatureStateList`). Membros e códigos usam `mobileActionsInTitle` + `collapsibleDetails` (Revogar/Desativar ao lado do nome, chevron para origem e data); pedidos têm Aprovar e Recusar (mesmo tamanho `sm`, no rodapé do cartão porque são duas ações); funcionalidades têm o estado como `Select` na própria célula, sem ações. O formulário de criar código continua acima da tabela. Terceiro uso (#852): as filas de `/admin/denuncias` (`ReportQueue`, `ContestQueue`, `SanctionContestQueue`) usam `onRowClick` + `rowLabel`: tocar na linha (ou no botão Ver detalhes, em `actions` com `mobileActionsInTitle`) abre o `QueueDetailDialog` (`moderation/queue-detail-dialog.tsx`), diálogo de detalhe com o conteúdo completo (motivo, comentário citado, mensagem da pessoa) e as ações no rodapé, ao lado de Fechar; escolher uma ação fecha o detalhe e abre o diálogo de motivo já existente. Colunas: alvo, tipo, motivo, data e status (denúncias); ação ou sanção, data e status (contestações). Status é um `Badge` `outline`; no celular o chevron recolhe tudo menos o título.
- **Switch** (`ui/switch.tsx`, #721): interruptor liga/desliga do Base UI, faixa de 50 × 30 `rounded-full` (alvo de toque de 44px pela área invisível), desligado `bg-switch-off`, ligado `bg-primary`, botão branco de 26px; usado em linha de `SettingsRows` com o rótulo (`Label`) e a ajuda à esquerda, salvando na hora da mudança (Configurações > Privacidade, atividade para quem segue e biblioteca no perfil; Configurações > Notificações; Perfil privado em Configurações > Perfil). A lista de interruptores é o componente `ShareSwitches` (`src/app/_privacy/share-switches.tsx`, #760): recebe as opções, os valores iniciais e a ação que salva; muda a tela na hora e desfaz com aviso se o servidor recusar; `ActivityShareSwitches` e `LibraryShareSwitches` são só a ligação com a ação de cada seção. O lembrete da data de nascimento é o `BirthDateReminder`. Ajuste com mais de um canal (Configurações > Notificações, #1220) usa um `SegmentedControl` "No app | Por e-mail" e uma linha com interruptor por assunto (`NotificationChannelSwitches`), nunca duas colunas de interruptores.
- **FormField / FieldError** (`ui/form-field.tsx`, `ui/field-error.tsx`, #542): rótulo (`Label`, `font-semibold text-muted-foreground`, #1220) + campo + ajuda opcional (`text-xs text-muted-foreground`) + erro opcional, com `gap-2`. Todo formulário monta rótulo e erro por aqui, não à mão. O campo entra como função (`{(control) => <Input {...control} />}`) e recebe `id` (liga o rótulo), `aria-describedby` (erro, ajuda e `describedBy` extra, nessa ordem) e `aria-invalid` (quando há `error` ou `invalid`). `FieldError` é `text-sm text-destructive` com `role="alert"` (anunciado ao aparecer) e some sem texto; para erro do formulário inteiro (não de um campo), usar `FieldError` solto. Props: `labelHidden` (rótulo só `sr-only`), `invalid` (marca o campo sem mensagem), `describedBy`, `className` (ex.: `flex-1` em linha com botão). `PasswordField` é um `FormField` com `Input type="password"`. **Fora (de propósito):** a busca (`search-form`, `SearchCombobox`), o comentário (`comment-form`: rótulo `sr-only` + contador e erro próprios), checkboxes com `Label` ao redor, o seletor de resultado da importação e o `DateField` (têm marcação própria).
- **DisclosureItem** (`ui/disclosure-item.tsx`, #1220): linha de lista que abre no lugar, com `details` e `summary` do navegador e `chevronDown` que gira. Usada dentro de `ListGroup`, na Ajuda (`HelpItem`) e nos avisos "Sempre ativos".
- **ListSection** (`list-section.tsx`, #1220): rótulo de grupo pequeno (`h2`), o conteúdo (em geral um `ListGroup`) e uma nota opcional abaixo. Usada na Ajuda e em Configurações > Notificações.
- **Tabs**: lista `bg-muted` com `p-[3px]`, `rounded-field`, altura `h-control` (36; 50 no toque), gatilho ativo `bg-field` + `text-foreground`; variante `line` com sublinhado.
- **RatingCard** (`app/_ratings/rating-card.tsx`, #286). **Visual:** `Card` `default` (#1217) com "Sua nota" à esquerda, estrelas `xl` à direita e o `ComparisonButton` na linha de baixo. Usado nas telas do título e do episódio e na folha dos Seguintes.
- **RatingComparison** (`app/_ratings/rating-comparison.tsx`, #286, "Tira-teima"). **Visual:** junto de "Sua nota" (telas de filme e de episódio), um `Button` `outline` `lg` na largura do cartão, com o ícone `compare` e o nome (o ícone nunca vai sozinho, para não ser lido como "pausar"), que abre um `Dialog` (folha de baixo no celular) com a pergunta, o progresso "Pergunta n de até 4", dois `ComparisonChoice` lado a lado (pôster inteiro como botão, nome e, no episódio, "T1 · E2"), "Gostei igual" (`secondary`) e "Pular" (`ghost`). **Comportamento:** a sugestão aparece em `StarRating` só de leitura, com rodapé "Agora não" e "Salvar nota". Nada é salvo sem o segundo. Fechar descarta a sessão. A nota do item comparado não é mostrada. Partes: `ComparisonButton` (o botão) e `ComparisonFlow` (perguntas e sugestão). Na folha dos Seguintes o fluxo ocupa o lugar do corpo da folha, com "Voltar", sem diálogo sobre diálogo.
- **ShareImage** (`story/share-image.tsx`, #1023). Conteúdo comum das folhas que compartilham uma imagem gerada no servidor: título, seletor, prévia 9:16, um `Switch` por dado escondível e o rodapé de compartilhar e baixar. Usado por `StoryShareDialog` e `RewatchShare`.
- **StoryShareDialog** (`story/story-share-dialog.tsx`, #957). **Visual:** `Dialog` (folha de baixo no celular) com `SegmentedControl` para o modelo, prévia 9:16 com altura que se ajusta para o rodapé caber na tela (de 12rem a 42% da altura) e `rounded-poster` (`Spinner` enquanto gera, erro com "Tentar de novo"), um `Switch` por dado escondível e rodapé com "Compartilhar" (principal) e "Baixar imagem" (`outline`). **Comportamento:** a imagem é pedida ao abrir e a cada troca, e o botão só habilita com o arquivo pronto (o iOS exige `navigator.share` logo após o toque). Sem suporte a compartilhar arquivo, fica só "Baixar imagem". Sem nota, o interruptor dela não aparece. Aberto pelo "…" do filme e do episódio assistidos.
- **Dialog** (folhas no celular e janelas no computador, #1214): abre e fecha com transição (`data-starting-style` e `data-ending-style`, `duration-fast`: a folha sobe, a janela cresce de 95%, parado com `prefers-reduced-motion`), nunca com keyframes, que piscavam ao fechar no meio da abertura (#1220). `bg-sheet`, um degrau abaixo dos grupos de dentro; `rounded-card` e `max-w-sm` no centro. **Cabeçalho (#416):** `DialogHeader` leva o título (`font-semibold`) e, na mesma linha, o fechar ("Fechar", `outline` `icon-sm`) quando a janela o tem; a descrição fica abaixo. No celular o título fica ao centro (#537), exceto na folha dos Seguintes, que desenha o próprio cabeçalho. **Rodapé (`DialogFooter layout`)**, que diz o que a janela faz: `default` (só leitura ou ações que não salvam) tem os botões na base e o fechar no topo; `bar` (algo a salvar: formulários, nota, filtros, Personalizar) não tem "x": no celular a saída (Cancelar, Voltar ou Limpar) fica à esquerda e a ação à direita, na linha do título, e, quando o título não cabe numa linha entre os dois (tela estreita ou texto longo), ele desce para baixo deles; no computador os dois vão para o rodapé, à direita. A saída é o primeiro filho, a ação o último, e o texto dos dois é curto ("Salvar", "Enviar"). O título também é curto ("Denunciar", "Feedback"): o nome da pessoa ou da função vai na descrição; `confirm` (confirmação ou lista de escolhas) não tem "x", põe título e descrição ao centro e os botões na base, empilhados no celular com a ação em cima. Botões de editar/excluir registro (`WatchRecordsDialog`): `size-8` no desktop, 44px no toque. No toque, os itens de `DropdownMenuCheckboxItem` têm `min-h-11`, como os do `Select`. Todo `DialogContent` é **bottom sheet no celular** (abaixo de `sm`: colado na base, largura total, `rounded-t-sheet` (28px), alça no topo que fecha ao arrastar para baixo, respeita a área segura, desliza de baixo) e centralizado de `sm` para cima (#115); sem prop, todos herdam. **Estrutura única (#903):** todo `DialogContent` é uma coluna sem padding própria com três partes. `DialogHeader` (**obrigatório**: título, botão de fechar ou ações, alça do bottom sheet, descrição curta e outros elementos opcionais; fixo no topo), `DialogBody` (**obrigatório**, o único que rola, com barra fina; leva texto, descrição das confirmações e formulários) e `DialogFooter` (**opcional**: fixo na base, fora da rolagem, borda superior só no computador). Sem rodapé, o corpo cuida da área segura do iPhone. Quando o rodapé fica dentro de um `form`, o `form` é `flex min-h-0 flex-1 flex-col` e envolve `DialogBody` + `DialogFooter`. Subtelas trocadas dentro do mesmo popup devolvem o trio completo (fragmento). `DialogHeader` aceita `closeLabel` (nome acessível do fechar) e fundo próprio (folha dos Seguintes: frame do episódio atrás do título). `DialogContent resizable` (folha de Atividade dos amigos no celular) abre com 60% da tela, a alça ajusta a altura até a tela toda e, abaixo de 30%, fecha. Em desenvolvimento, `DialogContent` avisa no console se faltar header ou body, e `dialog-structure.test.ts` barra cabeçalho sem corpo e popup do Base UI montado fora do `Dialog`. Altura máxima `90dvh` no celular e `100dvh − 2rem` no desktop, com rolagem própria (teclado aberto, zoom 200%). Rodapé: em linha no computador; no celular conforme o `layout`. **Cancelar** é sempre `Button variant="outline"` com `rounded-full` no rodapé.
- **CorrectionDialog** (`catalog/correction-dialog.tsx`, #92): casca dos diálogos de correção de quem administra, abertos pelo menu "⋯" do título: cabeçalho com explicação, `Spinner` enquanto lê, erro com "Tentar de novo" e a lista de `FilterOptionRow`. Usado por `GenreCorrectionDialog` (várias marcas) e `CategoryCorrectionDialog` (escolha única, com "Automática" na categoria calculada). Cada toque grava na hora, com aviso e "Desfazer". **Selo de categoria:** na página do título, `Badge` padrão (Novela, Anime, Programa de TV ou Documentário) antes dos gêneros, que seguem `secondary`.
- **Ação destrutiva sem volta** (`DeleteAccountDialog`, #73): botão `destructive` na página que abre um `Dialog`; o botão de confirmar só habilita depois de digitar uma palavra (o próprio @handle) e fica em `destructive`; se a entrada for antiga, o mesmo diálogo troca para o pedido de nova entrada, conforme as formas de entrar da conta (#200): campo "Senha" + botão `destructive` "Confirmar e continuar" para quem tem e-mail, botão do Google para quem tem Google; quando tem ambos, os dois botões ficam num rodapé só (os formulários ficam acima e os botões os acionam pelo atributo `form`), nunca dois rodapés. Essa nova entrada é o componente `ReauthPanel` (`_account/reauth-panel.tsx`), compartilhado com `ClearHistoryDialog` (#878, "Apagar meu histórico", Configurações > Conta): sem palavra para digitar, o diálogo lista em duas seções "Será apagado" e "Continua", **Cancelar** (`outline`, `rounded-full`) recebe o foco ao abrir (HIG: a ação segura é a padrão) e **Apagar meu histórico** é `destructive`; o diálogo não fecha durante a operação, mostra erro em `role="alert"` e, ao terminar, as quantidades apagadas com **Fechar**. Diálogo com muito conteúdo cresce em largura em vez de rolar: `sm:max-w-2xl!` (o `!` é necessário, porque o `cn` do projeto não resolve conflito e `sm:max-w-sm` vem depois no CSS) e as duas listas ficam lado a lado de `sm` para cima; a tela das listas é larga (`2xl`), a nova entrada usa `sm:max-w-md!` (cabem os dois botões do rodapé, que quebram de linha se faltar espaço) e o resultado usa a largura padrão; no celular segue a sheet de uma coluna. A seção "Apagar histórico" na página usa `SettingsSection destructive`, acima de "Conta".
- **Listas longas em `Select` e `DropdownMenu`:** o popup tem no máximo 18rem de altura (ou o espaço disponível, o que for menor) e rola por dentro, com barra fina e discreta (`scrollbar-width: thin`, `scrollbar-color` borda sobre transparente, o mesmo da faixa rolável do perfil), não a barra nativa. Os filtros do Descobrir mostram a escolha na hora (`useOptimistic`), sem esperar o servidor devolver a página.
- **Select** (#145): Base UI `Select`. Animação (`duration-base`, 200ms): o menu abre deslizando de cima, aparecendo e crescendo de 95% (`popup-motion` com `translate-y-2`) e fecha no caminho inverso; a seta do gatilho (`SelectChevron`, dois traços que se encontram no centro) passa de "v" a "—" e a "^" com o menu aberto (`data-popup-open` do gatilho): cada traço gira 90° em volta do centro, sem mudar a espessura, e o grupo sobe junto para ficar centrado (`duration-base`, `ease-standard`, 200ms, junto com o menu). Com `prefers-reduced-motion`, sem animação. Gatilho neutro `h-control` (36px; 44px no toque) com `chevronDown`; popup `rounded-card bg-popover`, `shadow-elevation-1`, `z-overlay`, itens de ponta a ponta como no `DropdownMenu` (`min-h-control`, 44px no toque, divisor `border`) com check no selecionado. Dentro de um título, o gatilho ganha as classes de pílula magenta (ver "Descobrir" em [`padroes-de-tela.md`](padroes-de-tela.md)).
- **Toaster** (`ui/sonner.tsx`, #148): avisos rápidos do Sonner, montado uma vez no layout raiz. No desktop (`md+`), canto **inferior** direito, 24px da base e da borda; no celular, no alto, `4.5rem` do topo (abaixo do cabeçalho `h-16`), largura da tela menos 16px de cada lado (embaixo ficaria sobre a barra de navegação). A posição troca por `matchMedia` no mesmo corte `md`. Aviso rápido neutro (#1214): fundo `popover`, borda `border`, `rounded-sheet` (pílula em uma linha), `shadow-elevation-2`; o ícone diz o resultado (`check` em `success-text`, `alertCircle` em `destructive` no erro) e a ação ("Desfazer") é texto em `accent-text`, sem fundo, 44px no toque. O Sonner anuncia o texto ao leitor de tela e respeita `prefers-reduced-motion`. Chamar com `toast.success(texto, { id })`: o mesmo `id` substitui o aviso em vez de empilhar.
- **Slider** (`ui/slider.tsx`, #437): slider do Base UI, de um ou mais pontos (`thumbLabels`, um nome acessível por ponto): trilha `bg-field-fill` de 6px, parte escolhida em `bg-primary`, ponto de 24px com alvo de toque de 44px. Usado por `RatingRangeFilter`.
- **Spinner** (`ui/spinner.tsx`): indicador de carregamento do shadcn: o mesmo arco do `Loader2Icon` do lucide (que o shadcn usa), desenhado como SVG próprio porque o ícone do projeto é o Ionicons e ele não tem um arco igual; `role="status"` "Carregando", gira só sem `prefers-reduced-motion`. Dentro de `Button` desabilitado, como na documentação do shadcn (`<Button disabled><Spinner />…</Button>`). Usado no `QuickAddButton` e no `QuickMark` (check do Seguintes).
- **Skeleton**: bloco `motion-safe:animate-pulse bg-muted rounded-field` (parado com `prefers-reduced-motion`); o formato vem do `className`. Padrão de carregamento em [`padroes-de-tela.md`](padroes-de-tela.md#carregamento-170).
- **DropdownMenu, Tooltip, Avatar, Progress (barra `h-1` `rounded-full`, preenchimento `primary`), Separator**. O `DropdownMenu` (menu da foto e "···" da landing) abre aparecendo, deslizando de cima e crescendo de 95% (`popup-motion`, 200ms `ease-out`) e fecha no caminho inverso. **Abrir e fechar de menu, lista, popover e dica** usa o utilitário `popup-motion`, uma transição sobre `data-starting-style` e `data-ending-style`: fechar no meio da abertura continua de onde parou. Animação por keyframes (`animate-in`/`animate-out`) nesses casos recomeça em opacidade total e o menu pisca (#1218). **Mesmo visual do popup do `Select` e do `Popover`** (decisão do Renato de 2026-12-11): fundo opaco `bg-popover`, sem desfoque nem transparência (nem no submenu), `rounded-card`, `ring-1 ring-foreground/10`, `shadow-elevation-1`, itens de ponta a ponta com `min-h-control` (44px no toque), `px-3.5`, `gap-2` e `text-sm`, divisor fino `border` entre eles, faixa de 6px (`foreground/5`) entre grupos, ícone à direita e ação destrutiva por último (#1214), destaque `foreground/10`. Sem animação com `prefers-reduced-motion`. **Toque (#784):** os menus continuam dropdown ancorado ao botão no celular e no desktop (o HIG reserva a folha de baixo, o action sheet, para escolhas ligadas a uma ação, como confirmar um descarte). O ajuste vive só no componente: itens, itens de rádio e de checkbox, gatilhos de submenu e rótulos com alvo de 44px em tela de toque (`pointer-coarse`), separadores e rótulos com mais respiro, `sideOffset` 8 para o dedo não cobrir o menu, `collisionPadding` 8 e `max-w-[calc(100vw-1rem)]` para não encostar na borda, e altura máxima pela área disponível (`--available-height`) em tela de toque, sem rolagem à toa. Telas não repetem `min-h-touch`, `max-md:rounded-none` nem `max-md:px-4` nos itens.

## Compartilhados (`src/components/`)

### `CaptchaField` (`auth/captcha-field.tsx`, #338)

- **Para quê:** verificação anti-robô (Cloudflare Turnstile) em todo formulário que manda senha ou pede e-mail de senha. Usar com o hook `useCaptcha` (`auth/use-captcha.ts`).
- **Visual:** invisível e fora do fluxo. Só aparece quando o Turnstile precisa de um toque, na largura do formulário, acima do `FieldError`, no tema do app.
- **Comportamento:** quem envia antes do token vê o botão em "Verificando..." (desabilitado) e o envio sai sozinho quando o token chega. Sem token em 30 s, o `FieldError` pede para recarregar a página.

### `Poster`

- **Para quê:** pôster TMDB
- **Visual:** 2:3, `rounded-poster` (12px), `bg-muted` sem imagem.
- **Comportamento:** `priority` só no pôster do topo da página do título (elemento do LCP), nunca em listas.

### `PosterCard`

- **Para quê:** cartão de grade
- **Visual:** pôster + título em até 2 linhas com altura fixa (`titleLines`, #1215) + ano (`year`, `text-xs muted`, colado ao título, opcional) + complemento, sem fundo nem borda. Usado nas prateleiras e na grade do Descobrir (#550). No Top 10, o número do ranking fica no canto inferior esquerdo do pôster (degradê `rank-from`/`rank-to`, 36px no celular e 60px no computador, sobre degradê preto) e o título fica abaixo, como nos outros. Na Biblioteca (própria e de outra pessoa) o título tem uma linha, com reticências (`titleLines={1}`), e não há ano. O Rewatch usa `titleLines="auto"`.
- **Comportamento:** o cartão todo é um link; no hover o pôster fica em `opacity-80`. `action` põe um botão no canto superior direito do pôster, fora do link (`QuickAddButton` `poster`), com o disco a 8px das bordas.

### `Card` (`ui/card.tsx`, #539)

- **Para quê:** todo cartão do app (linha, bloco, média, aviso). Não reescrever `rounded-card bg-surface shadow-card` à mão: usar `Card` ou, em link/botão que precisa parecer cartão, `cardVariants` no próprio elemento (evita aninhar interativos).
- **Visual:** `rounded-card`, sem borda. Variantes: `default` (`bg-surface shadow-card`), `raised` (`bg-surface-raised`, bloco secundário: médias, aviso do Descobrir), `highlight` (degradê suave do acento, `rank-from`/`rank-to` a 12%), `selected` (`surface-raised` + `ring-2 ring-accent-text`), `dashed` (borda tracejada, só para a área de soltar do import e o cartão do roadmap) e `destructive` (`bg-destructive/10`). Só tokens: vale nos dois temas.
- **Padding:** `padding` = `md` (`p-3`, padrão), `sm` (`px-3 py-2`, blocos compactos), `lg` (`p-4`) ou `none` (conteúdo cuida do espaço, ex. acordeão de temporada).
- **Comportamento:** `interactive` liga hover (`bg-muted/50`) e anel de foco visível. `render={<li />}`/`<article />`/`<aside />` troca a tag. Sem `CardHeader`/`CardContent` (nenhum uso real).
- **Biblioteca de outra pessoa fechada ou vazia:** `PersonLibraryNotice` (`_profile/`), um `EmptyState` só com ilustração e título, sem explicar o motivo (#757), no perfil e em `/@handle/biblioteca`.
- **Usado em:** `PosterRow` (via `cardVariants`), `RatingAverage`/`TmdbRating`, `DiscoverHint`, `CommentCard`, `SeasonAccordionItem`, cartão da busca, métricas do perfil e os esqueletos. **Cartão não entra em cartão:** dentro de um grupo (a temporada, com os episódios) os itens são linhas separadas por divisor fino (`divide-y divide-border`), como a lista agrupada do iOS; assim a divisão aparece nos dois temas (no escuro a superfície não tem sombra). Configurações e administração usam `SettingsRows`/`SettingsRow` (`src/components/settings-rows.tsx`, #572): linhas com divisor fino dentro do cartão da `SettingsSection`, sem `ListGroup` porque ele já é um cartão. Ficam fora (issues próprias): Biblioteca/perfil, `EmptyState` (já migrado, #613).

### `ListGroup` / `ListRow` (`ui/list-group.tsx`, `ui/list-row.tsx`, #545)

- **Para quê:** lista agrupada estilo iOS (configurações, menu de conta, linhas de ajuste). Um `ListGroup` é um único cartão (`cardVariants` com `padding="none"`, `overflow-hidden`). O divisor é um pseudo elemento de cada linha a partir da segunda, recuado até o começo do texto (`--list-inset`: 16px, ou 58px em linha com ícone; linha própria define o seu); as `ListRow` dentro não têm fundo nem borda próprios (cartão não entra em cartão). `render={<ul />}` no grupo e `li` nas linhas quando for lista.
- **Visual:** linha com ícone opcional (`icon`, 18px num quadrado de cantos arredondados, `size-7.5 rounded-sm bg-field-fill`), `title` (peso normal, trunca), `description` (`text-xs muted`), `trailing` (valor ou ação, `text-sm muted`) e `chevron` (seta de "abre outra tela"). `destructive` pinta de `text-destructive`.
- **Comportamento:** `min-h-13` (52px). `render={<Link href="..." />}` faz a linha inteira ser o link; com `render`, `interactive` liga sozinho (hover `bg-muted/50`, foco visível em anel interno). `titleClassName`, `descriptionClassName` e `chevronClassName` servem para ajuste por breakpoint.
- **Usado em:** `SettingsNav` (lista de grupos no celular; no desktop o mesmo componente vira a coluna lateral sem cartão). Fora desta entrega: menu da conta (`UserMenu`, itens do `DropdownMenu` com semântica de menu) e `SettingsSection` (cartão com formulário; migra na #572).

### `PosterRow`

- **Para quê:** linha de título
- **Visual:** `Card` padrão (via `cardVariants`; sem borda), pôster 64/80px (`md`) ou 48×72px (`sm`, linhas da fila e de Em breve, #1215), ação à direita (`trailing`).
- **Comportamento:** com `href` a linha inteira é um link; sem `href` é um bloco estático.
- **`plain`** (#1216): sem cartão próprio (`p-3`, `gap-3`), para dentro de um `PosterRowGroup`.

### `PosterRowGroup` (`catalog/poster-row-group.tsx`, #1216)

- **Para quê:** linhas de título em um cartão só: a fila de Seguintes, "Em breve" e o dia do calendário.
- **Visual:** `ListGroup` em `ul`, divisor do começo do texto até o fim da ação.
- **Comportamento:** cada `li` é `isolate`, para o `z-10` dos controles não passar por cima de nada fora da linha.

### `NextUpCard` (`app/_library/next-up-card.tsx`, #1216)

- **Para quê:** o primeiro item de "Para assistir".
- **Visual:** `Card` sem padding com a imagem de fundo do título (170px no celular, 330px no computador, ausente sem imagem), título, `PositionTag` com o nome do episódio e a duração ("Filme" no filme) e o `QuickMark` em botão grande "Marcar como assistido".
- **Comportamento:** o mesmo toque das linhas (`QueueTapTargets`): tela do episódio no celular, folha no computador. O nome leva ao título. Marcando, o botão fica verde com o spinner e depois "Assistido". No computador o destaque fica fixo abaixo do cabeçalho (`md:sticky md:top-20`) enquanto a fila rola.
- **Andamento da temporada** (#1222): em série, barra `Progress` e "3 de 9 episódios da temporada" (vistos e já lançados da temporada do próximo episódio), acima do botão.
- Na Biblioteca (#1228), `LibraryCaption` mostra abaixo do nome o episódio em que a pessoa parou ("T1:E4", o mesmo da fila de Seguintes) ou "Filme".

### Calendário de lançamentos (`app/_library/upcoming-calendar.tsx`, #742)

- **Para quê:** os lançamentos da biblioteca por dia, na aba "Em breve" dos Seguintes, de hoje em diante.
- **Visual:** no desktop (`md+`), o mês (`Calendar` num cartão) à esquerda e o dia escolhido à direita. No celular, a faixa de uma semana (`WeekStrip`) com a lista do dia embaixo. Cada dia com lançamento leva a quantidade num selo (`DayCount`, até "9+"). Os itens usam o `UpcomingCard`, o mesmo da lista.
- **Comportamento:** abre em hoje. Dias passados ficam desabilitados. Trocar de mês escolhe o dia 1 (ou hoje, no mês corrente). O nome acessível do dia traz a data por extenso e a quantidade, e o título do dia escolhido é anunciado. Cada mês é pedido uma vez, quando aparece.

### `Shelf` / `ShelfSkeleton`

- **Para quê:** lista do Descobrir
- **Detalhes:** `PosterRail` com um `PosterCard` por item; `ranked` = número do ranking no canto do pôster (`RankNumber`), título abaixo; `actions` = o "+" de cada pôster; o esqueleto tem uma linha só

### `PosterRail` (`catalog/poster-rail.tsx`, #1225)

- **Para quê:** lista de pôsteres em uma linha (`Shelf`, `TitleShelf`)
- **Visual:** no celular 3,3 pôsteres, 4,3 de `sm` e 6,4 de `lg` (o pedaço do próximo mostra que há mais), sem barra de rolagem. De `md` para cima, `IconButton` `contrast` `touch` de voltar e avançar nas bordas.
- **Comportamento:** desliza com `scroll-snap`; a seta da esquerda só aparece depois de avançar e a da direita some no fim. Cada toque na seta passa uma tela de pôsteres. Dentro de um `ShelfSection` aberto vira a grade de pôsteres, sem setas.

### `ShelfSection` (`catalog/shelf-section.tsx`)

- **Para quê:** título e lista de cada seção do Descobrir
- **Visual:** título `text-section-title-lg` com a seta na ponta direita da linha.
- **Comportamento:** a linha do título abre a lista inteira em grade, no celular e no computador, e a seta aponta para baixo. A seta só aparece quando há mais itens do que cabem na linha.

### `LoadingRegion` (`loading/`)

- **Para quê:** envolve qualquer esqueleto
- **Detalhes:** `role="status"` + `aria-busy` com "Carregando…" só para leitor de tela; os blocos ficam em `aria-hidden`. Some junto com o esqueleto, então o leitor anuncia o carregamento uma vez

### `PosterRowSkeleton`, `PosterGridSkeleton`, `TitleSkeleton` / `EpisodesSkeleton` / `EpisodeListSkeleton`, `ProfileSkeleton`, `LibrarySkeleton`, `PersonListSkeleton`, `MedalGridSkeleton`, `BackHeaderSkeleton`, `FormSkeleton` (`loading/`)

- **Para quê:** esqueletos por bloco de layout
- **Detalhes:** copiam fundo e sombra do cartão (`bg-surface shadow-card`), espaçamento e largura do componente real (`PosterRow`, grade da Biblioteca, cabeçalho do título, campos `h-control`; o `FormSkeleton` ainda usa `h-8`, #513) para não haver salto de layout; `ShelfSkeleton` segue na prateleira `SegmentedSkeleton` e `ListSkeleton` (#1220) reservam o seletor de visões e a lista em grupo. `NextUpSkeleton`, `PosterRowSkeleton` e `TitleSkeleton` seguem o formato atual das telas (seletor, destaque e fila, grupo de linhas e abas).

### `RouteProgress` (`loading/`)

- **Para quê:** `loading.tsx` de `configuracoes` (o `(publico)` não tem mais `loading.tsx` genérico, #400)
- **Detalhes:** barra `h-1` fixa no topo (`z-toast`), trecho `primary` que corre sobre trilha `primary/20`; parada e cheia com `prefers-reduced-motion` (`.route-progress-bar` em `globals.css`)

### `SegmentedControl`

- **Para quê:** troca de visão em pílula (Para assistir / Em breve e Lista / Calendário nos Seguintes, "Séries e filmes" / "Usuários" na Buscar, período das Estatísticas). Não filtra lista: filtro vai no padrão de [Filtros](#filtros-padrão-único).
- **Detalhes:**
  - uma opção ativa; estado fica na tela.
  - `fill` ocupa a largura toda, com as opções em partes iguais (visões de uma tela, como em Seguintes).
  - `tall` sobe a trilha para 40px no computador, quando há um botão redondo ao lado (Buscar).
  - Trilha `bg-field-fill` `rounded-full`, ativa em pílula neutra `bg-segment-thumb` com `shadow-elevation-1` e `text-foreground` semibold (o magenta fica para ação), inativas cinza.
  - A pílula é um indicador (`Tabs.Indicator` da Base UI) que desliza até a opção escolhida e acompanha a largura dela (`duration-slow`, 350ms, `ease-out`; sem animação com `prefers-reduced-motion`).
  - Opção pode vir `disabled` com `hint` (tooltip).
  - Opção com `icon` mostra só o ícone, e o `label` vira o nome para o leitor de tela (Lista / Calendário). Só para ícones de sentido conhecido.
  - Quando as opções não cabem na largura (ex.: serviços de importação no celular), a trilha rola na horizontal, sem barra, com degradê na borda direita enquanto houver mais à direita, e a opção escolhida é trazida para a vista. Solução provisória até a lista de serviços de importação (issue própria).
  - `Tabs` do shadcn continua só como base; telas usam o `SegmentedControl` (#122)

### `ThemeControl`, `ContrastControl`, `ThemeScript` (`theme/`, #462, #791)

- **Para quê:** escolha de tema em Configurações > Aparência (`/configuracoes/aparencia`) e aplicação do tema salvo antes da primeira pintura.
- **Visual:** um `SegmentedControl` com Automático, Claro e Escuro; sem estilo próprio.
- **Comportamento:**
  - A escolha fica em `localStorage` (chave `flomo-theme`, lógica pura em `src/lib/theme.ts`), por aparelho; guardar na conta pede migration e é outra issue. Sem escolha vale o Automático, que segue `prefers-color-scheme` e acompanha a troca do sistema com a página aberta.
  - `ThemeScript` (no layout raiz, via `useServerInsertedHTML`) troca a classe `dark` de `<html>` antes de a página aparecer, sem piscar; o `<html>` leva `suppressHydrationWarning` por isso. O servidor sempre emite o claro; quem não tem `localStorage` cai no Automático.
  - Visitantes não têm tela de Configurações: seguem o sistema.
- **Alto contraste:** `ContrastControl` é um `Switch` numa linha de `SettingsRows`, abaixo do tema. `ThemeScript` também marca `data-contrast` antes da primeira pintura. Regras em "Temas" no design system.

### `PageHeader` (#543)

- **Para quê:** o `h1` de toda tela (`src/components/page-header.tsx`): Seguintes, Descobrir, Buscar, Biblioteca, Configurações, Em breve, Sobre, Termos, Privacidade, Seguidores/Seguindo, Admin e as páginas de "não encontrado", incluindo o 404 geral (`src/app/not-found.tsx`, fora do cabeçalho do site). Títulos de seção continuam no `SectionHeader`.
- **Visual:** `text-page-title` (24/30px, 700), apoio opcional abaixo em `text-muted-foreground` (`gap-1`), `back` opcional à esquerda (`BackLink`) e `action` opcional à direita.
- **Comportamento:** a linha quebra (`flex-wrap`): o título (`flex-1 basis-48 min-w-0`, `break-words`) ocupa o que sobra e a ação desce, ainda à direita (`ml-auto`), quando não cabe, como em 320 px. Sem `"use client"`: serve páginas de servidor. Fora do componente (de propósito): o cabeçalho do perfil (com avatar; é um `Card` `padding="lg"` com `header` e, no perfil próprio, `IconButton` com lápis e rótulo "Editar perfil", #553; os números já são `Card`; a partir de `md` o cartão tem duas colunas (nome, nome de usuário, selos e contagens à esquerda, com espaço abaixo do nome de usuário para os links de redes; bio à direita), foto de 128 px a partir de `lg`, 96 px em `md` e 80 px no celular (as classes usam `data-[size=lg]:` para vencer o tamanho padrão do `Avatar`) e o nome na fonte da marca, `font-brand` 800 expandida), os painéis de entrar/redefinir senha (títulos dentro de cartão centrado) e a landing.

### `Prose`, `ProseSection` e `ProseSummary` (#674)

- **Para quê:** textos longos (Termos de uso, Política de privacidade, Sobre), em `src/components/prose.tsx`.
- **Visual:** `Prose` é uma coluna de leitura centralizada (`max-w-reading`) e dá a tipografia de lista e link; cada `ProseSection` é um bloco sem cartão, com `h2` (`text-section-title`) e o texto apagado (#1220); `ProseSummary` é um `Card` `highlight` com "Em resumo" no topo das páginas legais.

### `SectionHeader`

- **Para quê:** título de seção + ação opcional. Com `href` (e `linkLabel`) o título vira o link para a lista completa, com chevron (`SectionTitleLink`; Biblioteca no perfil, #552); a ação à direita (`wrap`: a ação fica à direita do título, na mesma linha, e desce (ainda à direita) só quando não cabe, como o select de tipo no celular quando o título é longo; o bloco da ação tem `min-w-0`, para uma ação que rola (`ScrollHintRow`) não passar da tela). No celular, o `ShelfSection` do Descobrir continua com o título como botão que expande/recolhe (chevron que gira), não link
- **Detalhes:** `size` `default` (`text-section-title`) ou `lg` (`text-section-title-lg`, Descobrir)

### `SettingsSection` (#256)

- **Para quê:** grupos de Configurações: Perfil (preview, nome exibido, bio, privado e nome de usuário), Formas de entrar, Conta
- **Detalhes:**
  - cartão `rounded-card bg-surface shadow-card p-5`, `gap-4`, título `h2` `text-lg font-semibold` + frase de apoio `text-sm muted`; cartões separados por `gap-8` (bem mais que o `gap-3` de dentro).
  - Subtítulos dentro do cartão são `h3` `text-base`, separados por `Separator`.
  - `destructive` põe um anel `ring-1 ring-destructive/50` (Conta, ação sem volta).
  - `titleOnlyOnDesktop` esconde o título no celular quando o `h1` da tela já diz o mesmo (Perfil, #1220).
  - Coluna de Configurações em `max-w-4xl` dentro de uma moldura `max-w-6xl` (mais larga que os formulários de `max-w-sm`; a administração usa a mesma moldura e as tabelas precisam dessa largura).
  - Versão "beta" fica fora, no rodapé

### `SettingsShell` + `SettingsNav` (`settings/`, #320)

- **Para quê:** moldura de Configurações
- **Detalhes:**
  - `/configuracoes` tem um grupo por rota (`/configuracoes/perfil`: cartão, nome, bio, perfil privado e nome de usuário; `/configuracoes/conta`: formas de entrar, troca de senha e excluir conta; `/configuracoes/privacidade`: pessoas bloqueadas com Desbloquear; `/configuracoes/notificacoes`: `SegmentedControl` "No app | Por e-mail", o grupo "Você escolhe" com um interruptor por assunto (salvo na hora) e o grupo "Sempre ativos" em linhas `DisclosureItem` que explicam cada aviso fixo, sem interruptor desabilitado (#827, #829, #1220); `/configuracoes/acesso-antecipado`: pedir acesso e usar código de convite, #450), listados em `settings-groups.ts`.
  - Desktop: coluna à esquerda (`16rem` em `md`, `22rem` em `lg`) com os grupos no mesmo cartão do celular (item atual `bg-surface-raised`, trocar de grupo usa `router.replace`) e "Sair" abaixo e conteúdo `max-w-4xl` à direita, sob Voltar e `h1`; `/configuracoes` salta para o primeiro grupo.
  - Celular (`< md`): `/configuracoes` mostra só a lista num grupo (nome, frase `text-xs muted` e seta) com "Sair" (`outline`, largura toda) abaixo (#1220). Cada grupo é uma tela, com o nome do grupo no título e Voltar para a lista.
  - Tela dentro de um grupo (`/configuracoes/importar/[servico]`): um Voltar só, para o grupo, em qualquer largura, e o grupo segue destacado na coluna (#792).
  - Lista que leva a detalhe (como no app Ajustes da Apple) no lugar de seletor segmentado quando as opções podem crescer.
  - Grupo novo = uma entrada em `settings-groups.ts` e uma `page.tsx`

### Importação (`components/import/` e `app/_import/`, #224)

- **Para quê:** a tela Configurações > Importar (`/configuracoes/importar`, só com a funcionalidade `importacao`).
- **Componentes (`components/import/`, sem ação de servidor):** `ImportServiceList` (uma linha por serviço com nome, situação e seta, em `SettingsRows` + `ListRow`, #792), `ImportSourceGuide` (passos de como obter o arquivo e formatos aceitos; serviços e textos em `import-sources.ts`), `ImportDropzone` (`label` com `input type=file` de verdade, `sr-only`, e arrastar e soltar; `Card` `dashed`, vira `selected` ao arrastar), `ImportProgress` (`Progress` com etapa, contagem e aviso de espera; `role="status"`), `ImportPreview` (lista `dl` com `divide-y`: Novos, Já existem, Para revisar, Fora, e "Vezes reassistidas" depois de "Já existem" quando há repetições; só contagens) e `ImportPendingRow` (item do arquivo, até 5 candidatos em `RadioGroup`, cada um com `Poster` `w92` de 48px, título com ano e, quando difere, "Título original: ..." (pendências antigas, sem pôster, mostram o espaço cinza), link "Nenhum desses: buscar outro título" que abre `Input` + "Buscar" `outline` (Enter também busca; os resultados entram no mesmo `RadioGroup`, depois dos sugeridos, com o estado em `role="status"`), "Confirmar" `default` (só quando há título para escolher) e "Ignorar" `outline`; pendência de episódio aparece como "Série do arquivo" com "Título (N episódios)", nunca com temporada e episódio; tamanho padrão: com `size="sm"` o `cn` do projeto perde o `text-primary-foreground` do `default`).
- **Com ação de servidor (`app/_import/`):** `ImportJobWatcher` (na lista, atualiza a situação quando o envio da fila termina), `ImportPanel` (fluxo de um serviço: arquivo, prévia, gravação, resultado), `ImportInvite` (cartão opcional na Biblioteca vazia que leva à tela), `ImportPendingList` (carrega a fila de um lote; cada ação vale na hora e é anunciada em `role="status"` `sr-only`) e `ImportBatchHistory` (uma linha por lote, data, origem, contagens e situação; "Revisar pendências" e "Desfazer importação" `outline`, este com `Dialog` de confirmação).
- **Regra de layout:** tudo dentro de `SettingsSection` (um cartão por assunto); listas internas usam linhas com divisor fino, **sem cartão dentro de cartão**.
- **Fora dos componentes:** leitura do zip e detecção do formato ficam em `src/lib/import/` (`fflate`, só no navegador).

### `UserAvatar` (`profile/user-avatar.tsx`, #745)

- **Para quê:** o avatar da pessoa em todo o app (menu da conta, cabeçalho do perfil, "Você aparece assim", listas de seguidores, seguindo, solicitações e bloqueados, comentários, atividade dos amigos, amigos do título, administração do acesso antecipado). Um lugar só para a regra "foto, ou iniciais".
- **Detalhes:** envolve o `Avatar` (mesmos tamanhos: `sm` 24 px, padrão `control-sm`, `lg` `control-lg`; telas que precisam de mais passam `className` com `size-*`, e `fallbackClassName` ajusta o tamanho da letra). Props `avatarUrl`, `displayName`, `handle` (as iniciais saem de `profileInitials`) e `initials` para forçar o texto (ex.: "?" no autor sem perfil legível). A imagem é um `<img>` simples com `referrerPolicy="no-referrer"` (o Google recusa certos referrers), sem o otimizador do Next: a foto já é pequena. Se a foto falha ao carregar, aparecem as iniciais. Fora do componente (de propósito): o avatar do elenco (foto do TMDB, inicial do ator).

### `AvatarEditor` e `AvatarCropDialog` (`_profile/avatar-editor.tsx`, `profile/avatar-crop-dialog.tsx`, #745)

- **Para quê:** bloco "Foto" em Configurações > Perfil, logo abaixo de "Você aparece assim".
- **Detalhes:** `UserAvatar` `size-20` à esquerda; à direita a ajuda em `text-sm muted` e os botões `sm`: "Escolher foto"/"Trocar foto" (`outline`) e, havendo foto, "Remover foto" (`ghost`). Escolher abre o diálogo de recorte (`Dialog`): quadrado de 256 px (prévia desenhada num `canvas`, com a mesma conta do recorte final) com a foto recortada em círculo (`rounded-full`, `ring-border`), arrastar move (`touch-none`, ponteiro capturado) e um controle `range` (1x a 3x, `accent-primary`) amplia mantendo o centro; a conta fica em `lib/avatar-crop.ts` (a imagem nunca deixa borda vazia). Confirmar gera um JPEG de 512 px no navegador e envia (botão com `Spinner` enquanto envia); avisos por `toast` (sucesso e erro). Depois do envio o cartão "Você aparece assim" já mostra a nova foto.

### `IdentityPreviewCard` (`_profile/identity-preview.tsx`, #256)

- **Para quê:** topo de Configurações, "Você aparece assim"
- **Detalhes:** `Card` `variant="raised"` `padding="lg"` (`section`, dentro do cartão Perfil) com `UserAvatar` `size-14` (foto ou iniciais do nome exibido), "Você aparece assim" em `text-xs muted`, nome em negrito e `nome de usuário` em `text-sm muted`. Reage ao que se digita nos dois formulários (nome e nome de usuário) por um contexto (`IdentityPreviewProvider`); sem o provedor (ex.: `/cadastro`), os formulários funcionam e o cartão não aparece

### `FollowButton`, `FollowRequests` (`follow/`, #76)

- **Para quê:** perfil de outra pessoa (botão no cabeçalho) e perfil próprio (solicitações pendentes)
- **Detalhes:**
  - `FollowButton`: `Button` `sm` (no cartão do perfil, `lg`, a altura do botão "…"), `default` (magenta) em "Seguir" e `outline` em "Seguindo"/"Solicitado"; no cartão do perfil usa `pill` (pílula `rounded-full`, "Seguindo"/"Solicitado" em `outline`, o mesmo cinza do botão "…" ao lado), com check em "Seguindo", embaixo do cartão (largura toda no celular, à esquerda no computador); clicar em "Seguindo" abre `UnfollowDialog` (confirmação "Deixar de seguir {nome}?", rodapé **Cancelar** `outline` e **Deixar de seguir** `destructive`), enquanto cancelar "Solicitado" age direto; quando a pessoa já segue quem está logado, "Seguir" vira "Seguir de volta" (`followsYou`, #297) e o cabeçalho mostra o `FollowsYouBadge` "Segue você" ao lado do @handle (só vínculo aceito); `Spinner` e desabilitado durante a ação; avisos por `toast`.
  - `FollowRequests`: seção `h2` "Solicitações para seguir (N)" com linhas de `PersonRow` (nome, @handle e botões `sm` Aceitar `default` / Recusar `outline`). Some quando vazia

### `FeatureStateList`, `MemberList`, `RequestQueue`, `InviteCodeManager`, `GrantAccessForm`, `PersonIdentity`, `NoticeEmailList`, `SendNoticeDialog` (`early-access/`, #450)

- **Para quê:** `/admin/acesso-antecipado`, cada um dentro de um `SettingsSection`
- **Detalhes:**
  - `PersonIdentity`: `Avatar` (foto ou iniciais), nome exibido em `font-medium` e nome de usuário `text-sm muted` abaixo; quem administra vê de qualquer perfil, também privado.
  - Linhas `rounded-card bg-surface shadow-card p-3` com nome à esquerda e ação à direita (`Select` do estado; `Button` `sm` `outline` Revogar/Recusar/Desativar, `default` Aprovar); avisos por `toast`; vazio em `text-sm muted`; o código recém-criado aparece em bloco `rounded-card bg-muted/50 p-3` com `Copiar` e só nessa tela.
  - `FeatureStateList` tem a coluna "Neste estado desde", com a data curta e os dias corridos ("Sem data" quando desligada ou sem registro).
  - `NoticeEmailList` (seção "E-mails de aviso"): `DataTable` com o aviso e quantas contas faltam, "Testar em mim" (`sm` `outline`) e "Enviar a todos" (`sm` `default`, desabilitado enquanto a funcionalidade não vale para todos). A seção some quando não há aviso por enviar. Mudar uma funcionalidade com aviso para "Para todos" abre o mesmo `SendNoticeDialog` ("Liberar e enviar"). O envio a todos confirma no `SendNoticeDialog` e mostra `Spinner` no botão enquanto roda.
  - Textos vêm de `messages` (`acessoAntecipado.admin`) e entram por `labels`

### `RedeemCodeForm`, `RequestAccessCard` (`early-access/`, #450)

- **Para quê:** Configurações > Acesso antecipado
- **Detalhes:** Campo do código com ajuda `text-sm muted` que vira erro `role="alert"` `text-destructive` (mensagem única para código recusado); o cartão mostra o estado do pedido ou o botão de pedir

### `AccountSanctions`, `AccountSearch`, `RestrictedAccountList`, `RestrictionBadge` (`moderation/`, #964)

- **Para quê:** `/admin/contas`, sanção sem denúncia e desfazer sanções
- **Detalhes:**
  - `AccountSanctions` monta duas `SettingsSection` (busca e contas com restrição) e um único `SanctionDialog` para as duas.
  - `AccountSearch`: campo e botão `lg` na mesma linha a partir de `sm`; o erro (`FieldError`) fica abaixo da linha, para o botão não sair do alinhamento. O resultado mostra `PersonIdentity`, a situação e o botão "Sanções"; no celular a pessoa fica numa linha e a situação com o botão na outra.
  - `RestrictedAccountList`: `DataTable` (conta e restrição) com `onRowClick` e `mobileActionsInTitle`; `PaginationNav` quando há mais de 100 contas (o total não é conhecido, então só a página seguinte é oferecida).
  - `RestrictionBadge`: "Suspensa até ..." (`outline`), "Banida" (`destructive`) ou "Sem restrição em vigor" em `muted`; sempre com texto.

### `IdeaModeration`, `PendingIdeaList`, `PublishedIdeaList`, `IdeaActionDialog` (`moderation/`, #934)

- **Para quê:** `/admin/ideias`, fila, andamento e ordem das ideias de /em-breve
- **Detalhes:**
  - `IdeaModeration` monta três `SettingsSection` (em análise, publicadas e lançadas) com listas em `DataTable`, e `IdeaSummary` (título e descrição) na célula principal.
  - `PendingIdeaList`: Publicar à vista e um menu "…" com Fundir e Recusar (destrutiva).
  - `PublishedIdeaList`: subir e descer (`IconButton`) no lugar de arrastar, e "Alterar" para o andamento. Sem ordenação por coluna, para a tela mostrar a ordem da página.
  - `IdeaActionDialog`: casca dos diálogos (`IdeaDeclineDialog`, `IdeaMergeDialog`, `IdeaStatusDialog`, `IdeaOrderReset`).

### `AdminNav` (`admin/`, #450)

- **Para quê:** menu de `/admin`
- **Detalhes:** Mesmo molde do `SettingsNav` (#850): lateral (`md:w-56`) com item atual `bg-muted font-medium`; no celular, lista de linhas com seta (`ListGroup`/`ListRow`), sem rolagem lateral, que só aparece em `/admin`; a moldura (`AdminShellFrame`, `admin/`) tem o título "Administração" com Voltar (`PageHeader`, igual a Configurações; as páginas das seções não repetem o título), cada seção é uma tela com Voltar para a lista, e no desktop `/admin` abre na primeira seção. Só lista seções que o cargo permite (`domain/admin/sections.ts`)

### `NotificationBell`, `NotificationList`, `NotificationRow` (`notifications/`, #826)

- **Para quê:** central de notificações. O sino fica na pílula do cabeçalho, entre a busca e a foto, e abre um painel suspenso. A página `/notificacoes` usa a mesma lista (`NotificationsPageList`)
- **Detalhes:**
  - Sino: `Popover` com o ícone `notifications` (cheio com o painel aberto), alvo de 44 px, selo `bg-primary` com a contagem (`h-4 min-w-4`, `text-nav-label` com algarismos tabulares, sem contorno, no canto do ícone, "99+" acima de 99, só visual) e nome acessível "Notificações, N não lidas". Substitui o ponto provisório (`NotificationDot`, #353) do menu da conta.
  - Painel: título "Notificações", "Marcar todas como lidas" (desligado sem não lidas), lista com rolagem (`max-h` de 34 rem), rodapé "Ver todas" que leva a `/notificacoes`. No celular ocupa a largura da tela. Abrir NÃO marca nada como lido. Só tocar na linha ou em "Marcar todas".
  - Linha: foto de quem agiu (ou o ícone do sino nos avisos da moderação), frase com o nome em negrito, hora relativa ("há 2 h", data completa no `title`) e, se não lida, ponto `bg-primary` mais texto em semibold (o estado não depende só de cor). A linha inteira é o alvo (`min-h-touch`). Pedido de seguir traz Aceitar e Recusar na linha e depois vira "Você aceitou o pedido de …".
  - Estados: esqueleto (4 linhas), vazio (ícone, "Nada por aqui ainda" e apoio), erro com "Tentar de novo" e "Ver mais" por cursor.
  - Contagem: vem do servidor (cache de cerca de 60 s por pessoa), é buscada de novo a cada navegação e quando a aba volta a ficar visível (no mínimo a cada 60 s). Não há timer em segundo plano. O estado compartilhado entre sino e página fica em `unread-store.ts`.
  - O item "Solicitações para seguir" e o dos avisos da moderação continuam no menu da conta, agora sem o ponto na foto.

### `PersonList`, `PersonRow`, `FollowCounts` (`follow/`, #299)

- **Para quê:** listas de seguidores e de seguindo (`/@handle/seguidores`, `/@handle/seguindo`), solicitações pendentes e contagens do perfil
- **Detalhes:**
  - `PersonRow`: a linha única de pessoa (#1219): foto, nome (`font-semibold`), `@handle` `text-sm muted`, o `badge` opcional abaixo ("Segue você", `FollowsYouBadge`, pílula `accent-text/12`) e, à direita, os botões (`children`), que descem para outra linha só em tela muito estreita. A foto e o nome são link para o perfil.
  - `PersonList` é o `ul`: as linhas formam um cartão (`rounded-card`, `bg-surface`) com divisórias recuadas até o texto. No computador, duas colunas lado a lado, em ordem de leitura.
  - Página da lista: `BackLink` para o perfil, `h1` com o nome da pessoa e abas com as contagens (`FollowTabs`, `SegmentedControl` `fill`, #1229) no layout das duas rotas, parados na troca de aba, na largura toda da página (sem `max-w-reading`), 30 por vez com rolagem infinita, `EmptyState` quando vazia e aviso em `muted` quando a lista é fechada.
  - `FollowCounts`: duas contagens `text-sm` sob o @handle do perfil, número em negrito + rótulo `muted` ("12 seguidores", "3 seguindo"); links para as listas, ou só texto quando o perfil é privado e a lista é fechada para quem vê

### `InfinitePersonList`, `PersonActions`, `RemoveFollowerDialog`, `useFollowToggle` (`follow/`, #352)

- **Para quê:** listas de seguidores e de seguindo (`/@handle/seguidores`, `/@handle/seguindo`), à direita de cada pessoa
- **Detalhes:**
  - `PersonActions`: botão `sm` em pílula (Seguir em magenta, "Seguindo"/"Solicitado" em `secondary`) e, só na lista de seguidores do próprio dono, o menu "⋮" (`ellipsisVertical`, 32px, 44px no toque, `aria-label` "Mais opções para {nome}") com "Remover seguidor".
  - Itens: Seguir / Seguir de volta / Deixar de seguir / Cancelar solicitação (mesma lógica do `FollowButton`, em `useFollowToggle`) e, só na lista de seguidores do próprio dono, **Remover seguidor** (`destructive`), que abre `RemoveFollowerDialog` (título "Remover {nome} dos seus seguidores?", explica que a pessoa deixa de seguir, não é avisada e pode pedir de novo; rodapé com **Cancelar** `outline` e **Remover** `destructive`).
  - Não existe na lista de seguindo nem no perfil de outra pessoa.
  - Avisos por `toast`.
  - Nas duas telas o cabeçalho é o nome da pessoa com o `BackLink` na mesma linha e, abaixo, as abas. A troca de aba substitui a entrada do histórico, para Voltar levar ao perfil.
  - `InfinitePersonList` é a lista dessas duas telas, com rolagem infinita: 30 pessoas por vez, o primeiro trecho vindo do servidor e os seguintes pedidos quando o fim da lista chega a 400px da tela (`IntersectionObserver`); `Spinner` centralizado enquanto carrega e, se falhar, aviso `text-sm text-destructive` com botão `outline` `sm` "Tentar de novo"; sem paginação por links.
  - Também é a lista da aba **Pessoas** da busca (#357): `source={{ type: "search", query }}` troca de onde vêm os trechos (20 por vez) e o cursor, o resto é igual; no resultado há só o botão de seguir

### `ReportButton` e `ReportDialog` (`report/`, #483, #796)

- **Para quê:** cada comentário de outra pessoa (à direita das curtidas, `ReportButton`) e o perfil de outra pessoa (item Denunciar do menu "…" do cartão, que usa `ReportDialog` direto)
- **Detalhes:**
  - `ReportButton`: `Button` `ghost` `sm` (`text-muted-foreground`) com ícone `flag` e rótulo "Denunciar", que abre o diálogo.
  - `ReportDialog` (controlado por `open`/`onOpenChange`, fora do menu, que desmonta ao fechar): `Dialog` com título "Denunciar" e, no texto abaixo, o que está sendo denunciado ("Comentário de {nome}." ou "Perfil de {nome}."), `RadioGroup` com os seis motivos da lista fixa (nenhum marcado de início), `FormField` com `Textarea` opcional (500 caracteres) e rodapé com **Cancelar** `outline` e **Enviar** (desabilitado sem motivo, com `Spinner` enquanto envia).
  - Resultado por `toast`: sucesso, limite excedido e falha genérica (a mesma para alvo inexistente, bloqueio e perfil privado); sem login leva a `/entrar`.
  - Textos em `Report` (`messages/pt-BR.json`), montados por `reportLabels` (`app/_report/labels.ts`)

### `SearchKindTabs` (`catalog/`, #357)

- **Para quê:** `/buscar`, abaixo do campo de busca
- **Detalhes:** `SegmentedControl` (pílula `rounded-full`, ativa em magenta) com "Séries e filmes" e "Usuários" (nomes iguais aos do menu de sugestões; "Pessoas" sugeriria também atores e diretores); o termo continua e a escolha vai na URL (`?tipo=pessoas`), trocar de aba volta à primeira página. Aba Usuários: termo com menos de 3 letras mostra um aviso `muted` em vez da lista; sem resultado, `EmptyState`; sem login, leva a `/entrar`

### `SearchMediaFilter` (`catalog/`, #107)

- **Para quê:** `/buscar`, aba Títulos, na mesma linha das abas Séries e filmes/Usuários, à direita delas (sem espaço, como no celular, desce para a linha de baixo), acima dos resultados
- **Detalhes:**
  - `FilterMenu` (botão "Filtros") com um grupo só, "Tudo", "Séries" e "Filmes", pelo padrão de [Filtros](#filtros-padrão-único) (#899).
  - Filtra por tipo de catálogo; o termo continua e a escolha vai na URL (`?midia=series` ou `?midia=filmes`; Tudo não leva parâmetro), trocar de filtro volta à primeira página e a paginação mantém o filtro.
  - Uma nova busca feita pelo campo do cabeçalho ou do celular mantém o filtro (na aba Usuários, mantém a aba), também sem JavaScript, por campos escondidos (`SearchStateFields`).
  - Sem resultado no filtro, a mensagem cita o tipo e sugere Tudo; página além do fim mostra "Não há mais resultados nesta página" e um botão `outline` "Voltar à primeira página".
  - Não aparece na aba Usuários

### `DiscoverHint` (`catalog/`, #419)

- **Para quê:** `/buscar`, aba Séries e filmes, primeira página, acima da contagem de resultados
- **Detalhes:**
  - `aside` `rounded-card bg-surface-raised p-3` em `flex-wrap`: texto `text-sm` com os filtros entendidos (`Tipo · gênero · década/ano`, mesmo formato do aviso de lista vazia) e `DiscoverHintLink` (`Button` `outline` "Ver no Descobrir") à direita; abre `/descobrir?...` (`lib/discover-hint.ts`: puro, só vale quando todas as palavras são gênero, tipo, ano, década ou conectivo; até 2 gêneros; ano ou tipo sozinhos não valem).
  - Sem resultado, o mesmo botão vai no `EmptyState` da busca.
  - A busca por título não muda

### `ProfileActionsMenu`, `PeopleActionList` (`profile/`, `settings/`, #298, #800)

- **Para quê:** perfil de outra pessoa (menu "…" no canto superior direito do cartão) e Configurações (grupo Privacidade, seções "Pessoas silenciadas" e "Pessoas bloqueadas")
- **Detalhes:**
  - `ProfileActionsMenu` (`profile/`): `IconButton` "…" (`ellipsisHorizontal`) com `DropdownMenu` de **Silenciar** (ou **Deixar de silenciar**, sem diálogo, some com a pessoa bloqueada e não silenciada), **Bloquear** (ou **Desbloquear**) e **Denunciar** (abre o e-mail de contato já preenchido, com o endereço da página lido no clique). Bloquear abre `Dialog` de confirmação fora do menu (título "Bloquear {nome}?", explica que o vínculo de seguir some nos dois sentidos, que a pessoa deixa de ver o perfil e que desbloquear não restaura o vínculo; rodapé com **Cancelar** `outline` e **Bloquear** `destructive`).
  - Bloqueada a pessoa, o item vira "Desbloquear" (age direto, sem diálogo) e o `FollowButton` some; não existe no perfil próprio.
  - `PeopleActionList`: lista `ul` de cartões `rounded-card bg-surface shadow-card p-3` (avatar de iniciais, nome, @handle e botão `sm` `outline` que desfaz), no mesmo desenho de `FollowRequests`; vazia mostra o texto da seção ("Você não bloqueou ninguém.", "Você não silenciou ninguém.") em `text-sm muted`.
  - Avisos por `toast`

### `ScrollHintRow`

- **Para quê:** faixa que rola para o lado só no celular (números do perfil)
- **Detalhes:**
  - abre com o item `aria-current` centralizado; mede de novo quando a faixa ou o conteúdo mudam de tamanho (`ResizeObserver`, filhos e netos, `border-box`), não só no `resize` da janela, para a seta aparecer quando o conteúdo cresce depois de carregar; degradê largo (`from-background`, 96px, `z-20` para cobrir conteúdo com camada própria, como as opções do `SegmentedControl`) com seta `chevronForward` na borda direita, que some no fim; depois de deslizar aparece o espelho na borda esquerda (`chevronBack`, degradê `to-r`), que some de volta no início (#774); o último item aparece cortado de propósito.
  - A partir de `md` não rola e sem degradê.
  - `as` (`div` ou `nav`), `ariaLabel` opcional
  - `bleed`: dá folga vertical (`py-5` com `-my-5`) só no celular para a sombra dos cartões (`shadow-card`, tema claro) não ser cortada pelo `overflow`; usado nas métricas do perfil

### `SeasonAccordionItem`, `SeasonAccordionToggle` (`catalog/`, #255)

- **Para quê:** sanfona de temporadas da tela do título (no lugar dos chips); ocupa a largura toda da coluna (sem `max-w-reading`, como a lista de episódios)
- **Detalhes:**
  - `div` `rounded-card bg-surface shadow-card`.
  - Cabeçalho: chevron no meio da altura (gira 90° aberto) e, ao lado, o nome "Temporada N" (`font-semibold`) num botão (`aria-expanded`/`aria-controls`, Enter e Espaço nativos, foco visível) esticado por cima de toda a área à esquerda (chevron, nome e barra; 44px de toque); ao lado do nome, a média do Flomo da temporada ("★ 4,5" em `--rating`, só sobre `surface`, e a contagem de notas lida pelo leitor de tela; sem nota, some) (#1215); sob o nome, barra `Progress` fina (112px, verde `success` com a temporada completa) com "12 de 24" (sem login ou nos Especiais, só "N episódios") e o balão de comentários com a contagem em texto (alvo de 44px); à direita `actions`, centradas na vertical com título + barra.
  - Aberta, o cabeçalho fica fixo no topo (`sticky top-0`, fundo `bg-surface`) enquanto os episódios da temporada rolam.
  - Uma aberta por vez, e a abertura vive na URL (`?temporada=N`; `fechadas` = nenhuma; `replace`, sem rolar), então só o painel aberto é renderizado: abre sozinha a da URL ou a primeira com episódios lançados pendentes (tudo visto = a primeira).
  - Painel `role="region"` com os episódios.
  - **Linha de episódio** (#1215): número e título; data de estreia, duração, média do Flomo ("★ 4,5 · 3 notas") e comentários; no visto, as estrelas da pessoa (ou "Sem sua nota"), que abrem a folha da nota, e "Assistido em {data}", que abre os registros; à direita o `WatchCircleButton` (36px, 44px no toque). A linha toda abre a tela do episódio, onde fica a sinopse.
- **WatchCircleButton** (`_library/watch-circle-button.tsx`, #883, #1215): visto = círculo verde (`success`) com check; não visto = círculo neutro com check. Na lista ao lado do episódio (`SeasonEpisodeList`), o que não foi assistido fica sem marca. 36px na linha de episódio (`icon`) e 40px na fila (`icon-lg`), 44px no toque.
  - O título da seção traz a contagem em `text-muted-foreground`: "Temporadas (8)"

### `TitleTabs` e `CompactTitleBar` (`catalog/`, #1217)

- **Para quê:** abas da tela do título (série: Episódios, Sobre, Comentários; filme: Sobre, Comentários) e barra do celular depois de rolar (título e episódio)
- **Detalhes:**
  - `TitleTabsProvider`, `TitleTabsControl` (`SegmentedControl` com `fill`) e `TitleTabPanel`: cada bloco diz em que aba aparece e a ordem das colunas não muda. `TitleTabElsewhere` é o que acompanha as outras abas na lateral do desktop. Fora do provider os blocos aparecem sempre. A aba escolhida não vai para a URL. Com `desktopAlways`, o bloco continua na lateral do desktop em qualquer aba (se não estiver vazio).
  - `CompactTitleBar`: fixa no topo, abaixo de `md`, em `z-nav` e fundo opaco, só depois que o cabeçalho da tela sai por cima. Voltar, nome em uma linha e o menu.

### Tela de episódio: `SeasonEpisodeList`, `SeasonNavLinks`, `SeasonRatingChart`, `EpisodeMenu` (`episode/`, #561)

- **Para quê:** tela própria do episódio em `/episodio/[id]` (linkada do nome do episódio na página do título e do próximo episódio nos Seguintes), seguindo os exemplos visuais aprovados
- **Detalhes:**
  - Layout (`lg+`): grade `minmax(0,1fr) + 22rem`; a coluna principal tem o cabeçalho (só na largura dela), as reações, a sinopse (recolhida) e os comentários; a lateral tem o botão de marcar, a média do Flomo, "Sua nota" e a lista da temporada (`SeasonEpisodeList`), alinhada ao topo da página (#1217). No celular, uma coluna na ordem cabeçalho, anterior e próximo, marcar, média, sua nota, reações, sinopse e comentários.
  - Cabeçalho (#1217): `HeroFrame` (`components/catalog/`), o mesmo da tela do título. Na imagem, o `BackLink` e o menu nos cantos e, embaixo à esquerda, a linha "Série · Temporada N · Episódio M" (a série é link), o nome (`text-page-title`) e "Exibido em data · duração". Sem nome, o título é "Episódio M". Abaixo de `lg` a imagem vai de borda a borda e se dissolve no fundo da página, sem entrar sob o cabeçalho fixo do app. De `lg` em diante fica na coluna, com cantos de cartão (`lg:min-h-80`). Sem imagem, cartão com o degradê do acento. Não usa `PageHeader`.
  - Espaçamento: 12px entre cartões e 24px antes de cada seção com título, no celular e na lateral do desktop (o esqueleto segue o mesmo).
  - Anterior e próximo (só no celular, `lg:hidden`): `SeasonNavLinks` com "‹ Episódio 1" e "Episódio 3 ›", passando para a temporada vizinha na ponta ("T2 E1").
  - Depois de rolar, no celular, `CompactTitleBar` com voltar, nome do episódio e o menu.
  - Marcar: `WatchControl`/`WatchSlot` com `layout="page"`: botão grande de destaque (`h-12`, texto `base` em negrito, check, sombra) "Marcar como assistido"; depois de visto, botão `secondary` com fundo levemente verde nos dois temas (`bg-success/12`, `text-success-text`, sem borda, #1217) "Assistido em data" (com a contagem a partir de 2 vezes, "Assistido 3× · data"); clicar nele abre um diálogo com "Trocar a data assistida" (abre direto a troca da data do registro mais recente), "Registro de datas assistidas" (abre a lista de registros, onde cada um se edita ou apaga), "Ver de novo" e "Desmarcar" (não há botão Desmarcar solto). Visitante vê o mesmo botão grande levando a entrar.
  - Nota (#928, igual à tela do filme): a média do Flomo em cartão (`RatingAverage card`, "Sem notas ainda" quando vazio) logo abaixo do botão de marcar e, ao lado dela no desktop (`lg:grid-cols-2`, mesma altura) ou abaixo no celular, "Sua nota" (`RatingSlot` `showLabel` `layout="page"`: cartão `default` com o rótulo à esquerda e as estrelas grandes à direita, `StarRating` `card`). Só aparece com o episódio visto. Tocar de novo na nota marcada a remove (`onReselect`). A nota do TMDB do episódio e os amigos que o viram dependem de dados que o catálogo e o banco ainda não têm (issues próprias). Sinopse com `ExpandableText` (4 linhas e "Ver mais").
  - Menu "..." (`EpisodeMenu`, `IconButton` no canto oposto ao voltar, em episódio visto ou não): "Remover minha nota" (só com nota) e "Ver o título".
  - `SeasonEpisodeList`: título "Temporada N · X de Y vistos" (`text-section-title`; sem login, "Y episódios") e, abaixo, número, nome, duração e círculo com check nos vistos; o atual sobre `bg-surface-raised`; as linhas ficam num `ListGroup` com divisores e o check dos vistos é verde (`bg-success`); cada linha é link de 44px (#1217).
  - `SeasonNavLinks` no pé da lista: "‹ Temporada 1" e "Temporada 3 ›" (primeiro episódio da temporada vizinha; especiais ficam de fora).
  - `SeasonRatingChart` (desktop, abaixo dos links de temporada): gráfico de linha em SVG com a média de cada episódio da temporada (eixo de 0 a 5 estrelas); cada ponto é link para o episódio, o atual é maior; episódio sem nota quebra a linha; some com menos de dois episódios avaliados.
  - Registro de datas assistidas: diálogo no padrão dos outros (título, descrição, rodapé); aberto pelo botão Assistido, o rodapé traz "Voltar" para o diálogo anterior. Editar e apagar são `Button` `icon-sm` (círculos).
  - Sem lista de anterior/seguinte: as setas (celular) e a lista (desktop) já navegam entre os episódios.
  - Fora desta tela (issues próprias): reações e voto no personagem (#614/#615, encaixe em `EpisodeReactionsSlot`), bloco "A seguir" (a validar com usuários), "Hoje · Escolher outra data" antes de marcar (a folha do episódio nos Seguintes, #653, está em `FollowingSheet`)

### `DiscoverFilterBar` (`catalog/`, #235)

- **Para quê:** barra de filtros do Descobrir, acima das listas
- **Detalhes:**
  - linha `flex-wrap` com os chips alinhados à margem do título (#1218) e o total de resultados à direita (única contagem da tela): `FilterSelect` "Tipo" (Tudo, Séries, Filmes, Novelas, Animes, nessa ordem, #434; sem valor mostra "Tipo"), `FilterSelect` "Ordenar" e o `FilterButton` "Filtros" (#894, aqui só com o texto, `textOnly`). No celular os chips têm `px-3` para caberem numa linha em 320px. Tipo e Ordenar ficam sempre à vista porque são o que mais se troca.
  - Chip sem valor: `bg-field-fill` sem borda e o nome do filtro; com valor: `bg-accent-text/12` e texto `accent-text`, mostrando o valor (`filterChipClass`).
  - "Limpar" (`Button` `outline` `lg`, `text-base` em peso normal como os outros botões da barra, com ×, só de `md` para cima) na linha de baixo, à esquerda, depois dos chips de filtros ativos, só com filtro, e tira todos os filtros, tipo e ordem incluídos.
  - Estado na URL (`lib/discover-url.ts`: `tipo`, `genero` com vírgula, `servico`, `decada`, `ano`, `nota`, `ordem`, `pagina`); trocar filtro volta à página 1; o primeiro filtro faz `push` e os seguintes `replace`.
  - Tudo, Séries e Filmes mantêm as prateleiras (do tipo escolhido); Novelas e Animes não têm prateleira e abrem direto a grade (`tipo=novelas` / `tipo=animes`; Novelas pode ter total de páginas aproximado e, se uma das consultas falhar, a lista toda mostra o aviso de indisponível); qualquer outro filtro ou ordem fora do padrão mostra a grade (`DiscoverGrid`: `PosterCard` 3 colunas no celular e 5 de `sm` para cima, contagem, `PaginationNav`, `EmptyState` sem resultado (#453: a descrição lista os filtros ativos em `Tipo · gênero · serviço · ano · nota`, e os botões `outline` ficam lado a lado, centralizados e com quebra de linha: "Ver em Tudo", só com um tipo escolhido, mantém os outros filtros e tira o tipo, e "Limpar filtros"), notas `text-xs muted`).
  - **Filtros (#894, padrão único de filtros da épica #893):** `FilterButton` (`catalog/`, ícone `filterOutline` e rótulo, só o texto no Descobrir; abaixo de `md` só o ícone e a contagem, e sem filtro o ícone fica num círculo exato (`w` = `h`, sem padding); com filtro ativo fica em magenta e vira "Filtros · n", n = gênero, serviço, ano e nota, sem contar tipo e ordenação) abre o mesmo conteúdo, `DiscoverFilterPanel`, em dois containers escolhidos por `useMediaQuery` (`lib/use-media-query.ts`): de `md` para cima um `Popover` ancorado ao botão (`w-[min(46rem,100vw-1rem)]`, seções lado a lado: gênero em duas colunas, serviço e depois ano com nota; rola por dentro só se faltar altura, com barra fina) e abaixo de `md` o `Dialog` (bottom sheet com alça) com título "Filtros" e rodapé `bar` na linha do título (#1214): "Limpar" (`outline`, só com filtro do painel, tira só os filtros do painel e mantém tipo e ordem) à esquerda e "Concluir" à direita, que só fecha, porque as escolhas valem na hora pela URL (sem "Aplicar" nem "Ver N resultados"). O foco volta ao botão ao fechar.
  - **Fixar (#895):** de `xl` (1280px) para cima o painel ancorado tem um `IconButton` `sm` com o ícone `pin` ("Fixar filtros", ao lado de "Limpar"). Fixado, `DiscoverFilterBar` desenha uma coluna `aside` (`w-64`, `rounded-card bg-surface`, `sticky`, rola por dentro) à esquerda do conteúdo, com título "Filtros", "Limpar" e o alfinete cheio (`aria-pressed`, "Desafixar filtros"). O conteúdo é o mesmo `DiscoverFilterPanel` em modo `stacked` (uma coluna). O `FilterButton` some de `xl` para cima enquanto fixado, e a grade do conteúdo passa de 6 para 5 pôsteres por linha. A coluna é um landmark com rótulo "Filtros fixados"; ao fixar o foco vai para ela (sem prender o teclado) e ao desafixar volta ao botão Filtros. Abaixo de `xl` nada muda e o alfinete não existe. A escolha vai num cookie do navegador (`flomo-descobrir-filtros-fixados`, lido no servidor para a página abrir sem salto).
  - **Contagem e filtros ativos (#896):** ao lado do `FilterButton`, `ResultCount` (`catalog/`, `text-sm muted`, `tabular-nums`) mostra "1.248 títulos" ("1 título" no singular) em região `aria-live="polite"`; o total vem de `DiscoverCountProvider`/`DiscoverCountReporter` e, sem total (prateleiras, sem grade, ou enquanto não chega), a região fica vazia, sem texto. Abaixo da barra, `ActiveFilterChips` (`catalog/`) desenha uma lista `aria-live` com um chip por filtro do painel (gênero, serviço, ano ou década, nota): o chip usa `filterChipClass(true)` (magenta suave, 40px, 44px no toque) com o nome e o ícone `close`, e o botão inteiro remove só aquele filtro ("Remover filtro Drama"), voltando à página 1 como qualquer mudança. Quebra linha em vez de rolar e fica vazio sem filtro. Tipo e Ordenar não viram chip, já estão à vista. "Limpar" segue igual.
  - **Conteúdo do painel:** `FilterSection` (título `text-xs muted` e grupo rotulado) com as linhas num cartão só, com divisor (`ListGroup`), e `FilterOptionRow` (`catalog/`, linha `role="radio"` ou `"checkbox"` com ✓ à direita no item escolhido, `min-h-control`, 44px no toque): Gênero em caixas (até 2, o 3º desabilitado, duas colunas de `md` para cima), Serviço e Nota em escolha única com "Todos" no topo, e Ano com "Todos", as faixas e "Ano exato…". Esse item fecha o painel e abre `YearExactDialog` (`catalog/`, diálogo curto com o campo de 4 dígitos: vale ao completar o 4º dígito ou ao confirmar, entre `minYear` e `maxYear`, apagar e confirmar tira o filtro, e escolher faixa e ano exato se limpam).

### `PaginationNav`

- **Para quê:** navegação de páginas (busca e grade do Descobrir)
- **Detalhes:**
  - "Anterior" e "Próxima" (`Button` `outline`, só existem se há para onde ir) com os números no meio, cada um um link para ir direto à página: primeira, última e a atual com uma vizinha de cada lado, o resto em "…" (`lib/pagination.ts`; buraco de uma página vira o número).
  - Atual: `Button` `icon` preenchido com `aria-current="page"`; demais: `ghost` `icon` com `aria-label` "Ir para a página N".
  - Centralizada, quebra de linha no celular; sem nada com uma página só; `hrefOf` mantém os filtros da tela

### `WhatsNewDialog`, `WhatsNewItem` (`whats-new/`, #230); `WhatsNewAuto`, `WhatsNewHost`, `WhatsNewSection` (`app/_app-version/`)

- **Para quê:** diálogo "O que há de novo": abre sozinho na primeira entrada depois de uma atualização e pelo botão "Ver novidades" em Configurações > Conta
- **Detalhes:**
  - `Dialog` padrão (bottom sheet no celular, centralizado no desktop), sem diálogo paralelo.
  - `DialogHeader` com título "O que há de novo" e descrição "Versão X.Y.Z"; lista `ul` de `WhatsNewItem` (`Badge` "Novo" `default` ou "Correção" `outline`, título `text-sm font-semibold` e descrição `text-sm muted`, 1–2 linhas); rodapé com `default` `rounded-full` "Entendi".
  - Fechar por qualquer caminho chama `onClose`; só o diálogo automático grava a versão como vista, o gatilho de Configurações (`outline` `sm`) não grava.
  - Conteúdo em `src/content/whats-new.ts`, uma entrada por versão.
  - Em todo `Dialog`, `prefers-reduced-motion` desliga a animação de abrir e fechar (`motion-reduce:animate-none!` no fundo e no conteúdo)

### `SeasonWatchControl`, `SeasonMarkDialog`, `SeasonUnmarkDialog`, `WatchDateChoice` (`_library/`)

- **Para quê:** marcar a temporada inteira (#248), no cabeçalho de cada temporada da sanfona (#255)
- **Detalhes:**
  - botão `outline` pílula e ícone `check` ("Marcar", com `aria-label` "Marcar temporada como vista"; 44px no toque; o texto quebra linha em vez de passar da tela, `whitespace-normal`) e, ao lado, menu `DropdownMenu` com gatilho "⋮" (`ellipsisVertical`, 32px, 44px no toque): "Marcar só esta temporada", "Marcar até esta temporada (1 a N)" (não existe na T1; desabilitado sem nada a marcar de 1 até N; mesmo diálogo de data, com título "Marcar da Temporada 1 até a N?" e contagem somada) e "Desfazer temporada" (desabilitado sem nenhum visto).
  - "Desfazer temporada" e o botão "Temporada vista" (#276; ativo ao recarregar, some só sem nenhum visto) abrem `SeasonUnmarkDialog` ("Desmarcar a Temporada N inteira?", quantos episódios deixam de constar como vistos, com `destructive` "Desmarcar temporada" e "Cancelar"), que tira todos os vistos da temporada.
  - Com a temporada toda vista, o botão vira "Vista" em pílula verde suave (`bg-success/12`, texto `success-text`, #1215), e continua abrindo `SeasonUnmarkDialog`.
  - O "Marcar" abre o diálogo "Marcar a Temporada N inteira?" (quantos faltam e quantos já estavam marcados; o diálogo é a confirmação).
  - As opções de data, de `WatchDateChoice`, são botões que agem ao tocar, sem "Concluir": "Hoje" (`default`, a sugestão), "Na data de exibição de cada episódio", "Sem data" (`outline`) e "Escolher data ›" (`outline`), que troca o conteúdo do diálogo pelo seletor de dia, com "Voltar" e "Concluir"; "Cancelar" fecha.
  - Nenhuma opção fica "selecionada": o destaque de "Hoje" é só ênfase, como o botão principal de "Episódios anteriores".
  - Depois, `toast.success` com "Desfazer" (botão do aviso: pílula translúcida na cor do texto do aviso, definida em `Toaster`) e o botão vira "Vista", igual ao das temporadas já vistas (sem "Desfazer" no botão); enquanto grava (marcar ou desmarcar), o ícone do botão vira `Spinner`.
  - Visitante: o mesmo botão leva a `/entrar`.
  - Especiais (temporada 0) não têm o botão.
  - `WatchDateChoice` também é a edição de data do registro de episódio/filme (`WatchRecordsDialog`), onde a opção de data do catálogo aparece como "No dia em que foi ao ar" (episódio) ou "No dia do lançamento" (filme) e some quando o catálogo não tem a data

### Números do perfil (`StatsList`, na tela do perfil)

- **Para quê:** cinco cartões `rounded-card` (séries, filmes, episódios, tempo assistido, notas)
- **Detalhes:** celular: linha rolável dentro de `ScrollHintRow`, cartões `min-w-32`; `md`: grade de 5 colunas. No perfil próprio os cartões são links `interactive` para `/estatisticas` (lista `ul`, 6 colunas em `md`) e um sexto cartão fecha a linha, com a seta no lugar do número e "Ver tudo" no rótulo (#564). "Tempo assistido" mostra o número grande e a unidade pequena e `muted` ao lado, na maior unidade que cabe mais a de baixo se sobrar algo ("45" + "min", "12" + "h 30 min", "45" + "dias 20 h", "1" + "mês 15 dias", "1" + "ano 2 meses"; mês = 30 dias, ano = 365), para totais enormes não vazarem do cartão

### `SectionTitleLink` (#546)

- **Para quê:** título que é link para a lista completa, com chevron `muted` depois (`src/components/section-title-link.tsx`). Substitui o antigo `SeeAllLink` ("Ver tudo ›" magenta, removido). Usado pelo `SectionHeader` (`href`) e pelo cartão do roadmap
- **Detalhes:** herda o papel tipográfico de quem o envolve; chevron `chevronForward` `size-5`, vira `foreground` no hover; foco com anel; `ariaLabel` diz aonde leva ("Ver tudo em Séries"); 44px de alvo no toque (`pointer-coarse`, área ampliada sem mudar o layout)

### `MetricCard`, `Sparkline`, `BarChart`, `StackedBar` (`stats/`, #563)

- **Para quê:** blocos das Estatísticas (#88), também para o perfil e o Resumo do ano. Sem biblioteca de gráficos: SVG e CSS, sem peso extra no bundle.
- **Visual:** `MetricCard` é um `Card` `padding="lg"` em três faixas (cabeçalho, corpo com o gráfico e rodapé com a legenda via `footer`, `ChartLegend` ou `StackedBarLegend`), com subgrade (`grid-rows-subgrid`) para cartões lado a lado alinharem as faixas; o cabeçalho tem rótulo (`text-sm muted`), número grande (`text-3xl` negrito, `tabular-nums`) com unidade pequena, variação opcional (só a frase, sem seta, #1220) e o gráfico em `children`. `Sparkline` é uma linha de 32px de altura (`stroke-primary`, base `stroke-border`). `BarChart` são barras empilhadas em CSS (altura de 9rem), com legenda só quando há mais de uma série. `StackedBar` é uma barra de `h-3` em pílula com legenda de nome e número em duas colunas.
- **Cores:** só tokens (`chart-tones.tsx`): `primary`, `success`, `info`, `warning`, `destructive`, `muted` e `imported`. `imported` é `muted-foreground` (cinza neutro, para não competir com o rosa) com listras diagonais (cor do `surface`) e legenda "Importados"; verde fica só para "Concluído" e o rosa para os dados do app. Nada depende só da cor (legenda com nome e número, listras, setas).
- **Acessibilidade:** o desenho é `aria-hidden`; cada gráfico é um `figure` com `aria-label` e uma tabela equivalente `sr-only` (`ChartDataTable`) com os mesmos números. Sem animação, então `prefers-reduced-motion` já está atendido.
- **Comportamento:** `BarChart` com `onSelect` vira uma fila de botões (`aria-pressed` na barra escolhida, `selectLabel` como nome acessível, foco visível); no toque cada coluna tem 44px de largura mínima e o gráfico rola na horizontal quando há muitas barras. Sem `onSelect`, é só leitura.
- **Fora (de propósito):** eixos com valores, tooltip e animação de entrada; a tela de teste em `/design` não existe no repositório.
- **Eixo X (#881):** `axisLabel` (`stats/bucket-label.ts`) decide o rótulo curto de cada balde e vale para `BarChart` e `Sparkline` (que ganhou `axisLabel` por ponto, com `px-4` e rótulos centrados sob o ponto, `text-caption` `muted`). Semana: dia da semana abreviado. Mês: número do dia, de 5 em 5 a partir do 1. Ano: inicial do mês. Tudo: o ano, de dois em dois quando passam de 6, sempre com o mais recente. No resumo, Tudo limita Episódios e Filmes aos últimos 10 anos e Tempo assistido aos últimos 20 (`summary-view.ts`), o detalhe mostra todos. Tempo assistido no resumo usa `BarChart compact` (cada barra é o total do período, então linha sugeriria uma tendência que não existe). A linha (`Sparkline` com `height={96}`) fica só no cartão "Acumulado no período" do detalhe (`cumulativeTotals`, soma corrida da janela), onde a linha tem sentido. HIG: texto de apoio de 12px com contraste `muted`, nunca amontoado, e a tabela `sr-only` continua com todos os valores.
- **`compact` (#564):** `BarChart` com 4rem de altura, para os cartões do resumo.

### `StatsSummary`, `StatsRangeSelect`, `StatsFilterMenu` (`stats/`, `app/_stats/`, #564)

- **Para quê:** tela `/estatisticas` (entrada pelo Perfil, só do próprio usuário): resumo em cartões `MetricCard`, um por assunto.
- **Visual:** `PageHeader` com `BackLink` e o botão de filtro à direita, `SegmentedControl` Semana, Mês, Ano e Tudo em `fill` (`max-w-sm` no computador), o navegador de períodos `StatsPeriodNav` (setas `IconButton sm` em links `?deslocamento=N` com o nome da janela, "dezembro de 2026", seta de avançar desligada no período atual, sem navegador em Tudo) e a grade de cartões (uma coluna no celular, duas a partir de `md`, com Tempo assistido ocupando a linha toda): Tempo assistido (`Sparkline`), Episódios e Filmes (`BarChart compact`), Notas (distribuição de meia estrela a cinco) e Biblioteca (`StackedBar`, verde só em Concluído).
- **Filtro:** `StatsFilterMenu` usa o `FilterButton` do padrão de [Filtros](#filtros-padrão-único) e abre um `Popover` com uma linha "Incluir importados" e um `Switch` (ajuste binário que vale na hora, HIG; ligado por padrão, desligado o botão fica em magenta com "Filtros · 1" e o resumo e o detalhe mostram o chip "Sem importados ×" (`StatsImportedChip`, sobre `ActiveFilterChips`), que volta a incluir). A escolha vai para um cookie do aparelho; o período vai na URL (`?periodo=`).
- **Estados:** vazio (`EmptyState` com "Descobrir títulos"), erro de leitura e esqueleto. Variação com seta e texto, só com dados nos dois períodos.
- **Reaproveitado:** `PageHeader`, `BackLink`, `SegmentedControl`, `MetricCard`, gráficos da #563, `EmptyState`, `ListGroup` e `ListRow` (link no perfil). O detalhe por bloco está na seção seguinte.

### `StatsDetail`, `StatsToolbar`, `GenreList` (`stats/`, `/estatisticas/[bloco]`, #860)

- **Para quê:** detalhe de Tempo assistido, Episódios, Filmes e Notas, aberto pelo rótulo do cartão do resumo (`MetricCard` com `href`: o rótulo vira link com chevron, o cartão inteiro é o alvo de toque e tem um só foco, com `linkLabel` "Ver detalhes de …"). Só do próprio usuário, na mesma janela e com o mesmo interruptor de importados do resumo.
- **Visual:** mesma barra de período do resumo (`StatsToolbar` com `SegmentedControl` e setas) e filtro no cabeçalho. Cartão grande com `BarChart` de 9rem (dias na semana e no mês, meses no ano, anos em Tudo), variação com a frase de comparação, cartão "Média por dia" (dias já decorridos), `GenreList` (nome, número e barra rosa proporcional, até 6 gêneros por tipo) e `BarChart` da distribuição das notas por tipo. Importados mantêm cinza com listras e legenda do resumo. A média por dia fica em destaque no canto do cabeçalho do cartão principal (desce para baixo do número no celular). Em Tudo (um ano por barra, que só cresce com o tempo) o gráfico vira `HorizontalBarChart`: uma linha por ano, o mais recente em cima, rótulo à esquerda, barra proporcional e total à direita (tempo em horas). Barras sem `onSelect` não rolam na horizontal: sempre cabem na largura, e no ano o eixo mostra só a inicial do mês (a tabela traz o nome completo). "Mais N registros sem data" fica sob os gráficos. Sem histórico no período usa `EmptyState`.
- **Escolhas de HIG:** detalhe por navegação (push) com Voltar, em vez de painel, porque o bloco tem URL e dá para compartilhar a janela; alvo de toque de 44px e um só foco por cartão; tabela equivalente do gráfico para leitor de tela (`ChartDataTable`); sem animação nas barras (`prefers-reduced-motion`).
- **Reaproveitado:** `MetricCard`, `BarChart`, `ChartLegend`, `PageHeader`, `BackLink`, `StatsFilterMenu`, `EmptyState`, `Card`. Novos: `StatsToolbar` (tirado da página do resumo, usado nas duas), `GenreList`, `watchedTimeLabel` (formatação do tempo, antes inline no resumo). Fora: o gráfico da #670 (linha das médias por episódio da temporada), que não mostra distribuição.

### Rewatch (`rewatch/`, #460)

- **Para quê:** o ano do usuário em blocos (`/rewatch`), o perfil de espectador (`/rewatch/perfil`) e a lista dos dez perfis (`/rewatch/perfis`). Bloco sem dado não aparece.
- **`RewatchHero`:** cartão de abertura no tom `pink`, com o motivo de película (`FilmHoles`). A ação entra em `children`.
- **`RewatchEntryCard` e `RewatchProfileRow` (`entry/`, #1024):** entradas do Rewatch, só na temporada. O cartão fica no topo de Seguintes, no tom `pink`, com botão de fechar (uma vez por ano, no navegador). A linha fica no próprio Perfil e é toda ela o link. Nenhum dos dois mostra a insígnia.
- **`RewatchCard`:** cartão de um bloco, com a forma do `Card` e a cor do tom (`tone`, padrão `surface`). Rótulo, número ou nome em `RewatchDisplay`, linha de apoio e `children` para lista, gráfico ou pôsteres. `Figures` põe até dois números com legenda (`dl`).
- **`RhythmCard`:** barras dos doze meses. Cada mês é um botão (`aria-pressed`) com o texto completo para leitor de tela, e tocar mostra o campeão do mês embaixo. Fica fora do `BarChart` das Estatísticas porque muda de cor com o tom e não tem séries nem legenda.
- **`PosterRowCard`, `GenresCard`, `BookendsCard`:** pôsteres com rolagem lateral no celular, gêneros em lista e o primeiro e o último play do ano.
- **`Insignia` (`viewer-profile/`):** insígnia de cada perfil como um broche de metal e esmalte, em imagem (`public/insignias/`). `sm` (até 72 pontos na tela) tem desenho próprio, sem o ano, com menos peças e metal mais grosso. `lg` é a insígnia completa e `xl` é a mesma para o story, que a mostra em tela cheia. É só enfeite (texto alternativo vazio), o nome do perfil sempre aparece ao lado. `ProfileCard` e `ProfileList` usam a insígnia com nome e frase. O fundo é sempre escuro ou o do tema (`plum`, `ink` ou `surface`), nunca `pink`: o rosa tem quase a mesma luminosidade do metal e a força do esmalte, e a insígnia perde o contorno.
- **`StoryPlayer` (`player/`):** botão "Assistir meu Rewatch" e os stories em tela cheia, em um `Dialog` do Base UI (foco preso, Esc e rolagem travada). O story nasce do `RewatchHero` e volta para ele. A cópia do cartão usada na troca (`data-face`) mantém a escala da página, sem herdar a do quadro. Toque na direita avança e na esquerda volta, segurar pausa, puxar para baixo fecha. No teclado, setas, espaço e Esc. No computador, o quadro fica no meio com setas dos lados. O motor (`story-engine.ts`) fica fora do React e, com as cenas, só é baixado quando a pessoa vai assistir.
- **`RewatchShare` (`share/`):** botão e folha da imagem do Rewatch (`ShareImage` com `SegmentedControl` para a medalha, "Original" ou "Uma cor", e um `Switch` para nome e foto). Aparece na tela do perfil ("Compartilhar meu perfil") e em todos os stories menos a abertura ("Compartilhar", que pausa). Nos outros stories não há seletor de medalha, e os favoritos ganham o `Switch` das notas. As imagens deles são desenhadas no servidor (`app/_story/rewatch/`, uma por story), com as cores e os textos do story, sem a cena 3D. As medalhas de uma cor ficam em `public/insignias/uma-cor/` e só entram na imagem.
- **Stories (`stories/`):** um componente de texto por story, montado no servidor por `buildStories`. `selectStories` decide quais existem, na ordem do design. O tamanho de tudo vem de `.rewatch-stage`, em que `--spacing` acompanha a largura do quadro (90 passos), então o story é igual em qualquer tela.
- **Cenas (`stage/scenes/`):** cada cena é uma função do tempo sobre o `Renderer` (WebGL2, sem biblioteca). As cores vêm das rampas de `palette.ts`. `emotion.ts` tem uma animação por grupo de reações.
- **Layout:** uma coluna no celular e fileiras a partir de `md`, em que os cartões presentes dividem a largura.

### `MedalRow` (`profile/`, #1042, #1219)

- **Para quê:** medalhas no perfil, entre os números e a biblioteca
- **Detalhes:** `Card` em link numa linha: "Medalhas", até 4 miniaturas (`size-touch`) e a seta. No computador divide a linha com o Rewatch. Leva a `/@handle/medalhas`: `PageHeader` com voltar e um cartão por medalha (imagem `size-20`, nome, tipo e descrição em texto pequeno), 2 colunas no celular, 4 no `sm` e 6 no `lg`, para a coleção crescer sem virar uma fila longa. Quem não vê as medalhas no perfil não vê a tela. A medalha da edição fica em `public/medalhas/` e a do time usa as imagens da `Insignia` (`public/insignias/`), depois da temporada. Sem medalha, a linha não aparece.

### `EmptyState`

- **Para quê:** lista vazia
- **Detalhes:** (decisão de 2026-12-07, #557: passa a **preenchido**, sem borda tracejada, na #613; hoje ainda) cartão tracejado (`rounded-card border-dashed`) centralizado: ilustração opcional (`icon`, ex.: `illustrations/empty-tv`, TV fora do ar com chuvisco que pisca (`.tv-static-cell` em `globals.css`, para com `prefers-reduced-motion`); é a ilustração padrão dos estados vazios, `size-28`), título em negrito (`title`), descrição `muted` (`description`) e botão do próximo passo

### `TitleCast` (#108)

- **Para quê:** elenco na página do título, entre a sinopse e "Onde assistir"
- **Detalhes:** `SectionHeader` "Elenco" e fileira rolável (`overflow-x-auto`) de cartões `w-24`: `Poster` 2:3 (`w185`; sem foto, o bloco neutro), nome `text-sm font-medium` e personagem `text-caption muted`. Servidor, lê `getCast` (#105); sem elenco ou com o catálogo fora do ar a seção some.

### `ActivityDrawer` + `ActivityList` + `ActivityItem` (#722)

- **Para quê:** atividade dos amigos, aberta por um botão no cabeçalho (ícone de relógio de 20px, sem contorno, igual ao da lupa: `size-control-lg`, `text-muted-foreground`). No celular fica dentro da pílula da foto; no desktop é uma **aba na borda direita da tela** (`fixed`, meio da altura, `h-14 w-8`, cantos esquerdos arredondados, `bg-nav-surface`, ícone de relógio) que, com o painel aberto, gruda na borda esquerda dele (`right-96`) e vira a seta de recolher (`placement` `inline` ou `edge`; o cabeçalho e o layout montam um cada e o CSS esconde o que não serve). **Celular:** folha de baixo (`Dialog` do Base UI) que abre com 60% da tela, com título `text-section-title` (sem subtítulo) e o botão de fechar no canto superior direito e a alça arrastável para aumentar até a tela toda e fechar se for abaixo de 30%. Linhas `ActivityItem`: `Avatar`, "**fulano** assistiu **Título** T1 E1 a T1 E3 · 4,5 ★" ou "**fulano** assistiu **Título** T1 E3 · #TeamTed" (voto em personagem) (só o que é clicável, nome e título, em `font-semibold` branco; o resto `muted`), comentário como link em caixa `bg-muted` com `chevronForward` (com spoiler, só o aviso em itálico, também link), que leva ao comentário e, no celular, fecha a folha (#747), e "há 2 horas" em `text-xs muted`. "Ver mais" por cursor; sem amigos, "Siga pessoas para ver o que elas assistem. Buscar pessoas". Só busca com o painel aberto; o texto sai traduzido do servidor (`toDrawerItem`). Só com a chave `atividade-amigos` liberada.

### `FriendShelf` + `FriendShelfSection` (#723)

- **Para quê:** prateleiras de amigos no Descobrir (assistidos, em alta, bem avaliados), cada uma na posição que a pessoa escolher (#113)
- **Detalhes:** `ShelfSection` (mesmo cabeçalho recolhível no celular) com `PosterCard` na grade de pôsteres; sob o título, `text-xs muted` com "N amigos" ou, na de bem avaliados, "4,5 ★ · N amigos". Até 3 fotos de amigos sobrepostas (`FriendAvatars`, `Avatar` `sm` com anel branco `ring-2 ring-white` nos dois temas, `-space-x-2`) no canto inferior direito do pôster, como no Apple Music; o `PosterCard` ganhou a prop `overlay` para isso. Cada prateleira some sem dados; sem nenhuma, uma linha discreta (`FriendFollowPrompt`) "Siga pessoas para ver o que elas assistem. Buscar pessoas". Segue o tipo da barra (séries/filmes). Servidor, só com a chave `atividade-amigos` liberada.

### `DiscoverCustomize` + `DiscoverListEditor` (#113)

- **Para quê:** ordenar e ocultar as listas do Descobrir (`components/catalog/`).
- **Detalhes:** botão `outline` `lg` que abre um `Dialog` com um `ListGroup`: alça de arrastar (só ponteiro, fora da árvore de acessibilidade), nome, dois `IconButton` `tone="plain"` de subir e descer (setas sem fundo) e um `Switch`. A posição nova é anunciada em `role="status"`.

### `TitleShelf` (#1201)

- **Para quê:** prateleira de pôsteres de títulos que já estão no catálogo (id interno). A `Shelf` é a das referências do provedor.
- **Detalhes:** `PosterCard` na grade de pôsteres, com `overlay` e complemento opcionais. Base da `FriendShelf`, de "Populares no Flomo" e de "Quem viu também viu".

### `TitleFriends` (#724)

- **Para quê:** "N amigos assistiram" na página do título, entre a sinopse e o elenco
- **Detalhes:** `SectionHeader` com a contagem e linha de pílulas (`rounded-full`, hover `bg-muted`) com `Avatar` (foto ou iniciais), nome `text-sm font-medium` e, se o amigo compartilha notas, "Nota 4,5" em `text-caption muted`; cada pílula leva ao perfil. Mostra até 12 amigos e "E mais N amigos." quando há mais. Servidor, lê `getTitleFriends` (`app.title_friends`); sem login, sem amigos ou sem a funcionalidade `atividade-amigos` liberada, o bloco some.

### `StarRating`

- **Para quê:** nota em meias estrelas
- **Detalhes:** tamanhos `xs/sm/md/lg`; `sm` pequena (média), `lg` para sheet; preenchidas em `text-rating`; radio group acessível

### `FollowingSheet` (#653)

- **Para quê:** folha aberta, só no desktop (`md` para cima), ao tocar no cartão de um episódio ou filme na lista Seguintes (`src/app/_library/following-sheet.tsx`). No celular o mesmo toque leva à tela do episódio (`/episodio/...`; filme: página do título), que já é a tela cheia com o frame; só CSS decide (`md:hidden` no link e `max-md:hidden` no botão, ambos esticados com `absolute inset-0`). O cartão não tem destaque no hover; só o nome e o pôster (links `z-10` para a página do título, `PosterRow` com `posterHref`) acendem o nome em `text-accent-text`, um pelo outro (`group-has-[[data-title-link]:hover]/card`) **Tamanho (#788):** abre com uma coluna (sinopse e botão de marcar) e, ao marcar como visto, cresce para duas (até 48rem): à esquerda sinopse, assistido e nota, à direita reações e personagem favorito. As colunas têm a mesma largura nos dois tamanhos, para o texto não requebrar. A mudança vale no toque, antes da resposta do servidor (volta se falhar), e o painel de reações é lido já na abertura. Largura e altura animam com `useResizeAnimation` (320ms, sem animação com `prefers-reduced-motion`). **Comentário (#788):** ao lado do Tira-teima, "Escrever comentário" abre o `CommentForm` dentro do cartão da nota ("Publicar", com "Tem spoiler" marcado no episódio), e depois de publicado o botão vira "Ver seu comentário". Marcar/assistido (`SheetWatchControl`, sem diálogo por cima da folha): não visto, o botão grande rosa marca; visto, o mesmo botão (verde, com a data) abre uma subtela de confirmação para desmarcar (episódio e filme, como manda a regra de negócio) e um menu "⋯" (`DropdownMenu`) ao lado traz Trocar a data assistida, Registro de datas assistidas e Ver de novo. Trocar a data, registros e a confirmação são subtelas que ocupam o lugar do corpo da folha, cada uma com "Voltar" (`FollowingSheetSubview`, que reaproveita `WatchRecordsContent`, o conteúdo extraído do `WatchRecordsDialog`). Na nota, `RatingControl` `layout="page"` (estrelas); textos de `getWatchControlLabels` e `getRatingControlLabels`, compartilhados com a tela do episódio; a folha relê o estado (`loadFollowingSheetDetails`) depois de cada mudança (`onChanged`). O "x" fica sempre no canto superior direito da folha (`DialogHeader` com `showCloseButton={false}`, o `DialogContent` o desenha no canto), não na linha do título, que fica embaixo do frame. Rodapé: só botões em pílula, nunca links de texto, um único rosa; Abrir o título (contorno) fica na borda esquerda e Fechar (contorno) + Abrir o episódio (rosa) na direita, com a principal no canto (padrão de mercado: ação à parte na borda, par dispensar/confirmar junto); no filme, só Fechar + Abrir o título (rosa) à direita; as margens negativas do `DialogFooter` são zeradas (`mx-0! mb-0!`) porque o conteúdo da folha não tem padding, senão o diálogo ganha rolagem à toa.
- **Detalhes:** `Dialog` sem padding (largura do conteúdo, #788); cabeçalho como o da tela de episódio: frame do episódio ao fundo (`EpisodeStillBackdrop`, lido ao abrir; no filme, a imagem de fundo do título; sem imagem, só a superfície), `T:E` grande (`text-page-title`), série e nome do episódio. Corpo (`p-4`): sinopse (`Skeleton` enquanto carrega), `SheetWatchControl`, `RatingControl` e `ReactionsPanel` (#615), os dois últimos só com o item visto. Rodapé: Abrir o título (contorno, à esquerda), Fechar (contorno) e Abrir o episódio (rosa) à direita; no filme, só Fechar e Abrir o título (rosa). Peças compartilhadas: `WatchRecordsContent` (conteúdo da lista de registros, também dentro do `WatchRecordsDialog`), `SheetWatchControl`, `FollowingSheetSubview`, `getWatchControlLabels` e `getRatingControlLabels` (`src/app/_library/watch-labels.ts`, `src/app/_ratings/rating-labels.ts`). O botão de marcar do cartão (`QuickMark`) não muda: marca direto, sem abrir a folha. O estado da folha fica na lista, porque o cartão some depois de marcado; a folha relê o estado ao abrir e depois de cada mudança, e só a leitura mais recente vale.

### `ReactionChips`, `CharacterVoteList`, `ReactionsPanel` (#615)

- **Para quê:** reações e voto no personagem favorito de um episódio ou filme já visto (tela de episódio; a folha dos Seguintes, #653, reaproveita o `ReactionsPanel`)
- **Detalhes:**
  - `ReactionChips` (`src/components/reactions/`): as 12 reações em grade (3 colunas por 4 linhas no celular, 6 colunas por 2 linhas a partir de `sm`, e 4 por 3 com `compact`, na folha dos Seguintes), todos com a mesma altura (`h-14`), botões de alternar (`aria-pressed`, várias ao mesmo tempo, sem limite): `rounded-field bg-surface-raised`, emoji `text-xl` (`aria-hidden`) com o rótulo `text-caption` em negrito embaixo e a contagem de todos, quando maior que 0, no canto superior direito (não muda a altura, #788); escolhida = contorno `ring-1 ring-accent-text` por dentro e fundo mais escuro (#1217). Emojis em `reaction-emojis.ts` (decisão do Renato, #559); o texto sempre aparece junto.
  - `CharacterVoteList`: elenco em linha rolável (`overflow-x-auto`, com folga em cima e nos lados para o realce do escolhido não ser cortado), um botão de escolha única por pessoa (`w-20`): `Avatar` 48px (foto do TMDB ou inicial), personagem em `font-medium` e ator `muted`, votos de todos; escolhido com o mesmo realce das reações; tocar no escolhido de novo tira o voto. Sem voto da pessoa a lista fica na ordem do elenco e sem números. Com voto, reordena por mais votados (votos, depois nome; sem voto ficam depois, na ordem do elenco) e mostra as contagens. A reordenação desliza em 250 ms (FLIP, sem movimento com `prefers-reduced-motion`), o foco fica no botão em que estava e uma região `role="status"` educada avisa "Lista reordenada pelos mais votados" sem repetir a lista. Os números dos chips de reação só aparecem depois da primeira reação, e a ordem dos chips nunca muda.
  - `ReactionsPanel` (`src/app/_reactions/`): estado e gravação (otimista, desfaz e mostra o erro `text-destructive` se falhar); `ReactionsSection` é o servidor que lê o estado e o elenco (#105). Na tela do filme (dentro da aba "Sobre", depois de "Sua nota" e acima da sinopse. No desktop a nota fica na coluna lateral nas duas abas) e na do episódio (`framed`), "Como foi?" e "Personagem favorito" ficam cada um no seu cartão, com o título em negrito (#1217).

### `RatingAverage`, `TmdbRating` (#254)

- Espaçamento (#928, conforme os mockups): os dois cartões usam `Card` `default` `padding="lg"` e `min-h-20`, para ter a mesma altura lado a lado.

- **Para quê:** médias na ficha do título
- **Detalhes:**
  - dois cartões lado a lado (`Card` `default`, sem borda).
  - `RatingAverage card`: média grande (`text-4xl`, `sm:text-5xl`, `font-bold text-rating`) na coluna da esquerda; na da direita, `StarRating` `sm` e "N notas no Flomo"; sem notas, "Sem notas ainda" no lugar do número e sem estrelas. Na ficha do título o cartão do Flomo é mais largo que o do TMDB (`1.6fr` para `1fr`, #1215).
  - `TmdbRating`: menor que o da média, de propósito (apoio): "8,4/10" (sempre com a escala) em `text-xl font-semibold` e "TMDB · 9,8 mil" (votos em notação compacta) embaixo, à parte porque escala e público são outros; crédito ao TMDB no rodapé.
  - Leitor de tela: a média e a contagem vêm das estrelas (`averageAria`), o texto visível fica `aria-hidden`.
  - "Sua nota" (`RatingSlot showLabel`, rótulo e estrelas na mesma linha) logo abaixo, só no filme e só para quem já assistiu.
  - Média por temporada (`RatingAverage` sem `card`): "★ 4,5" em `--rating` ao lado do nome. Por episódio (`compact`): "★ 4,5 · 3 notas" em texto pequeno e cinza, com uma estrela só, para não se confundir com as estrelas da pessoa.

### Comentários: `CommentsTab`, `SeasonCommentsButton`, `CommentThread`, `CommentCard` (`components/comments/` e `_comments/`, #79, #1166, #1224)

- **Para quê:** comentários do título e das temporadas na aba Comentários da tela do título (série e filme), e os de episódio na página do episódio. Sem painel lateral nem prévia.
- `SeasonCommentsButton`: o balão com a quantidade (mesmo zero), no cabeçalho de cada temporada: leva à aba Comentários na temporada (`CommentsTargetProvider`), rolando até as abas. Na linha de cada episódio já lançado, o mesmo desenho leva à página dele.
- "Onde assistir" (`WatchProviders`, #1217): rótulo de grupo pequeno e apagado, um `ListGroup` com uma linha por serviço (nome, tipos de oferta embaixo e o logo à direita) e, abaixo, o link do TMDB e o crédito do JustWatch no tom de apoio, com seta de link externo e sublinhado só ao passar o mouse. Sem oferta ou com o catálogo fora do ar, um `Card` com a frase.
- `CommentsTab` (`_comments/`): seletor `Select` (Série, Temporada N) com a contagem, nunca fileira de botões, para não abrir uma temporada sem querer, e abaixo um `Card` com o `CommentBlock`. Temporada com episódio lançado por ver pede "Mostrar comentários" antes de buscar qualquer texto. Os comentários só são buscados quando a aba abre. Filme não tem seletor.
- `CommentThread`: os comentários próprios (`CommentItem`) e a `CommentList` das outras pessoas, separados por linhas. `CommentBlock` = `CommentForm` + `CommentThread` (página do episódio, num `Card`).
- Comentário aberto por link (`?comentario=`, #747): o do título ou de temporada abre a aba Comentários no alvo certo, o de episódio abre a página dele. Vem no topo dos comentários das outras pessoas, sem se repetir, dentro de `CommentHighlight` (anel `ring-accent-text` por 2 segundos e rolagem até ele). Spoiler segue escondido e o aviso de temporada não terminada vem antes. Apagado ou invisível, a tela abre sem aviso.
- `CommentForm`: o campo tem uma linha e cresce com o texto (até `max-h-40`). O novo mostra só o campo até ganhar o foco. Aí aparece uma linha só com "Tem spoiler" e "Comentar" (tamanho `default`, por ser barra de ações e não formulário de página). O contador só aparece a partir de 500 caracteres do limite.
- `CommentCard` e `CommentItem`: foto, nome e data, texto, curtir e o `CommentMenu` "···" (denunciar, ou editar e apagar).

### `SidePanel` (`components/side-panel.tsx`, #722)

- **Para quê:** painel fixo à direita (24rem) que empurra a página sem bloqueá-la: atividade dos amigos.
- Com o painel aberto, a tela do título só usa duas colunas a partir de 88rem (variante `two-col`, em `globals.css`).

### `CommentLikeButton` (`components/comments/`, #397)

- **Para quê:** curtir comentário, no fim de cada `CommentCard` e de cada `CommentItem` publicado (comentário oculto pela moderação não mostra)
- **Detalhes:**
  - `Button` `ghost` `sm` com ícone `heart` (contorno; preenchido e `text-accent-text` quando curtido; `text-muted-foreground` caso contrário) e a contagem ao lado (some com zero); `aria-pressed` e `aria-label` "Curtir comentário" / "Remover curtida".
  - Otimista: muda na hora e volta ao estado anterior se o servidor recusar (ex.: autor que bloqueou a pessoa), com `role="alert"` `text-sm text-destructive` "Não foi possível curtir este comentário."; um pedido por vez.
  - Só contagem, sem lista de quem curtiu

### `ScrollToTopButton` (#255)

- **Para quê:** atalho flutuante para voltar ao topo em telas muito longas (montado uma vez no layout raiz, então vale para toda tela; telas novas não o repetem)
- **Detalhes:** botão redondo `size-touch` (`rounded-full`, `border`, `bg-background/90`, `shadow-elevation-1`, `z-nav`) com ícone `arrowUp`, fixo à direita (`right-4`; `md:right-6 md:bottom-6`; com o painel de atividade dos amigos aberto no desktop, `right` soma os 24rem do painel para o botão ficar do lado de fora dele; no celular `bottom` acima da navegação flutuante, e mais acima enquanto o `NoticeBanner` está na tela); só aparece depois de rolar 900px (`opacity`, fora do foco enquanto escondido); rola suave, ou direto com `prefers-reduced-motion`; `aria-label` "Voltar ao topo"

### `BackLink`

- **Para quê:** voltar (#150)
- **Detalhes:**
  - só nas telas de detalhe e de texto, colocado pela própria página como primeiro item (título e busca → `/descobrir`; configurações → perfil próprio; entrar, sobre, termos, privacidade, em breve → `/`).
  - As telas raiz da navegação (Seguintes, Descobrir, Biblioteca, Perfil), a landing e o cadastro não têm.
  - Volta à tela anterior só se ela for do Flomo (`navigation.canGoBack`, Navigation API); senão, ou sem a API, segue o `fallbackHref` (a tela-pai).
  - Link de verdade, funciona sem JS | Única forma (#320, #573; a antiga com texto "Voltar" foi removida), agora `IconButton`, na mesma linha do `h1` via `PageHeader` `back` (Configurações, seguidores, Buscar, Em breve, Sobre, Termos, Privacidade, Entrar, Esqueci a senha) ou ao lado do título na página do título: círculo `secondary` `size="icon"` com fundo `bg-muted` e contorno `border-border` por pseudo-elemento (`after:`, com `mix-blend`), iguais aos do `Avatar` com chevron para a esquerda (deslocado 0,5px para a esquerda, correção óptica; `size-4`, e `size-5.5` em tela de toque, onde o botão tem 44px) e `aria-label="Voltar"`, na mesma linha, antes do `h1`

### `GoogleButton`, `GoogleLogo` (`google-logo.tsx`)

- **Para quê:** botão e logo do Google (#81)
- **Detalhes:**
  - segue as diretrizes de marca do Google, sem usar os tokens do Flomo, no tema "neutro" da marca nos dois temas do app (fundo `#F2F2F2`, sem borda, texto `#1F1F1F`; decisão do Renato de 2026-12-11), Roboto Medium 14px (a tela de entrar alarga e, em `md+`, sobe para 48px e `text-base`). `rounded-full` e o logo de 20px.
  - Textos: "Continuar com o Google" (entrar e nova entrada) e "Vincular conta do Google".
  - `GoogleLogo` também aparece na linha do Google em "Formas de entrar"

### `DateField`

- **Para quê:** campo de data (#249), usado na tela "Outro dia" de `WatchDateChoice` (editar registro e marcar temporada)
- **Detalhes:**
  - igual no celular e no desktop: `input type="text"` `inputMode="numeric"` `h-touch` em pílula no formato dd/mm/aaaa (barras automáticas, `aria-invalid` com borda `destructive` se a data não existe ou está fora de `min`/`max`) e, à direita, o ícone `calendar`: com mouse é um botão fantasma que abre um `Popover` (`ui/popover.tsx`, 100ms) com o `Calendar` (`ui/calendar.tsx`, shadcn sobre `react-day-picker`, pt-BR, dia escolhido em `primary`, dias depois de `max` apagados, dias de 40px no toque; mês e ano em dois `Select` do app com animação de 100ms, nunca `<select>` nativo): o calendário só aparece se a pessoa abrir.
  - Com toque (`pointer-coarse`) o ícone é só o desenho e um `input type="date"` invisível por cima abre o seletor nativo do sistema.
  - O texto nunca é o `input type="date"` (destoa no desktop e não deixa digitar no iOS).
  - Sem borda de destaque.
  - Acima, chips `Button size="sm"` "Ontem", "Há 1 semana" (preenchem o dia) e "Este ano" (o campo passa a mostrar só "2026" e o "Concluir" grava com precisão de ano; editar o campo recomeça do zero); data anterior ao lançamento mostra aviso `text-muted-foreground` sem bloquear; ao salvar, aviso verde cita a data

### `Icon`

- **Para quê:** ícones (`mail` entrou em #81; `calendar` em #249)
- **Detalhes:** Ionicons v8 copiados como dados; `filled` = ativo; tamanho por `size-*`

### `Prose`, `ProseSection`, `ProseSummary`, `ContactInfo`

- **Para quê:** páginas de texto

### Ideias e votação em `/em-breve` (`roadmap/`, #266, épica #909)

- **Para quê:** o roadmap público lê do banco (#265): "Em desenvolvimento" no topo, ideias da comunidade abaixo, voto e sugestão para quem está logado. Substitui a lista numerada fixa (`RoadmapList` e `content/roadmap.ts` saíram)
- **`IdeaBoard`:** tela inteira (`PageHeader` com Voltar, o texto de apoio e o botão "Sugerir ideia", à direita no computador e abaixo do texto no celular) com o `SegmentedControl` "Em desenvolvimento | Ideias | Lançado" (#1220). Busca e "Filtros" (`FilterMenu`) ficam em cada aba, e a escolha "Mostrar" só existe em Ideias. Grade de 2 colunas no computador, 20 em 20 com "Ver mais", `EmptyState` por aba. Visitante vê tudo, e votar ou sugerir abre o aviso "Entre para votar" com Entrar
- **`IdeaCard`:** `Card` (com `Progress` nas ideias em desenvolvimento, `showProgress`, sem animação em `prefers-reduced-motion`), título, descrição em 2 linhas, `Badge` de status (Em desenvolvimento e Planejado no tom de destaque, Em estudo contorno cinza, Nova secundária) e, no rodapé, "por handle · há X" à esquerda com o `VoteButton` no canto inferior direito
- **`VoteButton`:** pílula com rótulo e contagem ("Votar · 61", e "Votado · 96" com check quando votou), altura de controle (44px no toque), `aria-pressed`, nome acessível com título e contagem, contagem com `aria-live="polite"`. Votado fica `default` (magenta), senão `outline`. Ideia fechada (lançada, recusada, duplicada) mostra só "N votos" num selo cinza, sem botão. Voto otimista que volta ao valor anterior com aviso se falhar
- **`SuggestIdeaDialog`:** `Dialog` que vira bottom sheet no celular. Título (5 a 80) e detalhes (até 500) em `FormField` com contador, até 3 ideias parecidas com voto ("Vote em vez de duplicar") e erro de limite no próprio diálogo. O rascunho fica no estado da tela
- **`MyIdeas`:** `Card` `raised` recolhível ("Minhas sugestões") com pendentes ("Em análise, só você vê", com Apagar), recusadas com motivo e duplicadas com a ideia de destino

### `RoadmapTeaser` (#250)

- **Para quê:** fecho da tela Descobrir, abaixo das listas, e do Perfil próprio no celular (`md:hidden`)
- **Detalhes:** cartão tracejado sem preenchimento (`rounded-card border-dashed`): ícone `sparkles` magenta, "O que vem por aí no Flomo", apoio em `text-sm text-muted-foreground`, `Badge` "Novo" (`RoadmapNewBadge`, mesma regra do menu da foto) ao lado do título e o título como `SectionTitleLink` (chevron) para `/em-breve`, sem o antigo "Ver tudo". Curiosidade, não compete com as listas. A página chama "O que vem por aí no Flomo" (nome e rota em `content/roadmap-link.ts`; rota `/em-breve` mantida)

### `QuickAddButton` (`catalog/`, #234, #415)

- **Para quê:** atalho da busca (sugestões e resultados) e dos pôsteres das listas que mostra a situação do título na biblioteca e a ação rápida certa, sem abrir a página dele
- **Detalhes:**
  - `variant="icon"`: botão redondo `outline` (`size-control`, 44px no toque) à direita das sugestões e dos resultados de `/buscar`; `variant="poster"`: botão no canto do pôster (#1234, `PosterActions`). O código ainda tem `variant="labeled"` (pílula com texto), sem uso em tela.
  - Três estados, vindos da prop `state` (`{ status, titleId, hidden }`, `null` = fora da biblioteca, também para visitante): **fora**: "+" (no `labeled`, "+ Quero ver") que guarda em Quero ver; **Quero ver**: botão com check magenta (`text-accent-text`), no `labeled` "✓ Quero ver", que **remove** da biblioteca (#267); **Assistindo, Pausado, Abandonado, Assistido**: só um sinal sem aparência de botão (check magenta sem contorno nem fundo, `role="img"`, no `labeled` "✓ {situação}"), sem ação; nas quatro situações com a prop `menu` (só nos resultados de `/buscar`), o `TitleQuickActions` fica ao lado do sinal, separado por `gap-2` (8px) Nome acessível com o título e a ação ("Adicionar {título} à biblioteca", "Remover {título} de Quero ver", "{título} está em {situação}").
  - Clique repetido enquanto roda: botão desabilitado com `Spinner` (`aria-busy`).
  - Sucesso: `toast.success` com "Desfazer" (adicionar → remove; remover → guarda de novo em Quero ver); erro: `toast.error` + `role="alert"` `sr-only`.
  - Sem login leva a `/entrar`.
  - O estado vem da tela numa consulta para a lista inteira (`refsInLibrary` nas sugestões, `loadRefsInLibrary` em `/buscar`: `{ ref, titleId, status, hidden }` de cada título guardado), nunca uma chamada por item.
  - Nos resultados de `/buscar`, a prop `menu` põe o `TitleQuickActions` ao lado do sinal.
- **`variant="poster"`** (#1234): sobre o pôster das listas e da grade do Descobrir. Círculo de 32px `bg-black/50` com ícone branco, alvo de 36px (44px no toque): "+", ✓ que remove de Quero ver e, nas demais situações, o ✓ sem ação. Não tem menu "⋯". As telas montam os botões com `getPosterActions` (`app/_catalog/poster-actions.tsx`).

### `TitleQuickActions` (`catalog/`, #439)

- **Para quê:** menu "⋯" de ações rápidas de um título já na biblioteca, ao lado do sinal do `QuickAddButton` nos resultados de `/buscar`
- **Detalhes:**
  - Gatilho `Button` `outline` `size-control` (44px no toque) com `ellipsisHorizontal`, `aria-label` "Mais ações para {título}", `Spinner` enquanto roda.
  - `DropdownMenu` `align="end"`, `min-w-56`: cabeçalho "Situação: {situação}", Ocultar da lista / Mostrar de novo, Pausado e Abandonado (`DropdownMenuRadioItem`, o atual marcado), separador e Remover da biblioteca (`destructive`, no fim); itens com `min-h-11` no toque.
  - Assistindo e Assistido não são itens.
  - Reaproveita as Server Actions `changeTitleStatus`, `changeTitleHidden`, `removeFromLibrary`.
  - Sucesso: `toast.success` com "Desfazer" que devolve a situação e o oculto de antes (sem "Desfazer" quando a situação anterior é Assistido); erro: `toast.error`.
  - Sem confirmação extra, como o diálogo da página do título, porque o "Desfazer" cobre o erro de toque.
  - Não aparece nas sugestões (só "+" e sinal)

### `SearchSuggestionSection` (`catalog/`, #412)

- **Para quê:** cada seção do menu de sugestões da busca
- **Detalhes:** título `text-xs` maiúsculo `muted` à esquerda e "Ver tudo ›" (`text-accent-text`, `text-xs`, 44px no toque) à direita; aviso opcional `muted` (`role="status"`) e a lista (`listbox`) escondida quando não há opções. Prop `chevron={false}` tira a seta › da ação (as buscas recentes usam "Limpar"). Nome acessível do "Ver tudo" inclui a seção e o termo ("Ver tudo em Usuários para “ana”")

### `RecentSearchChips` (`catalog/`, #1218)

- **Para quê:** buscas recentes abaixo dos resultados de `/buscar`
- **Detalhes:** título "Buscas recentes" com "Limpar" (`accent-text`) e uma pílula `bg-field-fill` por item (`h-control`, 44px no toque), que leva à busca, ao título ou ao perfil. Mesma lista do menu do campo (`useRecentSearches`). Sem nada guardado, a seção não aparece.

### `SearchRecentItem` (`catalog/`, #414)

- **Para quê:** linha de uma busca recente (sem o "+" de guardar que as sugestões têm: a recente só reabre) no menu da busca, com o campo vazio
- **Detalhes:**
  - termo buscado: relógio (`time`, `muted`) e o termo (`text-sm`, truncado); sugestão aceita: mesmo conteúdo da sugestão (`Poster`, ou `SearchPersonSuggestion`); em todos, "×" à direita (`size-8`, 44px no toque, hover `bg-background`) com `aria-label` "Remover “{termo}” das buscas recentes".
  - A linha (`li`, clique, destaque, setas) é do `SearchCombobox`; o clique no "×" não executa a busca.
  - A seção usa `SearchSuggestionSection` com título "Buscas recentes" e "Limpar" à direita

### `SearchCombobox`

- **Para quê:** campo de busca com sugestões (cabeçalho no desktop, `SearchForm` em `/buscar` e lupa do cabeçalho no celular)
- **Detalhes:**
  - `rounded-full` no cabeçalho e `rounded-field` na página de Buscar (#1218), ícone de lupa à esquerda.
  - Com texto, um "x" (`close`) à direita apaga tudo e devolve o foco ao campo: `size-8` (44px no toque), cinza, hover `bg-muted`; o "x" nativo do `type="search"` fica escondido.
  - **Duas seções (#412, no lugar do filtro do menu da #410):** só para quem entrou na conta (visitante vê só a seção de títulos), o menu mostra ao mesmo tempo "Séries e filmes" (2+ letras, até 5 títulos) e "Usuários" (3+ letras, até 5 contas: foto com iniciais, nome e nome de usuário, via `SearchPersonSuggestion`; mesma regra da aba Usuários de `/buscar`: sem você, bloqueios nem perfis ocultos), cada uma como `SearchSuggestionSection`, sem filtro no menu.
  - Setas percorrem títulos e depois usuários numa lista só.
  - O menu abre depois de digitar mesmo sem sugestão, com uma linha `muted` (`role="status"`) em cada seção para "digite pelo menos 3 letras", "nenhum usuário/título encontrado" ou erro.
  - O "Ver tudo ›" de cada título de seção abre `/buscar`: o de Séries e filmes em Tudo (sem herdar Séries ou Filmes da tela atual, porque esse filtro é da tela de resultados) e o de Usuários com `tipo=pessoas` (não aparece com menos de 3 letras); Enter sem escolher uma sugestão abre a busca em Séries e filmes.
  - Clicar em "Ver tudo" não tira o foco do campo; Tab chega a ele, setas e Esc seguem no campo.
  - O termo só permanece na tela de busca (`/buscar?q=`, preenchido pela URL): ao navegar para outra tela, inclusive escolher uma sugestão e voltar, o campo do cabeçalho é apagado (#279).
  - **Tela cheia no celular (#413, prop `mobileScreen`, só no `SearchForm`):** ao focar o campo, abaixo de `md`, o componente vira uma camada `fixed inset-0 z-overlay` com `bg-background` (a página de baixo não rola): linha com o campo e, à direita, um botão X (círculo `outline`, mesmo fundo e borda do campo para ter destaque nos dois temas, `size="icon-touch"`: 44px sempre, na mesma altura do campo, `aria-label` "Fechar a busca", como o X do iOS); as seções de sugestões deixam de ser um menu flutuante e viram a lista da própria tela (`static`, sem borda nem sombra, `overflow-y-auto`, rola sozinha, com `overscroll-contain`).
  - A camada acompanha a área visível do iOS (`visualViewport`) e vai até o fim da janela, por baixo do teclado, que reserva o espaço na lista (`--search-keyboard`); enquanto aberta, a página de baixo fica `visibility: hidden` (o iOS ignora `overflow: hidden` no body e rolaria a página por trás); além disso o gesto de rolar (`touchmove`) é cancelado em tudo que não é a lista de sugestões, e nas pontas da lista `overscroll-contain` impede que o gesto passe para a página.
  - O X e o Esc fecham e apagam o texto (o "x" de dentro do campo só apaga); escolher uma sugestão ou enviar a busca navega e fecha.
  - **Aberta pela lupa (#601, `MobileSearchTrigger` em `shell/`, `MobileSearch` busca os textos):** a lupa do cabeçalho do celular (todas as telas, logado ou não) monta o combobox já em tela cheia (`startEngaged`), via portal no `body` (acima da pílula e da navegação flutuante), e foca o campo dentro do toque (`flushSync` + `focus`), porque o iOS só abre o teclado com foco vindo do gesto. Abrir empilha uma entrada no histórico: o voltar do Android (popstate) fecha só a busca; o X desfaz a entrada (`history.back`, depois da animação de saída) e volta à tela de onde saiu, sem ir ao Descobrir; escolher uma sugestão ou enviar usa `replaceNavigation` (`router.replace`), então o voltar seguinte também volta à tela de origem. O Descobrir não tem mais campo; `/buscar` mantém o `SearchForm` no celular para refinar. **Animação (#604, `shell/search-morph.ts`, Web Animations):** a pílula do cabeçalho se transforma na barra de busca (FLIP: o campo, o mesmo elemento focado no toque, sai da posição e da largura da pílula por `translate` + `clip-path: inset()` com cantos redondos, 450ms, curva `cubic-bezier(0.32, 0.72, 0, 1)`); o fundo aparece por trás (`opacity`), o campo surge enquanto a lupa e a foto somem, e o X e a lista entram depois de 150ms. No X, no Esc e no voltar a barra vira a pílula em 400ms (`cubic-bezier(0.45, 0, 0.15, 1)`): uma superfície única encolhe do campo até a pílula ganhando a altura, a cor e a borda dela, a lupa do campo vai para o lugar da lupa do cabeçalho e os outros botões surgem dentro da forma. Ir a um resultado troca de tela na hora. Com "reduzir movimento" não há animação. A página de baixo só é escondida depois da abertura (`pageHideDelay`) e volta a aparecer na saída (`closing`). Textos compartilhados: `getSearchComboboxLabels`.
  - Mockup H de `consolidado.png`.
  - No desktop continua o menu flutuante.
  - **Buscas recentes (#414, prop `recentLabels`, cabeçalho e celular, visitante e logado):** com o campo vazio e em foco (e também ao apagar o texto pelo "x"), o menu lista as buscas recentes no lugar das sugestões, da mais nova para a mais antiga, até 8, sem repetir (sem diferenciar maiúsculas), guardadas na conta para quem entrou (servidor, Server Actions `_recent-search`, #425; vale em qualquer aparelho) e só na visita para o visitante (`sessionStorage` da aba, chave `flomo:buscas-recentes`, `lib/recent-searches.ts`; some ao fechar a aba; leitura e escrita protegidas por try/catch).
  - O hook `useRecentSearches` (`catalog/`) escolhe a origem, muda a lista na hora e avisa o servidor em seguida (a lista se acerta na próxima leitura se a chamada falhar); relida ao focar o campo vazio.
  - Tocar num termo recente preenche o campo e executa a busca em Séries e filmes; o "×" remove só ela e "Limpar" apaga todas.
  - Entram na lista os termos de buscas executadas (Enter, "Ver tudo") e as sugestões aceitas (título ou usuário), que aparecem como no menu de sugestões (pôster, título e tipo · ano; foto, nome e nome de usuário) e abrem direto; o termo digitado para chegar a elas não é guardado.
  - Somem ao digitar.
  - As recentes entram nas setas e no Enter como opções.
  - Mockups G e I de `consolidado.png` (no celular vale o X da #413 no lugar do voltar e Cancelar).

### Shell: `SiteHeader`, `NavLinks`, `FloatingNav`, `HeaderSearch`, `SiteFooter`, `UserMenu`

- **Para quê:** navegação
- **Detalhes:** desktop (`HeaderNav`, #548): pílula centralizada no cabeçalho (grade `1fr auto 1fr` a partir de `md`), mesmo visual da do celular (`bg-nav-surface`, `border`, `shadow-elevation-1`, `p-1`), itens `h-control-lg` (`h-touch` com `pointer-coarse`) com ícone `size-5` (`NAV_ICONS`; Descobrir usa a bússola) e rótulo `text-sm`, que só aparece de `lg` em diante (em `md` fica `sr-only` + `title`, para a busca de `w-48` caber); o ativo igual ao do celular (`bg-surface-raised`, `text-accent-text`, ícone preenchido). Logado: Seguintes, Descobrir, Biblioteca (Perfil fica no menu da foto); visitante: só Descobrir. Item compartilhado com o celular: `NavPillItem` (visual, `layout` `stack` ou `inline`) e `HeaderNavItems` (cliente, lê o caminho atual e desenha o indicador deslizante do desktop, #570: mede o item ativo e move por `translateX` com a largura acompanhando, porque os itens têm larguras diferentes; antes da primeira medida o próprio item desenha o fundo e a primeira medida não anima); `HeaderNavFallback` é a reserva do Suspense, só com Descobrir e sem o hook. `FloatingNav` (celular, só logado, #547): pílula flutuante com `bg-nav-surface` (translúcido, sem desfoque; opaco com "reduzir transparência"), `border`, `shadow-elevation-1`, `z-nav`, `bottom` `0.75rem` + `safe-area-inset-bottom`; itens `h-12` com ícone (`NAV_ICONS`; Descobrir usa a bússola) + rótulo `text-nav-label`, o ativo com ícone preenchido, `bg-surface-raised` e `text-accent-text`, `aria-current="page"`, foco visível. **Troca de aba animada (#570):** o fundo do ativo (`bg-nav-active`) é um indicador único que desliza entre os itens (`transform: translateX(índice * 100%)` com largura `100% / 4`, `duration-slow` e `ease-standard`, sem animar largura nem medir no navegador, já que os itens têm a mesma largura; sem salto na primeira renderização nem ao abrir pela URL; some se nenhuma aba está ativa); cor do ícone e do rótulo muda com `duration-fast`. `NavPillItem` aceita `ownHighlight={false}` para não desenhar o próprio fundo (a `HeaderNav` do desktop usa a mesma ideia com medição). Instantâneo com "reduzir movimento" (regra global). `data-bottom-nav` reserva `5rem` no fim do `body`; `ScrollToTopButton` fica `5.75rem` acima do fim no celular

### `UserMenu` (menu da foto) + `SiteInfoMenuItems`

- **Para quê:** menu da conta
- **Detalhes:**
  - celular: botão de 44px (`size-touch`, a foto segue com 32px), itens com 44px (`max-md:min-h-touch`), menu `w-72` (máx. largura da tela menos 1rem), sem folga nas bordas e itens sem cantos, para a linha inteira ser clicável; aviso do TMDB em `text-[11px]`; "O que vem por aí no Flomo" (`RoadmapMenuItem`, #250) logo depois de Configurações, sem cor de destaque, com `Badge` "Novo" à direita só enquanto há novidade não vista (sem back: `localStorage` `flomo:roadmap-visto` guarda a revisão vista, `ROADMAP_REVISION` em `content/roadmap-link.ts`; abrir a página apaga o selo; o menu "···" da landing e o menu do celular não repetem o link do rodapé); "Sair" em `text-destructive`, largura total; no fim, os links do rodapé e o aviso do TMDB (`md:hidden`), porque no celular logado o rodapé some (`body:has([data-bottom-nav]) > footer` em `globals.css`).
  - `SiteInfoMenuItems` também é o conteúdo do menu "···" da landing

### `LocalDate`

- **Para quê:** data de calendário (AAAA-MM-DD do catálogo) na lista de episódios (#331)
- **Detalhes:** formato da locale do navegador (`navigator.language`, pt-BR no HTML do servidor e na hidratação, porque a página é cacheada); lógica em `lib/format-calendar-day.ts`; nunca mostrar ISO cru ao usuário

### Landing: `LandingMenu`, `PosterWall`

- **Para quê:** landing do visitante
- **Detalhes:** mosaico desencontrado (colunas alternadas mais baixas), um ponto de luz, aviso TMDB dentro do menu "···"

Fora de `components/` mas de uso compartilhado nas telas de biblioteca: `following-list` (Seguintes: `NextUpCard` e a fila em `PosterRowGroup`; a aba "Em breve" é o `upcoming-list`, com as seções Hoje, Amanhã, Esta semana e Mais tarde, e o `upcoming-card`, linha inteira como link para o título, com "T2:E4 · nome" ou "Filme" e a data à direita em `accent-text`; o tipo Tudo/Séries/Filmes está no `FilterMenu` ("Filtros", #899), à direita do título; o item inteiro é o alvo (folha no desktop, tela do episódio no celular), sem hover; nome e pôster levam ao título e o botão de marcar fica acima com `z-10`), `library-card`, `watch-control` e `quick-mark` (check em círculo `size-11 rounded-full`, mesmo botão em Seguintes e no episódio). Visitante no episódio (#310): `WatchSlot` mostra o mesmo círculo `outline` `size-11 rounded-full`, na mesma posição do logado, como `Link` para `/entrar` (com retorno à tela), sem texto visível e com `aria-label`/`title` "Entre para marcar o que você já viu"; a frase longa espremia a coluna do texto em 320px (#139). O filme deslogado mantém a frase, `status-control`, `rating-control`.

## Filtros (padrão único)

Vale para toda tela que filtra ou ordena uma lista (#893).

- **Gatilho:** `FilterButton` (`catalog/`), com o ícone `filterOutline` e o rótulo "Filtros". Abaixo de `md` mostra só o ícone. Com `iconOnly` (Seguintes, #1216) é um botão redondo só com o ícone em qualquer largura. Com filtro fora do padrão fica em magenta e leva a contagem ("Filtros · 2").
- **Container pela quantidade de critérios:**
  - Poucos critérios de lista: menu (`FilterMenu`, `components/filter-menu.tsx`), um grupo de escolha única por critério com ✓ no item atual, e um grupo só fica sem título. As duas bibliotecas (Visualização, Tipo e Situação), Seguintes (Tipo), Buscar (Tipo) e ideias do "O que vem por aí" (Ordem e Mostrar).
  - Muitos critérios agrupados: no Descobrir, o mesmo `DiscoverFilterPanel` em folha com ✓ (celular), painel ancorado ao botão (desktop) ou coluna fixada (a partir de `xl`). Detalhes em `DiscoverFilterBar`.
  - Ajuste binário: nas Estatísticas, o `FilterButton` abre um `Popover` com o interruptor "Incluir importados" (`StatsFilterMenu`).
- **Faixa de nota (`RatingRangeFilter`, `catalog/`, #437):** dentro do `DiscoverFilterPanel`, `Slider` de dois pontos de 0 a 5 estrelas, de meia em meia, com o texto da faixa, "Limpar" e rótulos só nas pontas. O texto acompanha o arrasto e a lista só muda ao soltar. O chip ativo mostra "★ 3–4,5" ou "★ 3+" (sem máximo).
- **Fora do painel:** Tipo e Ordenar ficam à vista na barra do Descobrir (`FilterSelect`), por serem o que mais se troca.
- **Aplicação imediata:** sem botão "Aplicar". Descobrir e Buscar guardam os filtros na URL, assim como a biblioteca de outra pessoa. Na Biblioteca só o tipo vai para a URL, e em Seguintes e nas ideias o filtro é estado da tela.
- **Chip de filtro ativo (`ActiveFilterChips`):** um chip com "×" por filtro, no Descobrir e nas Estatísticas ("Sem importados").
- **Só no Descobrir:** contagem de resultados (`ResultCount`) e "Limpar", que aparece só com filtro ativo. Os menus têm poucas opções e voltam ao padrão pelo próprio item.
- **Segmentado:** `SegmentedControl` serve só para trocar de visão, nunca para filtrar.

**Escolhas com base no HIG**

- Conferido: escolha única entre opções excludentes é pop-up button, escolha de vários itens é pull-down button, folha é para tarefa curta e ocasional, e a página Searching cita filtrar e delimitar o escopo como útil (não há página própria de filtros).
- Diferenças assumidas: o gatilho mostra a contagem, e não a opção escolhida como um pop-up button. A folha tem ✓ sem "Cancelar", porque as escolhas já valeram.
- Não conferido no texto do HIG: botão de filtro que abre menu na barra (observado nas Fotos) e folha de critérios agrupados (observada no Mail), e a coluna lateral fixa (barra lateral e inspetor do macOS).

## Pendências do desenho (PR 3) ainda sem componente

`ProgressBar` com rótulo (S2:E4 · 9 de 16; hoje só o cartão da Biblioteca tem barra, estreito demais para rótulo ao lado) e `StatCard` (números do perfil; hoje são marcação local do perfil, sem componente). Só nascem com o 2º uso. Visual do SegmentedControl no desenho: pílula ativa em magenta sobre trilha cinza; padronizado em #122.

## Inventário #123 (desenho PR 3 × código)

- **Já igual**: `PosterCard` (pôster 2:3 `rounded-poster`, título 2 linhas), `PosterRow` (`rounded-card`, 12px de padding), barra `h-1` (4px) magenta, `SectionHeader` com títulos maiores no Descobrir.
- **Ajustes de propósito que viram padrão (mantidos)**: ranking em degradê no lugar da bolinha numerada do desenho; check em círculo dos episódios; largura da página `60rem`; cantos do card de episódio (substituído em #539 por linhas com divisor dentro da temporada, seguindo a lista agrupada do iOS; decisão do Renato 2026-12-06); título de seção `lg` e espaço entre seções do Descobrir; peso da aba do cabeçalho (#109/#110, `nav-link-style`); cursor de mão global (#118).
- **Alinhado ao desenho nesta rodada**: "Ver tudo ›" magenta com seta (era cinza, sem seta; substituído pelo título com chevron em #546); `EmptyState` em cartão preenchido centralizado (era texto solto; tracejado até a #613); `Skeleton` como primitivo.
- **Feito em #122**: visual do `SegmentedControl` e a aba Para assistir / Em breve de `/seguintes` (agora `SegmentedControl`).

### Biblioteca de outra pessoa (#761)

**Tela de biblioteca (#1051, #1053):** `LibraryScreen` (`app/_library/`; `LibraryBrowser` é a da própria) reúne `PageHeader`, `FilterMenu`, `LibrarySearch` (`Input variant="search"` com o ícone de busca, abaixo do título; vale 300 ms depois de parar de digitar ou no Enter; some na biblioteca vazia ou fechada), o `SegmentedControl` Tudo, Séries e Filmes (`fill tall`), o `StatusPills` (#1226: pílula `h-control-lg` com a contagem, uma linha que desliza no celular pelo `ScrollHintRow`, a escolhida em `bg-foreground text-background`, some na visão Ocultos; abas e pílulas lado a lado do `lg` em diante) e `LibraryBatches` (lotes de 60: carregam perto do fim e há sempre o botão "Carregar mais" (`outline`, com `Spinner`); falha mostra a mensagem e "Tentar de novo"). Na troca de filtro o conteúdo anterior fica esmaecido (`opacity-50`, `aria-busy`) até o novo chegar, e uma região `role="status"` anuncia a atualização e os títulos acrescentados. `TitleGrid` e `TitleRows` (`components/catalog/`) são a grade e a lista das duas bibliotecas.

`PersonLibraryPreview` (prévia no perfil: seções Séries e Filmes, `SectionHeader` com "Ver tudo", grade de 3 colunas no celular, 6 no `sm`, mostrando só as 3 primeiras no celular) e `PersonLibraryCard` (`PosterCard` com situação e, no filme, a nota "4,5 ★" quando visível; com a barra de andamento dentro do pôster) em `src/app/_profile/`. A tela `/@handle/biblioteca` usa `PageHeader` com `BackLink`, `FilterMenu` (`components/filter-menu.tsx`, #897: gatilho é o `FilterButton` do Descobrir, magenta e "Filtros · n" com filtro fora do padrão, n = grupos alterados (prop `count`); abre um `DropdownMenu` com um grupo de escolha única por critério e ✓ no item atual, padrão do menu das Fotos; um grupo = sem título) é usado nas duas bibliotecas, só com o grupo Visualização (tipo e situação ficam à vista, nas abas e pílulas). **Biblioteca de outra pessoa (#1053):** a mesma `LibraryScreen` da própria, por `PersonLibraryBrowser` (`app/_profile/`), com `BackLink` no `PageHeader`, sem a visão Ocultos, as mesmas abas e pílulas, filtros em `?tipo=`, `?visao=` e `?situacao=`, `PersonLibraryCard` na grade e `PersonLibraryRow` (`PosterRow` com situação, nota e barra de andamento, só a porcentagem) na lista. Fechada: só um parágrafo `text-muted-foreground`, sem motivo.

### `SocialLinks` (#631)

`src/components/profile/social-links.tsx`. Links de redes sociais do perfil: lista (`ul` com `aria-label`) de `Button` `outline` `size="icon-sm"` com contorno suave (`border-foreground/20!`: o logo em `foreground` é quem identifica o botão e mantém o contraste, então o contorno não precisa dos 3:1 dos campos) só com o logo da rede (`SocialIcon`, `size-5`, decorativo; o nome vai no `aria-label` e no `title`, pedido do Renato por economia de espaço), em linha que quebra (`flex-wrap gap-2`). Cada link vem pronto (`href` https montado por `socialLinkUrl`, `label`, `ariaLabel` "Rede: usuário (abre em outra aba)"), abre em outra aba com `rel="noopener noreferrer nofollow ugc"`. Sem links, não desenha nada. Fica abaixo de "seguidores / seguindo", no cartão do perfil. O nome (`h1`, utilitário `text-profile-name` em `globals.css`, 24/30px) encolhe no celular até a maior palavra caber na largura do bloco (`@container`, 0,9em por letra, `--name-fit` calculada na página), com piso de 18px; só abaixo disso a palavra quebra (`break-words`). No desktop o tamanho é fixo, porque o bloco fica numa coluna `auto`. No celular o cartão do perfil é uma grade de 3 colunas: foto grande (`size-28`, 112 px; `!` porque o `cn` não resolve o conflito com o tamanho do `Avatar`) à esquerda, nome, handle e contagens ao lado, ação à direita, e os ícones e a bio ocupam a largura toda embaixo; do `md` em diante volta a foto à esquerda, nome e ícones na coluna do meio e a bio à direita. A edição são sete campos `FormField` (um por rede) no formulário do perfil, com o nome de usuário na rede (nunca o endereço). `SocialIcon` (`social-icon.tsx`) guarda os logos do pacote Simple Icons (CC0) em SVG inline, todos num quadro de 24 px e monocromáticos em `currentColor` (decisão do Renato, 2026-12-10: perfil padronizado e respeitando o tema; os arquivos oficiais de cada marca foram testados e descartados por margens e pesos desiguais). **Pendência:** os termos de marca do Letterboxd proíbem uso comercial e sugestão de vínculo sem autorização; o Renato decidiu usar o logo assim mesmo (2026-12-10), então falta pedir autorização a eles.

### `TextLink` (#553)

- **Para quê:** links de texto (`src/components/text-link.tsx`; `textLinkVariants` para `<a>` e quando o `Link` precisa de outras props). Substitui o sublinhado só no hover, que parecia elemento sem estilo.
- **`inline`** (padrão): dentro de texto corrido (Termos, Privacidade, e-mail de contato, "Sobre"). `text-accent-text`, sublinhado fino sempre visível (`underline-offset-4`), que engrossa no hover.
- **`standalone`**: link solto (contagens de seguidores/seguindo, rodapé). Sem sublinhado; no hover, `bg-muted` e `text-foreground`, com `-mx-1 px-1` para o texto não sair do lugar. Foco visível com anel.
- Fora (de propósito): `Button variant="link"` e `Badge variant="link"` (continuam), nome do título na lista de seguindo (todo o cartão é o link; o hover só muda a cor para `accent-text`) e o `Prose`.

### `HelpItem` e `HelpScreenshot` (`help/`, #479)

- **`HelpItem`:** pergunta da Ajuda (`/ajuda`) sobre o `DisclosureItem`. Várias ficam abertas ao mesmo tempo. A resposta usa `TextLink` para levar aonde a ação acontece. Perguntas em `src/content/help.ts`.
- **`HelpSearch`** (#1220): campo de busca com lupa sobre as perguntas (`filterHelp`, sem diferenciar maiúsculas e acentos, todas as palavras), grupos em `ListSection` (duas colunas no computador) e mensagem quando nada é encontrado.
- **`HelpScreenshot`:** imagem de um trecho da interface, uma por tema (`.dark` escolhe), com o controle citado contornado. As imagens (`public/ajuda/`) e os tamanhos (`src/content/help-images.json`) são geradas por `e2e/ajuda-capturas.spec.ts`, com títulos inventados e sem pôsteres. Ao mudar uma tela citada, gerar de novo.

### Feedback do acesso antecipado: `FeedbackCard`, `FeedbackButton` (`feedback/`, #646)

- **Para quê:** ouvir quem testa uma funcionalidade. Os dois servem a qualquer funcionalidade, com a chave dela.
- **Detalhes:** `FeedbackCard` é um cartão inline (nunca modal) depois do momento de valor, com "Enviar", "Agora não" (`outline`) e "Não perguntar mais" (`ghost`). `FeedbackButton` é um `Button` `outline` `sm` que abre um `Dialog` com o mesmo formulário (`FeedbackFields`) e o contato para erros. Fica no `action` da `SettingsSection` da funcionalidade e na lista "Em teste para você" (Configurações > Acesso antecipado). A nota usa `StarRating whole` (só estrelas inteiras, `lg`). As perguntas de resposta fixa usam `ChoiceQuestion` (rádios em linha) e a pergunta própria de cada funcionalidade fica em `feature-questions.ts`.
- **Administração:** `/admin/feedback` usa `FeatureSelect`, `FeedbackSummary` e `FeedbackAnswers` (`SettingsRows`, cada resposta com `PersonIdentity`).

## Ajustes da revisão do redesign

- **`FilterMenu`:** no celular abre em folha (`Dialog` com `FilterSection`, `FilterOptionRow` e "Concluir"); de `md` em diante segue menu.
- **`ConfirmDialog` (rodapé `confirm`):** título e texto centralizados só no celular, à esquerda de `sm` em diante.
- **Cabeçalho ao carregar:** `session-hint` (`lib/session-hint.ts`) deixa o esqueleto mostrar o menu completo para quem já entrou.
- **`CommentList`:** os comentários ficam num cartão, e o vazio some quando já há o comentário da própria pessoa.
- **Vidro na navegação:** `Switch`, como o alto contraste.
- **Esqueletos:** série e episódio seguem as duas colunas da tela, e Configurações usa `SettingsSkeleton` (três cartões).
