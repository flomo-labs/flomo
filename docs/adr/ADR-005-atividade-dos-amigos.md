# ADR-005: Atividade dos amigos (drawer, prateleiras e título)

- **Status:** Proposto
- **Data:** 2026-12-09
- **Decisores:** Renato
- **Issue:** #85

## Contexto

A #85 previa um feed de atividade com outbox e `pg_cron`. Na conversa de produto, a ideia mudou: uma aba de feed seria só uma lista interminável e ficaria vazia com poucos amigos. A atividade dos amigos passa a aparecer em três lugares que já existem ou são leves: um drawer lateral (ao estilo do Spotify), prateleiras no Descobrir e "amigos assistiram" na tela do título.

Hoje a biblioteca e o histórico de uma pessoa não aparecem para ninguém. Esta funcionalidade os torna visíveis a quem a segue, então privacidade e custo de leitura são as duas decisões centrais.

## Decisão

### Produto

1. **Três superfícies, sem aba de feed.**
   - Drawer de atividade: coluna recolhível à direita no desktop (estado lembrado) e folha aberta por ícone no cabeçalho no celular; lista cronológica do que quem a pessoa segue fez. Só busca dados enquanto está aberto.
   - Prateleiras no Descobrir, só visíveis quando há dados, entrando na personalização do Descobrir (#112/#113).
   - Na tela do título: "N amigos assistiram", com avatares e notas.
2. **Chamada para ação** quando não há amigos com atividade: "Siga pessoas para ver o que elas assistem" (busca de pessoas).
3. **Quem aparece:** só quem a pessoa segue com vínculo aceito, sem bloqueio em nenhum sentido; nunca o próprio usuário.
4. **Só "ao vivo":** registro retroativo e importado nunca entra (regra de negócio já existente). Eventos ao vivo anteriores ao lançamento entram, limitados pela janela de 30 dias; não haverá `activity_sharing_since`. Desmarcar um registro o remove.

### Privacidade (opt-out com controle granular)

- Ligado por padrão para contas de maiores de idade, com **aviso ativo** no lançamento (banner e e-mail) e um lugar claro em Configurações para desligar.
- Interruptores separados: compartilhar o que assisti, notas, curtidas, comentários. Aplicados na leitura, então desligar vale também para o que já foi registrado.
- Recíproco (#777, decisão de 2026-12-10): quem desliga um tipo deixa de ver esse tipo dos amigos.
- Menores de 18: padrão desligado (ver Idade).
- Comentários já são visíveis a quem pode ler o perfil; não há exposição nova. **Curtidas são exposição nova:** a regra atual (#396) mostra só a contagem, sem lista de quem curtiu. Mostrar "fulano curtiu" a quem o segue muda essa regra, que será atualizada em `docs/regras-de-negocio.md`, e a curtida tem interruptor próprio.
- Isto é uma análise técnica, não parecer jurídico: validar com quem entenda de direito digital antes de abrir ao público.

### Idade (ECA Digital)

O ECA Digital (Lei 15.211/2025) não aceita só a autodeclaração. Opções, da mais barata à mais robusta: (a) data de nascimento obrigatória no cadastro, fonte do padrão desligado para menores (fraca, mas é o mínimo e define o padrão); (b) verificação por terceiro (estimativa facial ou documento), cara e com dado pessoal sensível; (c) esperar a regulamentação da ANPD. Decisão proposta: **(a) agora**, registrar no plano a evolução para (b) conforme a regulamentação, e manter os termos restritos a maiores de 18. O que varia entre maior e menor é só o padrão da atividade; a idade em si nunca aparece a outras pessoas.

### Escala

Leitura calculada (pull), sem outbox nem `pg_cron`:

- O custo cresce com **quantas pessoas a pessoa segue**, não com quantos seguidores ela tem; conta com muitos seguidores não é problema.
- Função `app.friend_activity(cursor)` (`security definer`, `set search_path = ''`) aplica seguir aceito, bloqueio e interruptores.
- Índice parcial em `watch_events (user_id, watched_at desc) where source = 'live'`.
- Limites: janela de 30 dias, teto de eventos por pessoa, teto de contas seguidas consideradas (500), página de 30 por cursor.
- Cache de servidor curto (cerca de 60 s) por usuário e por prateleira; drawer fechado não faz consulta; sem polling nem realtime.
- Prateleiras e "amigos assistiram" usam consultas agregadas separadas, com o mesmo cache.
- Caminho de evolução, se pesar: tabela de feed por usuário alimentada na escrita (push), com pull só para contas muito seguidas (modelo híbrido), sem mudar a interface.

## Proposta de primeira entrega (a confirmar)

**Ações no drawer:** assistiu (episódio ou filme, agrupando maratonas da mesma série em até 6 h, com a nota junto quando o evento é de um item; nota sozinha, sem registro ao vivo, não é evento, porque a tabela de notas não distingue importação), comentário em título público e curtida em comentário (agrupada: "curtiu 4 comentários"; mostra o comentário e o autor só se a pessoa puder lê-lo).

**Prateleiras:** "Assistidos pelos seus amigos", "Em alta entre seus amigos" (30 dias), "Bem avaliados por quem você segue".

## Fora do escopo

Notificações (#87), "Início social" (#257), recomendações a partir de amigos, mensagens.

## Consequências

- A #85 deixa de ser "outbox e feed" e é refeita em histórias de back-infra e front (épica sugerida `epic/atividade-amigos`, criada pelo Renato).
- Migrations aditivas: interruptores de privacidade, data de nascimento, função e índice. Exigem security-review e testes de integração de visibilidade (privado, bloqueio, retroativo, interruptores, menor).
- `docs/regras-de-negocio.md` ganha a regra de atividade e a linha "Feed e estatísticas" é atualizada na primeira história.
- `/em-breve` ganha o item (Planejado).
