# Changelog

Todas as mudanças relevantes do Flomo ficam neste arquivo.
Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e versões no padrão [SemVer](https://semver.org/lang/pt-BR/).
Como preencher: [docs/versionamento.md](docs/versionamento.md).

## [Não lançado]

### Alterado

- A Biblioteca ganhou as abas Tudo, Séries e Filmes e uma pílula com a contagem para cada situação, no lugar das seções por situação (#1226).
- Os comentários de séries e filmes ficam na aba Comentários da tela do título, no lugar do painel lateral. Filmes ganharam as abas "Sobre" e "Comentários" (#1224).
- Visual: as estrelas e a média das notas ganharam uma cor própria, e o tema escuro tem cartões um pouco mais claros e um aviso de "salvo" em verde mais vivo (#1212).
- Visual: botões, o seletor de visões, os interruptores e as listas foram redesenhados. O seletor ficou neutro, o interruptor ficou maior e o botão pequeno voltou a ter texto branco no tema claro (#1213).
- Visual: folhas, janelas, menus e avisos foram redesenhados. No celular, as janelas com algo a salvar têm os botões no topo, os avisos ficaram neutros e os menus ganharam divisórias (#1214).
- Visual: pôsteres, episódios, temporadas e notas foram redesenhados. O episódio visto fica com o check verde e mostra a sua nota e o dia em que foi assistido, a média da temporada aparece ao lado do nome, o número do ranking fica no canto do pôster e a sinopse de cada episódio passa a ficar só na tela dele (#1215).
- Visual: Seguintes e Em breve foram redesenhados. O próximo item aparece em destaque, com imagem e um botão grande para marcar, o resto fica em "Na fila" e os lançamentos mostram a data à direita (#1216).
- Visual: as telas de série, filme e episódio foram redesenhadas. A imagem ocupa a largura do celular com o pôster e as notas ao lado do nome. A série ganhou as abas Episódios, Sobre e Comentários e o botão que marca o próximo episódio, e "Onde assistir" virou uma lista por serviço. O símbolo de check ficou mais grosso e alinhado (#1217).
- Visual: Descobrir e Buscar foram redesenhados. As listas do Descobrir ficam em uma linha, que desliza no celular e tem setas no computador (#1225), "Em alta", "Nos cinemas" e as listas de amigos mostram até 24 títulos, cada pôster ganhou o botão de adicionar à biblioteca (#1234), e a busca mostra os resultados em um grupo só, com as buscas recentes abaixo do campo (#1218).
- Visual: Biblioteca, Perfil e Seguidores foram redesenhados. A barra de andamento no pôster ganhou volume e fica verde quando a série está em dia, o aviso do topo ocupa uma linha, as medalhas viram uma linha de miniaturas que abre uma tela própria e cada pessoa das listas tem o botão de seguir à vista (#1219).
- Seguintes mostra no destaque quanto da temporada já foi visto, a Biblioteca mostra abaixo do nome o episódio em que a pessoa parou, e Seguidores e Seguindo viraram abas da mesma tela (#1222, #1228, #1229).
- Visual: as demais telas foram redesenhadas. Notificações separa "No app" e "Por e-mail", a Ajuda ganhou busca, Configurações ganhou o botão "Sair", "O que vem por aí" tem uma aba para cada situação, "Perfil privado" virou um interruptor e Estatísticas, Sobre, Termos e Privacidade ficaram mais limpas (#1220).

### Corrigido

- Revisão do redesign: o aviso do app flutua sem empurrar a tela, os esqueletos têm o formato das telas, o cabeçalho não muda ao carregar, os filtros abrem em folha no celular e o episódio ganhou setas de anterior e próximo no lugar da faixa da temporada.
- O botão "Voltar ao topo" aparece em todas as telas longas, como Seguintes.
- Revisão do redesign: ajustes de alinhamento, textos e estados vazios em Configurações, Buscar, Biblioteca, Perfil, Descobrir, Seguintes e nas telas de série e episódio.
- Revisão do redesign: o indicador de notificações ficou menor e sem contorno, o botão "Limpar" do Descobrir tem o tamanho dos outros, o botão de seguir no perfil tem a altura do botão ao lado e o espaçamento do episódio ficou uniforme.
- Revisão do redesign: na tela do título no computador, a coluna lateral não muda de lugar ao trocar de aba, a média do Flomo vem acima da sua nota e o filme também mostra as médias na aba "Sobre".
- Seguintes: em telas estreitas, o botão ao lado do título deixa de sair da tela.
- A busca deixa de abrir em tela cheia no computador.
- Menus, listas de escolha e o painel de filtros deixam de piscar quando são fechados logo depois de abrir (#1218).
- Folhas e janelas também deixam de piscar ao fechar no meio da abertura (#1220).
- Calendário de lançamentos: o dia 1 volta a ficar sob o dia da semana certo quando o mês não começa no domingo.
- Na folha dos Seguintes, o contorno das reações e do personagem escolhidos na segunda coluna não aparece mais cortado na borda.

## [0.24.0] - 2026-12-31

### Adicionado

- Descobrir: "Personalizar" muda a ordem das listas e oculta as que a pessoa não quer ver. Na ordem padrão, "Em alta" vem primeiro (#113).
- Descobrir: as listas "Porque você assistiu", com sugestões a partir do que a pessoa viu, "Quem viu também viu" e "Populares no Flomo" (#93).
- Categorias: a página do título mostra quando é Novela, Anime, Programa de TV ou Documentário, e o filtro Tipo do Descobrir ganhou Programas de TV e Documentários (#92).

### Alterado

- A Política de privacidade explica que o que foi assistido é usado para sugerir títulos e conta, sem identificar ninguém, nas listas do Descobrir (#93).

## [0.23.0] - 2026-12-31

### Adicionado

- Rever a série inteira: com tudo marcado, "Assistir de novo" no menu da série põe a série de volta nos Seguintes. As datas anteriores continuam nos registros de cada episódio (#91).
- Opção de alto contraste em Configurações > Aparência: contornos, ícones e textos de apoio mais fortes nos dois temas. Sem escolha, segue o ajuste de contraste do aparelho (#791).
- Na folha dos Seguintes, depois de marcar como visto, dá para escrever um comentário sobre o episódio ou o filme sem sair dela (#788).

### Alterado

- Importar histórico agora começa numa lista de serviços, com a situação de cada um, e cada serviço tem a sua tela (#792).
- A folha dos Seguintes abre mais estreita e cresce ao marcar como visto, em duas colunas, e os botões de reação ficaram menores e com a mesma altura (#788).
- Na atividade dos amigos, cada pessoa vê dos outros só os tipos que também compartilha (assistidos, notas, curtidas e comentários) (#777).
- Os ajustes de privacidade da biblioteca e da atividade passam a falar em compartilhar, e a Ajuda e o aviso da atividade dos amigos explicam que o que você vê dos outros acompanha o que você compartilha (#778).
- Os avisos de limite de uso usam um texto único, e algumas telas deixaram de detalhar regras internas, como o formato do código de convite (#757).

## [0.22.0] - 2026-12-30

### Adicionado

- Quem está no acesso antecipado pode contar o que achou: botão "Enviar feedback", lista "Em teste para você" e um cartão depois da primeira importação (#646).
- Tela de Ajuda, no rodapé e no menu da foto, com perguntas frequentes ilustradas, as novidades da versão e o contato (#479).
- Tira-teima: na tela de um filme ou episódio assistido e na folha dos Seguintes, o Flomo compara com outros que já têm nota e sugere a nota em até 4 perguntas. Ela só é salva com confirmação (#286).
- A importação de histórico continua com a tela fechada: depois de confirmar a prévia, o servidor grava sozinho e um aviso aparece nas notificações ao terminar (#580).
- Dá para baixar os próprios dados em Configurações > Conta, num .zip com JSON e planilhas (#90).
- O Flomo passa a guardar os registros de acesso (IP, data e hora) por 6 meses, como o Marco Civil da Internet prevê (#90).
- Dá para silenciar uma pessoa pelo menu do perfil: os comentários e a atividade dela deixam de aparecer para quem silenciou, sem avisar ninguém. A lista fica em Configurações > Privacidade (#800).
- Busca por título dentro da sua biblioteca e da biblioteca de outra pessoa (#1054).
- Na importação, a série que não casa sozinha vem com sugestões pelo nome, e a escolha vale para todos os episódios dela (#582).
- Área de medalhas no perfil, com a medalha "Rewatch 2026" para toda conta criada até 10 de janeiro de 2027 (#1042).
- Quem abre o Rewatch ganha a insígnia do seu time nas medalhas do perfil, visível depois da temporada (#1043).

### Alterado

- Os comentários da série e das temporadas abrem num painel ao lado (no celular, numa folha), com aviso de spoiler em temporada não terminada. Os de episódio ficam na página do episódio, e "Onde assistir" ficou mais compacto (#1166).
- Na atividade dos amigos, tocar no comentário leva até ele, destacado, com o spoiler ainda escondido (#747).
- No computador, a capa da tela do título aparece mais nítida (#665).
- A atividade dos amigos vazia explica o caso (ninguém seguido ou nada recente) e traz o botão "Buscar pessoas". No Descobrir, o convite vira um cartão baixo (#738).
- O link para redefinir a senha abre em qualquer aparelho ou navegador, não só no que fez o pedido (#715).
- Uma importação pode ser desfeita por 90 dias, e o histórico de importações mostra até quando (#644).
- No celular, a pílula do cabeçalho se transforma na barra de busca ao tocar na lupa e encolhe de volta ao fechar (#604).
- Na fila de pendências da importação, a série com um só episódio pendente também aparece como série, com a contagem, e o botão Confirmar só aparece quando há um título para escolher (#581).
- A atividade dos amigos sai do acesso antecipado e passa a valer para todas as contas, com aviso no app sobre o que é compartilhado (#731).
- A Política de privacidade explica o que quem segue você pode ver e o uso da data de nascimento (#731).
- O banco de dados passa a ter cópia de segurança diária e criptografada, e a Política de privacidade explica por quanto tempo ela é guardada (#657).
- O filtro de nota do Descobrir virou uma faixa: dá para escolher a nota mínima e a máxima, de meia em meia estrela (#437).
- Os Termos de uso e a Política de privacidade explicam as denúncias, a moderação, a contestação e por quanto tempo esses registros são guardados (#821).
- O selo "beta" ao lado do logo saiu do cabeçalho em todos os tamanhos de tela. A versão no rodapé de Configurações continua igual (#1017).
- A sua Biblioteca abre mais rápido, mesmo com milhares de títulos: a entrada mostra alguns por situação, com o total, e as listas completas carregam aos poucos. O filtro por situação é novo e os filtros ficam no endereço da tela (#1051).
- A biblioteca de outra pessoa passa a ter o mesmo desenho da sua, com visão geral e listas carregadas aos poucos (#1053).

### Corrigido

- Na busca, escolher "Pausado" ou "Abandonado" no menu "⋯" fecha o menu, como as outras opções (#458).
- A medição de visitas deixa de receber o nome de usuário dos perfis, o texto buscado e os códigos presentes em links (#456).
- Na folha dos Seguintes, o botão "⋯" ficou do mesmo tamanho do botão "Assistido" (#763).
- Em telas estreitas, o cabeçalho de quem está logado cabe na largura, sem rolagem para o lado (#1017).
- Nas pendências da importação, a busca por outro título aceita um único caractere, como o filme "M" ou a série "V" (#1048).
- O Rewatch abre normalmente para quem assiste mais aos sábados. Antes a página mostrava um erro.
- Na biblioteca de outra pessoa, o "Ver mais" que trocava os títulos em vez de acrescentar saiu (#1045).
- No Rewatch, o rolo de filme não mostra mais um risco fino na diagonal.

## [0.21.0] - 2026-12-26

### Adicionado

- Rewatch 2026: o seu ano em séries e filmes, com blocos, stories animados, perfil de espectador e imagem para compartilhar, no ar até 10 de janeiro. Entradas em Seguintes e no Perfil (#1024).

### Corrigido

- As Estatísticas passam a contar as notas dadas no app, e cada filme ou episódio avaliado conta uma vez (#1026).
- Em Seguintes, os filtros Séries e Filmes não perdem mais títulos quando há muitos do outro tipo na fila: o limite de 50 passa a valer para cada tipo (#1019).

## [0.20.0] - 2026-12-25

### Adicionado

- Filme e episódio reassistidos mostram quantas vezes foram assistidos ("Assistido 3× · data"), e o cabeçalho da temporada mostra quantos episódios foram reassistidos (#1003).
- A importação traz as vezes reassistidas do TV Time (episódios), Suite TV, Bingers e Letterboxd. Enviar de novo um arquivo já importado acrescenta só as repetições que faltam (#1002).
- A prévia da importação mostra quantas vezes reassistidas vão entrar (#1003).
- Aba "Em breve" em Seguintes, com os próximos episódios e filmes da biblioteca agrupados por data (#741).
- Calendário de lançamentos na aba "Em breve": o mês no computador e a semana no celular, com a quantidade por dia e os itens do dia escolhido (#742).
- As datas de lançamento dos títulos que estão em bibliotecas passam a ser atualizadas sozinhas, várias vezes por dia, sem depender de alguém abrir a página do título (#740, #1011).

## [0.19.0] - 2026-12-24

### Adicionado

- E-mail para o que é essencial: pedido para seguir o seu perfil (para maiores de 18 anos, no máximo um por dia, com link para deixar de receber) e, sempre, aviso da moderação, medida aplicada à conta e resultado de contestação (#828).
- Coluna "E-mail" em Configurações > Notificações, ao lado de "No app", para ligar ou desligar o e-mail de pedido para seguir e o de novidades (#829).
- Aviso no app sobre a atualização da Política de Privacidade (#829).

### Alterado

- A Política de Privacidade passa a descrever os e-mails de notificação, com a base legal de cada um e por quanto tempo o registro de envio é guardado (#828).

## [0.18.0] - 2026-12-24

### Alterado

- Nas Estatísticas, o botão de filtro passa a ser o mesmo "Filtros" das outras telas, com destaque magenta e contagem quando "Incluir importados" está desligado, e a frase "Sem importados." vira um chip com "×" que volta a incluir. No Descobrir, Tipo, Ordenar e Filtros ficam à direita, o total de resultados fica à esquerda e aparece uma vez só, e o "Limpar" ganha fundo e passa para depois dos filtros ativos (#987).
- Em "O que vem por aí no Flomo", o botão de filtros das ideias passa a ser o mesmo "Filtros" das outras telas, com contagem quando há filtro ou ordem fora do padrão (#900).
- Na biblioteca de outra pessoa, o botão "Filtros" passa a ser o mesmo da sua Biblioteca, com destaque magenta e contagem. Visualização (Por situação, Pôsteres, Lista), tipo (Tudo, Séries, Filmes) e situação ficam no menu do botão, que fica na linha do título, e o seletor ao lado deixa de existir (#898).
- Na Buscar, o filtro de tipo (Tudo, Séries, Filmes) passa para o botão "Filtros", o mesmo das outras telas (#899).
- Nos Seguintes, o filtro por tipo (Tudo, Séries, Filmes) passa para o botão "Filtros", o mesmo da Biblioteca e do Descobrir, com destaque magenta e contagem quando há filtro. O seletor Para assistir / Em breve continua como está (#899).
- Na sua Biblioteca, o botão de filtros passa a ser o mesmo "Filtros" do Descobrir, com destaque magenta e contagem quando há filtro. A visão (Por situação, Pôsteres, Lista e Ocultos) e o tipo (Tudo, Séries, Filmes) ficam no menu do botão, e o seletor ao lado deixa de existir (#897, #899).
- No Descobrir, o total de resultados ("1.248 títulos") aparece ao lado do botão Filtros e cada filtro aplicado vira um chip com "×", para tirar só aquele sem abrir o painel. Os dois são anunciados por leitores de tela quando mudam (#896).
- Todas as folhas de baixo e diálogos do app passam a ter o mesmo desenho: cabeçalho fixo com título e botão de fechar, corpo que rola sozinho e, quando há ações, rodapé fixo na base. No "O que há de novo", por exemplo, o fechar e o "Entendi" não saem mais da tela quando a lista é longa (#903, #714).
- No Descobrir, em telas largas (a partir de cerca de 1280 px), o painel de filtros ganhou um botão de alfinete: ao fixar, ele vira uma coluna à esquerda da grade, sempre à vista, e as escolhas atualizam a grade na hora. Com a coluna fixada a grade passa de 6 para 5 pôsteres por linha. O botão de alfinete da coluna volta ao painel junto ao botão Filtros, e a escolha fica salva neste navegador (#895).
- No Descobrir, os filtros de gênero, serviço, ano e nota ficam todos atrás de um botão "Filtros", que mostra quantos estão ativos. No celular abre uma folha com ✓ e no computador um painel junto ao botão, com as mesmas opções. Tipo e Ordenar continuam à vista na barra. O ano exato agora abre num diálogo curto (#894).
- Conta banida continua entrando para ver o aviso, contestar, exportar os dados e excluir a conta, mas não cria nem altera mais nada no Flomo (biblioteca, episódios, notas, reações, curtidas, ideias e moderação). Apagar o que é seu continua liberado (#815).

### Adicionado

- Seção "Ideias" na administração (/admin/ideias), para quem tem a permissão de ideias: publicar, recusar com motivo ou fundir as sugestões em análise, mudar o andamento das publicadas e definir a ordem delas em /em-breve.
- Seção "Contas" na administração (/admin/contas), para quem tem a permissão de sanções: buscar uma conta pelo nome de usuário e advertir, suspender ou banir sem precisar de denúncia, ver as contas suspensas ou banidas e desfazer sanções (#964).
- Na fila de denúncias, a moderação vê o conteúdo do perfil denunciado e pode limpar o nome de exibição, a bio, a foto ou o nome de usuário, com motivo. A pessoa é avisada e pode contestar (#818).
- Quem sugeriu uma ideia em /em-breve recebe uma notificação quando ela é publicada, entra em estudo, é planejada, entra em desenvolvimento, é lançada, recusada ou juntada a outra. Dá para desligar em Configurações > Notificações (#933).
- Quem contesta um aviso ou uma sanção da moderação recebe uma notificação com o resultado, que leva aos avisos da moderação. Ela não pode ser desligada (#835).
- Verificação contra robôs (Cloudflare Turnstile) ao criar conta, entrar com senha e pedir a redefinição de senha. Na maioria das vezes ela acontece sem nenhum toque (#338).
- Limite de comentários publicados em pouco tempo, com um aviso na tela ao passar dele (#820).

## [0.17.0] - 2026-12-22

### Adicionado

- Compartilhar story: num filme ou episódio marcado como assistido, o menu "…" gera uma imagem para o story do Instagram, nos modelos "Holofote" e "Tela cheia", com prévia e opção de esconder a nota e a data. No celular ela vai pelo menu de compartilhar do aparelho, e também dá para baixar (#957).
- Duas novas reações para episódios e filmes: "amei" e "gostei", que se juntam às 10 que já existiam (12 no total). A lista passa a vir do mais positivo ao mais negativo, e as reações que você já marcou continuam como estavam (#765).
- Em "O que vem por aí no Flomo", agora dá para votar nas ideias da comunidade e sugerir novas. O que está em desenvolvimento aparece no topo, com o progresso, e quem está logado vê as próprias sugestões em análise. Quem não tem conta vê tudo e é levado a entrar ao tentar votar (#266).
- Em Configurações > Conta, nova opção "Apagar meu histórico": limpa sua biblioteca, o que você assistiu, notas, reações, personagens favoritos e importações, e mantém sua conta, perfil, seguidores, comentários e preferências. Antes de apagar, a tela mostra exatamente o que sai e o que continua; não tem volta e pede uma entrada recente (#878).
- Quem já tem conta, é maior de 18 anos e informou a data de nascimento recebe um e-mail único avisando que a biblioteca agora aparece no perfil. Todo e-mail de aviso traz um link para deixar de receber esse tipo de mensagem, e os e-mails da conta, como a redefinição de senha, não são afetados (#783).

### Alterado

- Desmarcar um filme ou episódio como assistido agora apaga a nota que você deu, e ela deixa de contar nas médias. Se sobra outro registro (item revisto), a nota fica. Notas que restavam em itens já desmarcados também são apagadas (#142).
- A tela de detalhes de séries e filmes foi redesenhada: cabeçalho com a imagem do título ao fundo e pôster maior, uma ação principal em destaque, as médias do Flomo e do TMDB lado a lado, sinopse com "Ver mais" e, no computador, uma coluna ao lado com as notas, os amigos e onde assistir. No filme, marcar como visto funciona como no episódio (data, registros, ver de novo e desmarcar com confirmação) e, depois de marcado, aparecem a sua nota, as reações e o voto no personagem favorito. Desmarcar o filme avisa que as reações e o voto saem junto quando não sobra nenhum registro (#928).
- A Política de Privacidade passa a descrever os avisos de novidades por e-mail (base legal, opção de não receber, por quanto tempo guardamos o registro) e a transferência internacional de dados para a Resend. Os e-mails de aviso ganham, no rodapé, o link da política e o contato (#783).
- Os e-mails de confirmação de cadastro, redefinição de senha e troca de e-mail ganham o visual atual do Flomo: logo, cores do app, botão em pílula e versão clara e escura conforme o seu aparelho (#790).
- Quando a conta está suspensa ou banida, comentar, seguir, denunciar e editar o perfil agora mostram "Sua conta está suspensa até {data}" com um link para os avisos da moderação, em vez de um erro genérico (#814).
- Os menus de três pontos, da foto de perfil e de filtros ficam mais fáceis de tocar no celular: itens de 44 px, mais espaço em volta, sem encostar na borda da tela e com altura que aproveita a área disponível (#784).
- Na sua Biblioteca, a barra de andamento das séries agora fica dentro do pôster e colorida, como na biblioteca dos amigos. A contagem de episódios aparece ao passar o mouse sobre o pôster e na visão em Lista (#889).
- As contagens de reações e de personagem favorito de um episódio ou filme só aparecem depois que você reage ou vota nele, para a ordem dos mais votados não influenciar o voto (#885).
- Depois que você vota no personagem favorito, a lista se reorganiza pelos mais votados, com uma animação suave. Antes do voto, ou depois de tirá-lo, a lista fica na ordem do elenco e sem números. Vale na tela do episódio, na página do filme e na folha dos Seguintes (#886).
- O botão redondo de marcar episódio como assistido agora mostra um check cinza bem fraco enquanto o episódio não foi visto, para deixar claro o que ele faz (#883).
- Nas Estatísticas, os gráficos de Episódios, Filmes e Tempo assistido passam a mostrar os rótulos do eixo X conforme o período: dia da semana, dias do mês, meses do ano ou anos. Em Tudo, o resumo mostra os últimos 10 anos nos cartões de Episódios e Filmes e os últimos 20 no Tempo assistido, e o detalhe segue mostrando todos. O Tempo assistido do resumo passa a ser em barras, como Episódios e Filmes, e o detalhe de Tempo, Episódios e Filmes ganha um gráfico de linha com o acumulado no período (#881).

### Corrigido

- No desktop, o botão de voltar ao topo deixa de ficar escondido atrás do painel de Atividade dos amigos quando ele está aberto: passa a ficar ao lado dele (#889).
- Episódios sem tradução em português passam a mostrar o nome em inglês, em vez de "Episódio 1", "Episódio 2" etc., como no TMDB (ex.: temporada 7 de Dragula).

## [0.16.0] - 2026-12-13

### Adicionado

- Nova tela de Estatísticas, aberta pelo seu perfil: tempo assistido, episódios, filmes, notas e biblioteca por semana, mês, ano ou no total, com a variação em relação ao período anterior. Setas permitem voltar e avançar entre semanas, meses e anos. O botão de filtro permite incluir ou não o que você importou de outros apps (#564).
- Nas Estatísticas, tocar no nome de um cartão abre o detalhe: barras por dia, mês ou ano com a variação e a média por dia, gêneros mais vistos, distribuição das notas e a divisão entre episódios e filmes. As setas de período, o seletor e o interruptor de importados valem também no detalhe, e cada gráfico tem uma tabela equivalente para leitor de tela (#860).
- Nas Estatísticas, o que você importou de outros apps aparece em cinza com listras e tem legenda própria nos gráficos (#564).

### Alterado

- Por dentro, as regras de leitura do banco foram consolidadas para evitar avaliações repetidas e deixar as consultas mais rápidas, sem mudar o que cada pessoa pode ver (#866).
- No perfil, as horas assistidas passam a somar toda visualização, inclusive quando você revê um episódio ou filme. Séries, filmes e episódios vistos continuam contando cada item uma vez (#861).
- Na administração, a fila de denúncias, as contestações de ações e as contestações de sanções viraram tabelas, com colunas ordenáveis (alvo, tipo, motivo, data e status). O detalhe completo (motivo, comentário citado, mensagem da pessoa) e as ações abrem em um diálogo ao tocar na linha. No celular, cada item é um cartão com o botão Ver detalhes ao lado do título e um chevron para mostrar ou ocultar os dados (#852).
- Na administração do acesso antecipado, funcionalidades, pedidos de acesso, pessoas no programa e códigos de convite viraram tabelas, com colunas ordenáveis. As funcionalidades mostram a chave, o estado (editável na própria linha) e quantas pessoas veem. No celular, cada item é um cartão, com a ação ao lado do nome e um chevron para mostrar ou ocultar os detalhes (#851).
- Na administração, a lista de moderadores virou uma tabela: uma pessoa por linha, uma coluna com interruptor para cada permissão e o botão Remover. No celular, cada pessoa aparece em um cartão, com o Remover ao lado do nome e um chevron para mostrar ou ocultar as permissões. O menu da administração no celular virou uma lista de seções, como em Configurações, sem rolagem lateral (#850).
- Passamos a medir visitas ao site de forma agregada, com o Vercel Web Analytics, sem cookies e sem identificar você. A página de privacidade foi atualizada (#847).

## [0.15.0] - 2026-12-13

### Adicionado

- Central de notificações: um sino no cabeçalho mostra quantos avisos você ainda não leu e abre um painel com os mais recentes. Há também a página Notificações com a lista completa. Você é avisado de pedidos para seguir (e aceita ou recusa na própria linha), novos seguidores, pedidos aceitos, curtidas nos seus comentários (agrupadas) e avisos da moderação. Tocar num aviso marca como lido, e "Marcar todas como lidas" limpa a contagem. Os avisos ficam por 90 dias (#826, #824, #823).
- Em Configurações, o grupo Notificações deixa você ligar ou desligar cada tipo de aviso (pedidos para seguir, novos seguidores, pedidos aceitos e curtidas nos seus comentários). Os avisos da moderação ficam sempre ativos, com a explicação (#827, #825).
- A política de privacidade passou a explicar as notificações e a retenção de 90 dias (#836).
- Sanções da moderação: quem modera pode advertir, suspender (1, 7 ou 30 dias) ou banir uma pessoa a partir de uma denúncia, vendo o histórico dela. A pessoa vê a sanção e o motivo em "Avisos da moderação", com o prazo, e pode contestar uma vez; outra pessoa da moderação decide (banimento, só quem administra). Suspenso não comenta, não segue, não denuncia nem edita o perfil público; quem está banido só abre os avisos e as Configurações (para pedir exportação ou exclusão da conta) (#801).
- Avisos da moderação: quem teve um comentário ocultado, removido ou marcado como spoiler vê o motivo e o próprio comentário em "Avisos da moderação" (item do menu da conta, com ponto quando há novidade) e pode contestar cada ação uma vez; outra pessoa da moderação decide e a resposta aparece na mesma tela. Na administração, a página de denúncias ganhou a fila de contestações (#799).
- Item "Administração" no menu da conta, só para quem tem cargo de admin ou moderador; o menu lateral da administração mostra apenas as seções que a pessoa pode abrir (moderador sem a permissão de denúncias não vê "Denúncias") (#798).
- Gestão de moderadores na administração (/admin/moderadores), só para admin: atribuir e remover o cargo pelo nome de usuário e dar ou tirar cada permissão (denúncias, curadoria, sanções) de cada moderador (#804).
- Fila de denúncias na administração (/admin/denuncias), para moderadores com a permissão de denúncias: mostra as denúncias abertas, as mais antigas primeiro, com o comentário e a pessoa denunciada, e permite ocultar, remover, marcar spoiler ou dispensar, sempre com motivo registrado (#798).
- Denunciar dentro do app: o botão Denunciar do comentário e o item do menu do perfil agora abrem um diálogo para escolher o motivo e, se quiser, contar o que aconteceu, em vez de abrir o e-mail. A denúncia fica registrada e há um limite de denúncias por pessoa (#796).
- Data de nascimento obrigatória, pedida logo depois do nome de usuário, numa tela que também confirma o nome de exibição: contas novas informam no cadastro e contas existentes na próxima entrada (só você vê). Quem tem 18 anos ou mais começa com a biblioteca e as notas abertas e a atividade ligada; menores e quem não informou começam com tudo fechado, e o que você escolher em Privacidade vale mais que o padrão (#731).
- Biblioteca no perfil: a biblioteca de uma pessoa aparece no perfil dela (séries e filmes, por situação, em pôsteres ou em lista, com o filtro de tipo e situação), com a barra de andamento das séries e a nota dos filmes quando ela deixa as notas visíveis. Quem fecha a própria biblioteca também não vê a das outras pessoas. Em Configurações > Privacidade dá para fechar a biblioteca e esconder as notas (#758, #759, #119, #760, #761, #776, #780).
- Links de redes sociais no perfil (Instagram, X, Facebook, TikTok, YouTube, Letterboxd e Bluesky), só com o ícone, e o card do perfil refeito: foto maior no celular, menu "…" com Bloquear e Denunciar e botão Seguir em pílula (#630, #631).
- Biblioteca: a barra de andamento das séries agora tem uma cor por situação (assistindo em rosa, em dia em verde, concluída em azul, pausada em laranja, abandonada em vermelho).
- Deixar de seguir alguém agora pede confirmação (no botão "Seguindo" e no menu das listas), para evitar toques por engano. Cancelar um pedido "Solicitado" continua direto.
- Foto de perfil também nas buscas recentes de pessoas (#753).
- Foto de perfil: a foto do Google (ou a que você enviar) aparece no seu perfil, no menu da conta, nas listas de seguidores e de bloqueados, nos comentários, na atividade dos amigos e nos amigos do título. Em Configurações > Perfil dá para escolher uma foto, enquadrá-la (arrastar e ampliar), trocá-la e removê-la; sem foto, aparecem as iniciais. A foto fica pequena (256 px) e sem dados de localização (#340, #744, #745).
- Atividade dos amigos (em acesso antecipado, só para quem recebeu a funcionalidade): um painel de atividade com o que quem você segue assistiu (com a nota e o voto no personagem, "#TeamTed"), comentou e curtiu, que fica fixo ao lado no desktop e se atualiza a cada 10 minutos, e vira uma folha ajustável no celular; prateleiras de amigos no Descobrir (assistidos, em alta e bem avaliados, com a foto dos amigos sobre o pôster); e "N amigos assistiram" na página do título. Em Configurações, a data de nascimento (Conta) e quatro interruptores (o que assisti, notas, curtidas e comentários) controlam o que você compartilha; sem data de nascimento nada é compartilhado até você ligar (#85, #719 a #724, #729).

### Corrigido

- O Descobrir deixou de registrar um erro no servidor ao ler a data atual (o ano máximo do filtro), que aparecia desde 30 de novembro.
- Nas faixas que deslizam para o lado no celular (como os números do perfil), a seta também aparece na borda esquerda depois de deslizar (#774).

## [0.14.0] - 2026-12-09

### Adicionado

- Seguintes: tocar no cartão de um episódio leva à tela do episódio no celular (o filme leva à página do título) e, no desktop, abre uma folha com o frame do episódio, o nome, a sinopse e o botão de marcar como assistido; ao marcar por ela aparecem as reações e o voto no personagem favorito. O botão do cartão continua marcando direto (#653).
- Reações e personagem favorito na tela de episódio: depois de marcar o episódio como assistido, escolha quantas das 10 reações quiser (chocado, emocionado, entretido, assustado, entediado, empolgado, confuso, tenso, triste, com raiva) e vote no personagem favorito entre o elenco da série e os convidados do episódio; você vê quantas pessoas escolheram cada uma. Desmarcar como assistido apaga as suas reações e o seu voto (#615).
- Elenco na página do título: foto, nome e personagem de quem atua, numa fileira entre a sinopse e "Onde assistir" (#108). Nas séries, o elenco da temporada mais recente aparece primeiro, seguido do das temporadas anteriores.
- Termos de uso, Política de privacidade e Sobre revisados: seções em cartões, resumo no topo, e texto atualizado com o que o Flomo faz hoje (importação de histórico, cadastro por e-mail, comentários, seguidores e bloqueios, imagens vindas do TMDB, Vercel e armazenamento no aparelho); data de vigência atualizada (#674).
- Tela de episódio (`/episodio/...`): botão grande de marcar como assistido (depois de visto, mostra a data e abre as opções de trocar a data, ver de novo ou desmarcar), menu "..." com remover a nota e ver o título, sua nota em estrelas grandes (toque de novo na nota para removê-la), sinopse, média do Flomo, comentários do episódio, faixa de progresso da temporada no celular e, no desktop, a lista de episódios da temporada ao lado, com links para a temporada anterior e a próxima. Abre pelo nome do episódio na página do título e pelo próximo episódio na lista de Seguintes (#561).
- Tela de episódio: o cabeçalho usa o frame do episódio como fundo, com um véu na cor do tema, opaco na metade de baixo, onde fica o texto, e esmaecendo até sumir no topo para o texto manter o contraste; sem imagem, segue o degradê (#667).
- Base da tela de episódio: leitura de um episódio com o catálogo, os episódios anterior e seguinte, a média do Flomo e, para quem entrou, o que você viu e a sua nota. Ainda sem tela (#560).
- Navegação (celular e desktop): o destaque da aba ativa desliza até a nova aba ao trocar de tela, em vez de aparecer de uma vez; com "reduzir movimento" a troca é instantânea (#570).
- Importação: ao importar, o que você já tinha só é melhorado, nunca perdido: episódio ou filme visto sem data ou sem nota ganha os do arquivo, e série em Quero ver com episódios importados passa a Assistindo. Notas e datas que você já tem, e séries Pausadas ou Abandonadas, ficam como estão. A prévia conta o que será preenchido, e desfazer o lote devolve tudo ao que era (#584).
- Importação: na fila de pendências, "Nenhum desses: buscar outro título" abre uma busca no catálogo; o resultado escolhido entra junto dos candidatos e, ao confirmar, é gravado com a data, a nota e o estado que o arquivo trazia (#574).
- Importação: filmes sem certeza do casamento (só o nome, sem ano no arquivo; nome igual com outro ano; vários iguais) nunca casam sozinhos nem vêm com um título marcado na fila de pendências; você escolhe, e os de mesmo nome aparecem primeiro (#579).
- Estado vazio da Biblioteca: o botão "Trazer meu histórico de outro serviço" passa a ser preenchido (variante secundária), com a mesma altura e forma do botão principal, e os dois ficam lado a lado quando cabem (#637).
- O menu da conta deixa de repetir o nome de usuário na primeira linha, em qualquer largura, já que ele aparece ao lado da foto no cabeçalho de telas grandes (#634).
- A imagem de preview ao compartilhar o link passa a escrever "Flomo" na fonte da logo (Archivo Expanded ExtraBold); o símbolo não mudou (#554).
- Desktop: o botão da foto no cabeçalho mostra o nome de usuário ao lado (de telas grandes em diante, até 10 caracteres), com o destaque de item ativo quando você está no seu perfil, e a busca ficou um pouco mais estreita; o botão continua abrindo o menu (#627).
- Links de texto: novo `TextLink` sem sublinhado só no hover. Dentro de texto corrido o link tem cor de destaque e sublinhado fino sempre visível; links soltos (contagens do perfil, rodapé) ganham fundo suave no hover (#553).
- Perfil: o cabeçalho (foto, nome, nome de usuário, contagens e bio) fica num cartão e o botão de editar do próprio perfil vira um botão de ícone (lápis); no desktop, nome, nome de usuário e contagens ficam à esquerda e a bio à direita, a foto é maior e o nome usa a fonte da logo (#553).
- Biblioteca: botão flutuante para voltar ao topo, o mesmo da página do título (#552).
- Biblioteca: os títulos "Séries" e "Filmes" da visão por situação passam a ser links com chevron para a biblioteca só daquele tipo (#552).
- Descobrir: os pôsteres das prateleiras e da grade mostram o ano de lançamento abaixo do título (#550).
- Sombra dos cartões no tema claro mais fina (só uma linha de contorno, sem o halo largo), e as seções de Configurações passam a usar o componente de cartão (#566, #541).
- O nome "Flomo" no cabeçalho e na landing passa a usar a fonte da marca, Archivo Expanded ExtraBold (#556).
- Estado vazio (biblioteca, Seguintes, busca, Descobrir, comentários, listas de pessoas e prévia do perfil) deixa de ter borda tracejada e passa a ser um cartão preenchido, nos dois temas (#613).
- Teste do vidro na navegação do celular: interruptor "Vidro na navegação (teste)" em Configurações > Aparência, por aparelho e desligado por padrão, que desfoca o fundo da barra de baixo e das pílulas do cabeçalho (#549).
- Linhas de pessoas (seguidores, seguindo, solicitações) e o bloco "Você aparece assim" das Configurações passam a usar o componente de cartão; no bloco, o fundo passa do cinza translúcido para o tom de bloco secundário do tema (#540).
- Formulários (entrar, cadastro, esqueci a senha, redefinir senha, conta, perfil, nome de usuário, exclusão de conta, acesso antecipado e códigos de convite) passam a usar um campo único com rótulo, ajuda e erro ligados ao campo para leitores de tela; as mensagens e o comportamento continuam os mesmos (#542).
- Botões só de ícone (voltar e rolar ao topo) passam a usar um componente único, com o mesmo círculo preenchido ou translúcido nos dois temas e alvo de 44px no toque (#544).
- Cabeçalhos de seção: o título passa a ser o link para a lista completa, com uma seta ao lado (Biblioteca no perfil e cartão "O que vem por aí no Flomo"), no lugar do "Ver tudo" separado (#546).
- Celular: a lupa do cabeçalho (ao lado da foto, em todas as telas, logado ou não) abre a busca em tela cheia, que cresce a partir da pílula do cabeçalho, com o campo já pronto para digitar; o X ou o voltar do aparelho fecham só a busca e voltam à tela em que você estava (#601).
- Configurações e administração: "Formas de entrar", pessoas bloqueadas, acesso antecipado e códigos de convite deixam de ter cartão dentro de cartão; os itens viram linhas separadas por divisor fino, nos dois temas (#572).
- Configurações: a lista de grupos no celular agora é uma lista agrupada com divisores finos, nos dois temas (#545).
- Importar histórico: leitura da exportação do Suite TV (séries, episódios com nota e data, filmes pelo id do TMDB e estado da série). (#583).
- Importar histórico (em acesso antecipado): em Configurações > Importar, traga séries e filmes do TV Time (exportação oficial ou JSON) e filmes do Letterboxd. O arquivo é lido no navegador, a prévia mostra só contagens, o que já existe no Flomo fica como está, os títulos sem correspondência certa entram numa fila para confirmar ou ignorar, e cada importação pode ser desfeita no histórico (#224).
- Importar histórico (em acesso antecipado): o Suite TV entra na tela de importar, com os passos para exportar os dados e o aviso de que perfil, comentários e imagens não são lidos (#585).
- Importar histórico: leitura da exportação do Bingers (séries, episódios, filmes, notas e estado da série), base para a origem Bingers na tela de importar (#586).
- Importar histórico (em acesso antecipado): o Bingers entra entre as origens da tela de importar, com os passos para gerar o arquivo na tela Exportar meus dados e aceitando o .zip ou os CSVs soltos; os episódios casam por série, temporada e número (#587).
- Tema claro: o Flomo ganha uma versão clara (fundo cinza quente e cartões brancos) além da escura. Em Configurações > Aparência, a escolha é Claro, Escuro ou Automático, e o padrão é seguir o tema do sistema; a escolha fica neste aparelho e vale já na primeira tela, sem piscar (#462, #202).
- Acesso antecipado, telas: área de administração em `/admin` (só para quem tem cargo) com o estado de cada funcionalidade, as pessoas do programa, os pedidos de acesso e os códigos de convite; e, em Configurações, "Acesso antecipado" para pedir acesso e usar um código de convite. Sem selo no restante do app (#450).

### Alterado

- Entrar, criar conta e esqueci a senha: erros de campo aparecem junto do campo, com ícone e foco no primeiro com problema, no lugar do balão do navegador ("Preencha este campo."); a mensagem de erro de todos os formulários ganha o ícone de alerta. As telas de conta ganham um fundo parado de pôsteres na metade de baixo (#676).
- Campos de senha ganham o botão de olho para mostrar ou ocultar o que foi digitado (entrar, criar conta, redefinir senha e diálogos de senha da conta) (#676).
- Botão do Google com tema claro e escuro, largura total na tela de entrar; a troca entre entrar e criar conta fica só no botão do fim do cartão, sem as abas do topo (#676).
- Telas de entrar, criar conta, esqueci a senha, redefinir senha e escolha do nome de usuário ganham a marca no topo e o conteúdo num cartão; os avisos de termos e privacidade saem do cartão, o botão principal fica maior e o link "Esqueci a senha" fica à direita, maior (#676).
- Landing: a frase de chamada usa a fonte do logo (Archivo Expanded ExtraBold), "Entrar" e "···" do topo têm o mesmo estilo (botão de contorno arredondado), os botões "Criar conta" e "Já tenho conta · Entrar" voltam à altura maior no desktop e os links de termos e privacidade do rodapé ficam em cor neutra (#672).
- O botão Voltar passa a ser só o círculo com a seta, na linha do título, também em Em breve, Sobre, Termos de uso, Política de privacidade, página do título, Entrar e Esqueci a senha (#573).
- Menu da foto de perfil: o item "Biblioteca" saiu, porque a aba Biblioteca já está sempre na navegação (#625).
- Temporada aberta: o título fixo ganha borda e sombra para se destacar do conteúdo que rola, e a faixa atrás do cabeçalho flutuante fica mais firme, escondendo o texto que aparecia entre as pílulas (#621).
- Celular: a aba Descobrir da barra inferior volta a usar a bússola e a tela Descobrir deixa de ter campo de busca, que agora fica na lupa do cabeçalho (#601).
- O que vem por aí: a lista agora vai do que está mais perto de sair ao mais distante, com o novo status "Em desenvolvimento". Cada status tem o seu peso (cheio, contorno rosa e contorno cinza) e a linha da linha do tempo recebe a cor do próximo círculo. A importação sobe para o 1º lugar e o texto passa a citar também Suite TV e Bingers (#592).
- Títulos de página unificados em um único componente (`PageHeader`): mesmo tamanho, apoio e botão de voltar em Seguintes, Descobrir, Buscar, Biblioteca, Configurações, Em breve, Sobre, Termos, Privacidade, Seguidores/Seguindo e páginas de “não encontrado”; o 404 geral deixa de ser a página padrão em inglês e passa a seguir o tema e o idioma do Flomo (#543).
- O cabeçalho passa a flutuar e ficar fixo no topo ao rolar, com um desfoque progressivo atrás: no desktop, o logo, a navegação e a busca com a foto em três pílulas translúcidas no mesmo estilo; no celular, o logo e a foto (ou Entrar) em duas pílulas (#548).
- Desktop: a navegação do cabeçalho virou uma pílula translúcida centralizada, com ícone e rótulo (Seguintes, Descobrir, Biblioteca; Descobrir usa a bússola). Em telas médias só os ícones aparecem, para a busca caber (#548).
- Celular: a barra inferior virou uma pílula flutuante e translúcida com Seguintes, Descobrir, Biblioteca e Perfil; Descobrir passa a usar a lupa e a busca sai do topo para quem está logado (#547).
- Interno: novo componente `Card` (variantes padrão, destaque, selecionado, interativo, tracejado e destrutivo) e migração das telas do catálogo (título, busca, médias, comentários, esqueletos), sem mudança visual além de um anel de foco visível nas linhas de título clicáveis. Na página do título, os episódios de uma temporada deixam de ser cartões dentro de cartão e viram linhas com divisor fino (a divisão não aparecia no tema escuro), e a sombra dos cartões de métricas do perfil deixa de ser cortada no tema claro (#539).
- Página do título: as temporadas e os episódios carregam com uma leitura só no banco e o cliente do banco deixou de enfileirar consultas na mesma conexão (o pooler do Supabase as deixava presas desde a atualização do driver), para séries longas não deixarem a página presa em "Carregando…" (#527).
- Página do título: os textos do bloco de comentários (formulário, avisos, "Carregar mais", denúncia) vão uma vez só para todas as temporadas e episódios, em vez de repetidos em cada episódio; numa temporada de 300 episódios a página fica cerca de 15% menor, sem mudança no que aparece.

- Interno: alturas e tamanhos de controles (calendário, avatar, menus, navegações e botões) passam a usar os tokens `control*` e `touch`, sem mudança visual; um teste barra os tamanhos soltos (#513).
- Prateleiras e grades de pôsteres (Descobrir, Biblioteca, perfil) mostram mais pôsteres por linha em telas largas: 6 colunas a partir de 1024px, aproveitando a página mais larga. "Em alta" e "Nos cinemas" passam a trazer 12 títulos (antes 10), para fechar as linhas em 3, 4 e 6 colunas. No celular, cada lista mostra 6 títulos e tocar no título (com uma seta ao lado) abre o resto da lista sem sair da página (#512).
- Aparência: controles ficam um pouco maiores (36px, principais 40px), cartões ficam sem borda e com cantos mais arredondados, menus e avisos ganham sombras de dois níveis, a página no computador fica mais larga e as animações seguem três durações com curva de resposta rápida; o check de "marcar como visto" entra com uma leve mola (#463).
- Cores: o rosa de destaque passa para uma variante mais viva, e textos e ícones de marca (links, "Ver tudo", item ativo, estrelas) usam um tom próprio com contraste adequado nos dois temas. A borda dos campos ficou mais visível (#462).

### Corrigido

- Tela de episódio no celular: os botões de voltar e "..." do cabeçalho voltam a responder ao toque, e as estrelas da nota ficam centralizadas (#695).
- Importação: na busca por outro título das pendências, a busca que falha não trava mais o botão, o título já escolhido não some numa nova busca, o campo recebe o foco ao abrir e a busca usa o cache do catálogo (#648).
- Importação: episódio que o catálogo não tem (por exemplo especiais T0 do Bingers) conta como ignorado; episódio de série que o TMDB não conhece fica na fila sem a série como opção, e você a escolhe na busca (#642).
- Importação: os episódios pendentes da mesma série do arquivo aparecem numa linha só; escolher o título uma vez confirma todos, e ignorar também vale para todos (#581).
- Navegação flutuante (pílulas do celular e do cabeçalho): fundo um pouco mais opaco (90%), para o pôster por trás atrapalhar menos a leitura, e o item ativo e o campo de busca do cabeçalho ficam visíveis no tema claro também sobre pôster escuro; o contraste de rótulos e ícones passa de 4,5:1 sobre branco e preto puros nos dois temas (#569).
- A página do título não cai mais quando o banco demora a responder ao ler os episódios de uma temporada (aconteceu logo depois de comentar): ela abre sem os episódios daquela temporada e o erro é registrado no Sentry (#516).
- Importação: gravar um lote não fica mais preso no pooler do banco; as consultas que conferem o que já está na biblioteca rodam uma de cada vez dentro da transação, em vez de em paralelo (#527).

### Para quem desenvolve

- Importação, gravação (back, sem tela ainda): ações do servidor para prévia dos conflitos, gravação em lotes na biblioteca (sem sobrescrever nada), fila de pendências com confirmar e ignorar, e desfazer o lote inteiro; atrás da funcionalidade `importacao` do acesso antecipado (#223).
- Importação: a fila de pendências (`import_unmatched`) passa a guardar a data, a nota, o estado e os candidatos do catálogo do item que não casou, para confirmar depois sem perder nada (migration 0047, #223).
- Tokens de forma, tipografia e movimento em `globals.css`: `rounded-field/card/sheet`, `h-control*`/`h-touch`, `text-display/body-lg/card-title/caption/label-caps/nav-label`, `shadow-elevation-1/2`, `z-sticky/nav/overlay/toast`, `duration-fast/base/slow`, `ease-standard`/`--ease-spring`. `src/app/design-tokens-guard.test.ts` barra opacidade fora da escala, `text-[...]`, `rounded-[...]`, sombras, `z-index` e durações soltos (#463).
- Tokens de cor nos dois temas em `globals.css` (`surface`, `surface-raised`, `accent-text`, `success-text`, `field`, `field-border`, `shadow-card`); `primary` é só preenchimento, texto de marca usa `accent-text`; `sidebar-*` e `chart-*` saíram; componentes sem `dark:` solto. `src/app/globals-contrast.test.ts` confere os contrastes lendo o CSS (#462).
- Migration nova (`0045`, função `app.admin_profile_summaries`: quem administra lê nome, nome de usuário e foto de qualquer perfil, inclusive privado; aditiva, sem uso pela interface ainda); rodar `pnpm db:migrate` no `flomo-dev` e `pnpm test:integration` antes de mesclar (#450).
- Acesso antecipado por usuário, camada de back: regra de decisão, contratos, casos de uso e repositório (sem tela nem rota ainda); a funcionalidade nova passa a poder entrar na `main` desligada (#449).
- Migration nova (`0042`, base do acesso antecipado por usuário: papéis, funcionalidades, programa, pedidos, códigos de convite e auditoria; aditiva, sem uso pela interface ainda); rodar `pnpm db:migrate` no `flomo-dev` antes dos testes de integração. Em produção, o workflow "Migrations (produção)" aplica ao mesclar na `main` (#449).
- Migration nova (`0043`, resgate de código, liberação por e-mail, limite de tentativas e auditoria das funcionalidades; aditiva). Cada ambiente grava por SQL os valores de `early_access_limits` (sem linha, o resgate é recusado); rodar `pnpm db:migrate` no `flomo-dev` antes dos testes de integração (#449).
- Migration nova (`0044`, ajustes do resgate de código e da liberação por e-mail; só troca o corpo de duas funções); rodar `pnpm db:migrate` no `flomo-dev` antes dos testes de integração (#449).

## [0.13.0] - 2026-12-05

### Adicionado

- Denunciar: cada comentário e cada perfil de outra pessoa ganham o botão "Denunciar", que abre um e-mail ao contato do Flomo já com assunto, endereço da página e identificação do conteúdo preenchidos; é o canal mínimo até a moderação completa (#483).
- "O que há de novo": na primeira entrada depois de uma atualização, quem já tinha usado uma versão anterior vê um diálogo com as novidades e correções da versão (bottom sheet no celular, centralizado no computador). Fechar por "Entendi", "x", Esc ou fundo grava a versão como vista e o diálogo não volta na mesma versão; contas novas não o veem na configuração inicial. Em Configurações > Conta, "Novidades da versão" reabre o mesmo conteúdo sem alterar o registro. Nos diálogos e folhas em geral, a animação some quando "reduzir movimento" está ativo (#230, #231).
- Sugestões da busca: entre títulos igualmente próximos do que foi digitado, o mais popular no TMDB aparece primeiro (antes valia só a ordem do TMDB, com filme antes de série). A tela de resultados da busca não mudou (#447).
- "Ver no Descobrir" na busca: quando o texto da busca parece filtros (por exemplo "terror 2020", "filmes de comédia" ou "novelas romance"), os resultados por título continuam e, acima deles, um aviso mostra os filtros entendidos ("Filmes · Comédia") com o botão "Ver no Descobrir", que abre o Descobrir já com tipo, gênero (até 2), ano ou década. Se o texto parece filtro e a busca não acha título nenhum, a lista vazia traz o mesmo botão. Só vale quando todas as palavras são reconhecidas ("Breaking Bad 2008" não ativa o aviso); Enter continua buscando pelo título (#419).
- Aviso de lista vazia no Descobrir: quando a combinação de filtros não tem resultado, o aviso diz quais filtros ficaram sem título (por exemplo, "Séries · Terror · 2020s") e oferece "Ver em Tudo" (mesmos filtros, sem o tipo) além de "Limpar filtros" (#453).
- Gêneros no Descobrir valem também para séries: Terror, Romance, Suspense, Música e História deixam de dar lista vazia em Séries e passam a trazer séries (pelas palavras-chave do TMDB; Romance é a mais aproximada). Sem tipo, aparecem filmes e séries, e a nota "só aparecem filmes" saiu da tela (#430).
- Novelas e Animes no Descobrir: o filtro de tipo ganha as opções Novelas e Animes (depois de Tudo, Séries e Filmes), que abrem direto a grade de resultados e combinam com gênero, serviço, ano, nota e ordenação. O tipo vai no endereço (`?tipo=novelas` ou `?tipo=animes`). No total de Novelas, o número de páginas é aproximado (#434, #433).
- Menu "⋯" nos resultados da busca: título que já está na sua biblioteca ganha, ao lado do sinal da situação, um menu com Ocultar da lista (ou Mostrar de novo), Pausado, Abandonado e Remover da biblioteca, com a situação atual marcada e "Desfazer" no aviso de sucesso. O botão "✓ Quero ver" continua removendo com um toque (com "Desfazer"), e o menu também remove de qualquer situação; as outras situações seguem só como sinal; as sugestões do campo de busca continuam só com o "+" e o sinal. A leitura da biblioteca na busca também informa se o título está oculto (#439, #267).
- Diálogos e folhas: o título, as ações do cabeçalho (como o "Limpar" da folha de filtros) e o botão de fechar ficam na mesma linha, em todos os diálogos do app (#416).
- Folha de filtros do Descobrir no celular: no lugar da linha de chips que quebrava, a barra mostra o tipo e o botão "Filtros" (com "· n" quando há filtros ativos, sem contar o tipo), que abre uma folha por baixo com gênero, serviço, ano, nota e ordenação. As escolhas valem na hora e vão para o mesmo endereço do desktop, então o voltar do navegador funciona; "Limpar" fica no topo da folha e o botão fixo no rodapé mostra "Ver N resultados" e fecha a folha (#416).
- Descobrir com filtros: uma barra de filtros acima das listas com tipo (Tudo, Séries, Filmes), gênero (até 2, o título precisa ter os dois), serviço de streaming, ano (faixa de anos ou ano exato), nota mínima (3, 3,5 ou 4 estrelas) e ordenação (mais votados, melhor nota, popularidade), mais "Limpar" quando há filtro. Com algum filtro, uma grade de resultados com paginação substitui "Em alta" e "Nos cinemas" (só o tipo mantém as listas, agora do tipo escolhido); sem resultado aparece "Limpar filtros". A paginação (também na busca) agora mostra os números das páginas, para ir direto a uma página em vez de só Anterior e Próxima. Os filtros ficam no endereço da página, então voltar e compartilhar funcionam; o primeiro filtro cria uma entrada no histórico e os seguintes a substituem. No celular a barra quebra em linhas por enquanto; a folha de filtros vem na #416. Os filtros marcam a escolha na hora e as listas longas dos menus rolam com barra fina, com os gêneros em duas colunas no desktop. As listas "Em alta no serviço" com Novelas e Animes saíram: escolher um serviço agora abre a grade (#235).
- Estado do título e ação rápida na busca: cada resultado e cada sugestão mostra se o título já está na sua biblioteca e em que situação. Título fora da biblioteca tem o "+" que guarda em Quero ver; título em Quero ver mostra "✓ Quero ver" e o mesmo botão o remove; nas outras situações (Assistindo, Pausado, Abandonado, Assistido) aparece só o sinal com a situação, sem remover. O aviso de sucesso tem "Desfazer" nos dois sentidos. Visitante não vê o estado e o botão o leva a entrar (#415, #267).
- Base para mostrar o estado do título nos resultados da busca: a leitura que diz quais resultados já estão na biblioteca de quem entrou na conta agora devolve também a situação de cada um (Quero ver, Assistindo, Pausado, Abandonado ou Assistido); título fora da biblioteca não aparece. Só enxerga a biblioteca do próprio usuário. A tela ainda mostra só "Na biblioteca"; o estado e a ação rápida vêm em outra tarefa (#238).
- Base para o Descobrir com filtros: o catálogo agora lista títulos sem texto filtrando por tipo, gênero (até 2), serviço de streaming, faixa de anos ou ano exato, nota mínima (3, 3,5 ou 4 estrelas) e ordenação (mais votados por padrão, melhor nota ou popularidade), com cache de 6 horas nas 5 primeiras páginas, 15 minutos nas mais fundas e 10 minutos para resultado vazio. A busca por texto recusa esses filtros com erro claro. A tela de filtros vem em outra tarefa (#237).
- Buscas recentes: com o campo de busca vazio, ao tocar nele aparecem as últimas buscas (até 8, da mais nova para a mais antiga, sem repetir). Quem entrou na conta vê o histórico da conta, o mesmo em qualquer aparelho; visitante vê só as buscas da visita, que somem ao fechar a aba. Termos buscados refazem a busca ao tocar, e títulos e usuários escolhidos nas sugestões também entram, com pôster ou foto e nome como no menu, e abrem direto. O "×" remove só um item e "Limpar" apaga todos (#414, #425).
- Base para as buscas recentes no servidor: quem entrou na conta passa a poder ter um histórico de até 8 buscas (termos, séries e filmes e pessoas) guardado na conta, sem repetir e sem aparecer para mais ninguém; o item de uma pessoa some se ela passar a ter bloqueio com você. Visitante não tem histórico no servidor. O campo de busca ainda usa as recentes do aparelho; a ligação com a tela vem em outra tarefa (#425).
- Busca no celular em tela cheia: ao tocar no campo de busca a tela é tomada pela busca, com um botão X à direita do campo que fecha a busca e apaga o texto, e as sugestões (Séries e filmes e Usuários) viram uma lista na própria tela, que rola sozinha, no lugar do menu sobre a página que atrapalhava a rolagem. No computador nada muda (#413).
- Filtro nas sugestões da busca: quem entrou na conta escolhe, no menu que abre ao digitar, entre "Séries e filmes" e "Usuários" (a partir de 3 letras, até 5 contas pelo nome de usuário ou nome, sem bloqueios nem perfis ocultos), sem sair da tela; Enter ou "Ver todos" abre a Buscar já na aba escolhida ("Séries e filmes" abre em Tudo). As abas da tela Buscar passam a se chamar "Séries e filmes" e "Usuários" (#410).
- Filtros na tela Buscar: as pílulas Tudo, Séries e Filmes acima dos resultados mostram só o tipo escolhido; a escolha vai na URL (`?midia=series` ou `?midia=filmes`), trocar de filtro volta à primeira página e a paginação mantém o filtro. Na aba Pessoas as pílulas não aparecem (#107).
- Base para filtrar a busca por tipo: a busca do catálogo aceita só séries ou só filmes (a paginação e o cache valem para o tipo escolhido). Sem `mediaType` continua buscando os dois juntos. Os filtros na tela Buscar vêm em outra tarefa (#104).
- Curtir e descurtir comentários passam a ter limite de pedidos por usuário; passando do limite, o coração mostra "Muitas requisições. Tente de novo em instantes." e volta ao estado anterior. A leitura de mais comentários também ganha limite (#405).
- Curtir comentários: cada comentário (de outras pessoas e o seu) ganha um coração com a contagem de curtidas; tocar curte e toca de novo tira a curtida, e a contagem muda na hora. Quem foi bloqueado por quem escreveu o comentário vê a contagem, mas ao tentar curtir recebe "Não foi possível curtir este comentário." (#397).
- Base para curtir comentários: o servidor já permite curtir e descurtir um comentário (inclusive o próprio) e devolve a contagem de curtidas e se você curtiu nos comentários; só a contagem, sem lista de quem curtiu. Não dá para curtir comentário que você não pode ler nem de quem você bloqueou. O botão na tela vem em outra tarefa (#396).
- Comentários de outras pessoas: a página do título mostra os comentários de quem tem perfil público (e de perfil privado que você segue), do mais recente ao mais antigo, 10 por vez com "Carregar mais"; comentário com spoiler fica escondido até você tocar em "Mostrar spoiler" e quem tem perfil privado seguido aparece como "Pessoa do Flomo". O botão "Comentários" de cada temporada e episódio abre o mesmo bloco (seus comentários, o formulário e os de outras pessoas), e agora dá para comentar numa temporada ou episódio. Visitante vê só o convite para entrar (#79).
- Busca de pessoas: na tela Buscar, a aba "Pessoas" acha perfis pelo nome de usuário ou pelo nome (a partir de 3 letras), com botão de seguir e rolagem infinita; não aparecem você mesmo nem quem tem bloqueio com você (#357).
- As listas de seguidores e de seguindo limitam os pedidos de mais pessoas por usuário; passando do limite, a lista mostra "Muitas requisições. Tente de novo em instantes." (#362).
- Seguir alguém com bloqueio vigente: quem bloqueou vê "Você bloqueou esta pessoa. Desbloqueie para seguir."; quem foi bloqueado recebe o mesmo erro de perfil inexistente (sem revelar o bloqueio). O perfil de quem você bloqueou deixa de mostrar as contagens de seguidores e seguindo (#356).
- Perfil mostra "N seguidores" e "N seguindo", também em perfil privado; viram links para as listas quando a pessoa pode vê-las. As telas `/@handle/seguidores` e `/@handle/seguindo` listam as pessoas, 30 por página, com Seguir, Seguir de volta, Seguindo ou Solicitado e a indicação "Segue você" (#299).
- Bloquear e desbloquear pessoas: o botão Bloquear fica no perfil de outra pessoa, com diálogo de confirmação; o vínculo de seguir some nos dois sentidos e quem foi bloqueado deixa de ver o perfil. Em Configurações > Privacidade, a lista de pessoas bloqueadas tem o botão Desbloquear (#298).
- Configurações ganha uma coluna de grupos ao lado do conteúdo no computador e uma lista de grupos no celular: Perfil (`/configuracoes/perfil`), Conta (`/configuracoes/conta`) e Privacidade (`/configuracoes/privacidade`) (#320).
- O botão Seguir avisa quando o limite de pedidos de seguir foi atingido (#322).
- Solicitações para seguir pendentes ganham um aviso: quem tem perfil privado e pedidos esperando resposta vê um ponto na foto do cabeçalho e o item "Solicitações para seguir", com a contagem, no menu da foto; o item leva à seção de solicitações do perfil (#353).
- Remover seguidor: na lista de seguidores do próprio perfil, cada pessoa tem um menu "⋮" (no lugar dos botões Seguir e Seguindo) com Seguir/Deixar de seguir e Remover seguidor, com confirmação (a pessoa deixa de seguir, não é avisada e pode pedir de novo). As telas Seguidores e Seguindo passam a ter só o título, o Voltar igual ao de Configurações e rolagem infinita no lugar das páginas: mais pessoas carregam conforme você desliza (#352).
- Base para remover seguidor: o dono do perfil já pode remover um seguidor aceito pelo servidor; o botão na tela vem em outra tarefa (#351).

### Alterado

- Sugestões da busca em duas seções: quem entrou na conta vê, ao digitar, "Séries e filmes" e "Usuários" ao mesmo tempo (no lugar do filtro no menu), cada uma com "Ver tudo ›" que abre a Buscar na aba correspondente (Séries e filmes abre em Tudo); Enter sem escolher continua abrindo a Buscar. Usuários segue pedindo 3 letras e mostra até 5 contas. Visitante vê só a seção de títulos (#412).
- Trocar de tela ficou mais fluido: as telas visitadas há menos de 30 segundos reaparecem na hora e, ao abrir uma tela, ela já mostra o título e o esqueleto do próprio conteúdo em vez de um esqueleto genérico (#400).
- No Descobrir, o título "Em alta esta semana em" passou a "Em alta em" e o espaço até o seletor de serviço ficou menor (#343).

### Corrigido

- "O que há de novo": contas criadas antes do recurso, que já tinham concluído a configuração, passam a ver o diálogo na primeira entrada depois da atualização; antes elas nunca o viam (#491).
- Sugestões da busca: digitar "harr" mostrava "Nenhum título encontrado" porque a primeira página da busca trazia sobretudo pessoas. As sugestões agora buscam filmes e séries separadamente e ordenam pelo título mais próximo do que foi digitado, depois pela ordem do TMDB (#442).
- Menu "⋯" dos resultados da busca: o foco do teclado e do leitor de tela não se perde mais depois de uma ação (ele volta ao menu, ou ao "+" quando o título sai da biblioteca), e o botão de situação e o menu não agem mais ao mesmo tempo (#444).
- Comentários de outras pessoas: o nome e a foto de quem comenta aparecem também quando o perfil é privado e você já foi aceito como seguidor; quem não segue continua sem ver o comentário (#382).
- Nas listas de seguidores e de seguindo, rolar não pula nem repete mais ninguém quando alguém segue ou deixa de seguir durante a rolagem: a lista passou a continuar depois da última pessoa recebida, em vez de contar posições (#361).
- Para quem desenvolve: migration nova (`0028`, funções de lista com cursor, aditiva); rodar `pnpm db:migrate` no `flomo-dev` antes dos testes de integração.

### Segurança

- Quem bloqueou você deixa de aparecer nos dados de perfil de quem foi bloqueado (#317).
- Quem bloqueou você também deixa de aparecer, para o bloqueado, nas listas de seguidores e de seguindo e nas contagens de outros perfis (#350).
- Para quem desenvolve: duas migrations novas (`0026` e `0027`); rodar `pnpm db:migrate` no `flomo-dev` antes dos testes de integração. Em produção, o workflow "Migrations (produção)" aplica ao mesclar na `main`.

## [0.12.4] - 2026-11-13

### Segurança

- A tela de senha nova da redefinição agora só abre para quem acabou de entrar pelo link do e-mail; sessões antigas veem "Link vencido ou já usado" (#341).

## [0.12.3] - 2026-11-10

### Corrigido

- A data de exibição dos episódios deixou de aparecer como `2026-11-10` e passou a seguir o idioma do navegador (no Brasil, `10/11/2026`) (#331).

## [0.12.2] - 2026-11-10

### Alterado

- Página de título carrega mais rápido: o título fica em cache por algumas horas (sinopse e nota do TMDB podem demorar a atualizar), o pôster carrega com prioridade e fontes pouco usadas deixam de ser baixadas antecipadamente (#324).

## [0.12.1] - 2026-11-10

### Corrigido

- No celular, o card de episódio deixou de mostrar a frase longa "Entre para marcar o que você já viu" para quem não entrou: agora há só o círculo de marcar, que leva a entrar, e o texto do episódio usa a largura inteira (#310).

## [0.12.0] - 2026-11-10

Base do seguir pessoas no servidor, ainda sem telas.

### Adicionado

- Regras de seguir pessoas no servidor: seguir, deixar de seguir, pedir para seguir perfil privado, aceitar e recusar, ainda sem telas (#75).
- Leitura, para o dono, das solicitações de seguir pendentes, com nome, handle e foto de quem pediu, ainda sem tela (#303).
- Contagem de seguidores e de seguindo, que vale também para perfis privados, e listas de seguidores e de quem a pessoa segue: o dono e os seguidores aceitos veem as listas de perfil privado, e qualquer usuário logado vê as de perfil público, ainda sem telas (#296).
- Banco de dados preparado para bloquear usuários, com a exclusão de conta cobrindo os bloqueios, ainda sem telas (#294).
- Limite de volume de pedidos de seguir, contra abuso (#295).
- Botão Seguir, Seguindo e Solicitado no perfil, aviso de perfil privado e, para o dono, lista de solicitações pendentes com aceitar e recusar (#76).
- No perfil de quem já segue você, aparece a indicação "Segue você" e o botão vira "Seguir de volta"; cancelar uma solicitação pendente segue clicando em "Solicitado" (#297).
- Para quem desenvolve: quatro migrations novas (`0022` a `0025`); rodar `pnpm db:migrate` no `flomo-dev` antes dos testes de integração. Em produção, o workflow "Migrations (produção)" aplica ao mesclar.

### Corrigido

- Seguir devolve "não encontrado" quando a linha some logo após ser criada, em vez de falhar sem explicação (#305).

## [0.11.0] - 2026-11-09

### Adicionado

- Banco de dados preparado para seguir pessoas: tabela de seguidores com solicitação para perfis privados, ainda sem telas (#74).

### Alterado

- Ao compartilhar o link do Flomo, o preview mostra a imagem da marca em vez de um pôster qualquer; a página de um título mostra o pôster dele (#293).

## [0.10.0] - 2026-11-09

Correções do teste com usuários (4.3.3) e recuperação de senha.

### Adicionado

- Biblioteca como quarto item da barra inferior do celular (Seguintes, Descobrir, Biblioteca, Perfil), ativa em `/biblioteca` e nas subtelas (#253).
- Marcar a temporada inteira como assistida e marcar no dia da exibição/lançamento, no back (#245).
- Botão "Marcar temporada como vista" na página do título, com progresso, diálogo de data (Hoje, Na data de exibição de cada episódio, Sem data, Escolher data) e "Desfazer"; "No dia em que foi ao ar" e "No dia do lançamento" ao editar a data de episódio e filme (#248).
- Guardar em "Quero ver" um título que ainda não está no catálogo local, a partir de um resultado de busca, numa única operação, no back (#246).
- Botão "+" nas sugestões da busca e "+ Quero ver" nos resultados para guardar o título na biblioteca sem abrir a página dele, com "✓ Na biblioteca" para o que já foi guardado e "Desfazer" no aviso (#234).
- Listas "Em alta" por tipo (todos, séries, filmes) e "Nos cinemas" sem séries, no back (#247).
- Faixa de serviços de streaming e filtro Todos/Séries/Filmes no topo do Descobrir, valendo para as listas; escolher um serviço mostra só "Em alta no serviço" (#252).
- Sanfona por temporada na página do título, com barra de progresso, botão "Marcar" e menu "Marcar só esta temporada", "Marcar até esta temporada (1 a N)" e "Desfazer temporada"; no back, `markSeasonWatched` aceita `throughSeason` (#255).
- Tag "beta" ao lado da logo e versão do Flomo no rodapé de Configurações (#258).
- Recuperar senha: "Esqueci a senha" na tela de entrar leva a `/esqueci-senha`, que envia um link por e-mail (a resposta é a mesma exista a conta ou não); o link abre `/redefinir-senha` para criar a senha nova, e as outras sessões da conta são encerradas. Em Configurações > Formas de entrar, quem tem e-mail e senha pode "Trocar senha", e quem entra só pelo Google pode "Adicionar e-mail e senha" (o e-mail pode ser outro e só vale depois do link de confirmação) (#288).
- Para quem desenvolve: no back, pedir o link de redefinição de senha, trocar a senha (encerrando as outras sessões) e adicionar e-mail e senha a uma conta do Google. Cole os templates novos `docs/emails/recovery.html` (Reset password) e `docs/emails/change-email.html` (Change email address) no painel do Supabase de cada ambiente (#287).

### Alterado

- No Descobrir, a faixa de chips de serviços saiu: o serviço agora é um seletor no próprio título de "Em alta" ("Em alta esta semana em Todos", "Em alta no Netflix", "Em alta na Globoplay"), com o filtro Tudo/Séries/Filmes à direita do título. Em todas as telas, a primeira opção do filtro de tipo (Biblioteca, Seguintes e Descobrir) passa de "Todos" para "Tudo", para não repetir "Todos" do seletor de serviço (#283).
- Em Configurações, "Nome exibido" e "Nome de usuário" agora se distinguem: cartão "Você aparece assim" (iniciais, nome e nome de usuário) que muda enquanto se digita, ajuda de uma linha em cada bloco e botão "Alterar nome de usuário" em contorno. Configurações ganhou grupos em cartões (Perfil com nome de usuário, Formas de entrar e Conta, esta com borda de alerta) e mais espaço entre eles. As iniciais do avatar (perfil e menu) passam a vir do nome exibido (#256).
- Na página do título, a média das notas do Flomo e a nota do TMDB viraram dois cartões em destaque (número grande, estrelas na cor de destaque e "N notas no Flomo"), com "Sem notas ainda" quando não há notas, e "Sua nota" logo abaixo no filme (#254).
- "Temporada vista" volta a poder ser desmarcada depois de recarregar a página: o botão abre uma confirmação e tira todos os episódios vistos da temporada (#276).
- Landing com dois caminhos, "Criar conta" e "Já tenho conta · Entrar", que abrem a tela de entrar na aba certa; no celular a landing cabe na tela, sem rolagem. Na tela de entrar, o título, o botão do Google e as abas ("Já tenho conta" / "Sou novo aqui") mudam conforme a situação, com atalho de troca, e criar conta pede "Confirmar senha" (#251).
- A página "Em breve no Flomo" agora se chama "O que vem por aí no Flomo" e ganhou um item no menu da foto (com selo "Novo" enquanto há novidade) e um cartão no fim de Descobrir (#250).
- Seletor de data de "assistido" com ícone de calendário visível no tema escuro, borda em destaque ao escolher, atalhos "Ontem", "Há 1 semana" e "Este ano", aviso de data anterior ao lançamento e confirmação com a data registrada (#249).
- Novo ícone do Flomo em tema claro e escuro, também ao salvar na tela de início do iPhone (#219, #220).

### Corrigido

- O campo de busca do cabeçalho agora é apagado ao navegar para fora de Buscar (por exemplo, ao abrir um título e voltar); em Buscar continua preenchido com o termo da URL (#279).

## [0.9.0] - 2026-10-24

Primeira versão do teste beta (MVP).

### Adicionado

- Entrar com Google e com e-mail e senha, com telas de entrar, criar conta e formas de entrar (#198, #201).
- Catálogo de séries e filmes com busca e página do título com temporadas e episódios.
- Biblioteca com sub-listas por situação, visões por tipo e prévia no perfil (#96, #97, #121).
- Seguintes com próximo episódio, "Ver mais" e marcação com check (#116, #178).
- Descobrir com listas por serviço de streaming, filtro por tipo e Animes (#103, #146, #190).
- Perfil com estatísticas, tempo assistido, notas, avaliações e comentários.
- Excluir a própria conta em Configurações, com senha para quem entra por e-mail (#138, #186, #213).
- Domínio próprio flomo.com.br e e-mail de contato (#172, #179).
- Página "Em breve no Flomo" com o que vem por aí (#216).
- Para quem desenvolve: cabeçalhos de segurança (CSP, HSTS) (#135).

### Alterado

- Visual do app padronizado: botões em pílula, diálogos como bottom sheet no celular, esqueletos de carregamento e barra de progresso nas rotas (#160, #171, #173).
- Tempo assistido no perfil em dias, meses e anos (#188).
- Filtro de tipo vira select no celular (#204).
- Botão Voltar só nas telas de detalhe (#167).

### Corrigido

- Seguintes calcula o próximo episódio uma vez por série (#193).
- Check do Seguintes só aparece quando o carregamento termina (#161, #164, #166).
- Cursor de mão em abas, itens de menu, opções, checkbox e radio (#152).
- Texto longo não estoura mais o layout no celular (#147).
- Filtro do Descobrir rola para o lado no celular quando passa da tela (#196, #197).
- Contorno no botão de fechar dos diálogos (#194).

[Não lançado]: https://github.com/flomo-labs/flomo/compare/0.24.0...HEAD
[0.24.0]: https://github.com/flomo-labs/flomo/compare/0.23.0...0.24.0
[0.23.0]: https://github.com/flomo-labs/flomo/compare/0.22.0...0.23.0
[0.22.0]: https://github.com/flomo-labs/flomo/compare/0.21.0...0.22.0
[0.21.0]: https://github.com/flomo-labs/flomo/compare/0.20.0...0.21.0
[0.20.0]: https://github.com/flomo-labs/flomo/compare/0.19.0...0.20.0
[0.19.0]: https://github.com/flomo-labs/flomo/compare/0.18.0...0.19.0
[0.18.0]: https://github.com/flomo-labs/flomo/compare/0.17.0...0.18.0
[0.17.0]: https://github.com/flomo-labs/flomo/compare/0.16.0...0.17.0
[0.16.0]: https://github.com/flomo-labs/flomo/compare/0.15.0...0.16.0
[0.15.0]: https://github.com/flomo-labs/flomo/compare/0.14.0...0.15.0
[0.14.0]: https://github.com/flomo-labs/flomo/compare/0.13.0...0.14.0
[0.13.0]: https://github.com/flomo-labs/flomo/compare/v0.12.4...0.13.0
[0.12.4]: https://github.com/flomo-labs/flomo/compare/v0.12.3...v0.12.4
[0.12.3]: https://github.com/flomo-labs/flomo/compare/v0.12.2...v0.12.3
[0.12.2]: https://github.com/flomo-labs/flomo/compare/v0.12.1...v0.12.2
[0.12.1]: https://github.com/flomo-labs/flomo/compare/v0.12.0...v0.12.1
[0.12.0]: https://github.com/flomo-labs/flomo/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/flomo-labs/flomo/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/flomo-labs/flomo/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/flomo-labs/flomo/releases/tag/v0.9.0
