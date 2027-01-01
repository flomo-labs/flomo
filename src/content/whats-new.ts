import {
  compareAppVersions,
  hasNewerVersion,
  type AppVersionState,
} from "@/contracts/app-version";

// Conteúdo do diálogo "O que há de novo" (#230), uma entrada por versão, em
// português e só com o que a pessoa nota no uso (sem estratégia, datas nem
// nomes internos). A chave é a versão do `package.json`: o diálogo abre
// sozinho só quando existe entrada para a versão atual. Ao preparar uma
// versão, acrescente a entrada dela aqui, no mesmo PR da mudança de versão.

export type WhatsNewKind = "new" | "fix";

export type WhatsNewItem = {
  id: string;
  kind: WhatsNewKind;
  title: string;
  description: string;
};

export type WhatsNewEntry = {
  version: string;
  items: readonly WhatsNewItem[];
};

export const WHATS_NEW_KIND_LABEL: Record<WhatsNewKind, string> = {
  new: "Novo",
  fix: "Correção",
};

export const whatsNew: readonly WhatsNewEntry[] = [
  {
    version: "0.13.0",
    items: [
      {
        id: "descobrir-filtros",
        kind: "new",
        title: "Filtros no Descobrir",
        description:
          "Filtre por tipo, gênero, serviço de streaming, ano e nota, inclusive Novelas e Animes. Os filtros ficam no endereço da página.",
      },
      {
        id: "busca-recentes",
        kind: "new",
        title: "Buscas recentes",
        description:
          "Ao tocar no campo de busca vazio, veja suas últimas buscas em qualquer aparelho.",
      },
      {
        id: "busca-estado",
        kind: "new",
        title: "Estado do título na busca",
        description:
          "Os resultados mostram se o título já está na sua biblioteca e deixam guardar em Quero ver com um toque.",
      },
      {
        id: "comentarios-curtidas",
        kind: "new",
        title: "Comentários e curtidas",
        description:
          "Leia os comentários de outras pessoas nos títulos, temporadas e episódios, e curta os que gostar.",
      },
      {
        id: "seguidores-bloqueio",
        kind: "new",
        title: "Seguidores e bloqueio",
        description:
          "Veja quem segue você e quem você segue, encontre pessoas na busca e bloqueie quando precisar.",
      },
    ],
  },
  {
    version: "0.14.0",
    items: [
      {
        id: "importar-historico",
        kind: "new",
        title: "Traga seu histórico de outros serviços",
        description:
          "Em Configurações > Importar, traga séries e filmes do TV Time, Suite TV, Bingers e Letterboxd. Você confere o que casou, escolhe o que ficou na dúvida e pode desfazer cada importação. Disponível em acesso antecipado.",
      },
      {
        id: "tela-episodio",
        kind: "new",
        title: "Tela de episódio",
        description:
          "Cada episódio ganhou a sua tela, com imagem, sinopse, marcar como assistido, nota em estrelas, comentários e a lista da temporada.",
      },
      {
        id: "reacoes-personagem",
        kind: "new",
        title: "Reações e personagem favorito",
        description:
          "Depois de marcar um episódio como assistido, escolha como ele fez você se sentir e vote no seu personagem favorito. Você vê o que as outras pessoas escolheram.",
      },
      {
        id: "elenco",
        kind: "new",
        title: "Elenco no título",
        description:
          "A página do título mostra quem atua, com foto e personagem. Nas séries, o elenco da temporada mais recente vem primeiro.",
      },
      {
        id: "seguintes-folha",
        kind: "new",
        title: "Episódio nos Seguintes",
        description:
          "No computador, tocar no cartão de um episódio abre uma folha com a imagem, a sinopse e o botão de marcar como assistido. No celular, leva à tela do episódio.",
      },
      {
        id: "tema-claro",
        kind: "new",
        title: "Tema claro",
        description:
          "Escolha Claro, Escuro ou Automático em Configurações > Aparência. O padrão segue o tema do seu aparelho.",
      },
      {
        id: "novo-visual",
        kind: "new",
        title: "Visual renovado",
        description:
          "Navegação flutuante, busca pela lupa no celular, nova fonte da marca, perfil e telas de entrar e criar conta redesenhados, estados vazios e listas mais limpos.",
      },
    ],
  },
  {
    version: "0.15.0",
    items: [
      {
        id: "notificacoes",
        kind: "new",
        title: "Notificações",
        description:
          "Um sino no cabeçalho avisa de pedidos para seguir, novos seguidores e curtidas nos seus comentários. Em Configurações você escolhe quais avisos quer receber.",
      },
      {
        id: "perfil-biblioteca",
        kind: "new",
        title: "Biblioteca e redes no perfil",
        description:
          "Veja a biblioteca de quem você segue direto no perfil, com pôsteres ou lista. O perfil também mostra links de redes sociais e a foto. Em Privacidade você decide o que mostrar da sua.",
      },
      {
        id: "atividade-amigos",
        kind: "new",
        title: "Atividade dos amigos",
        description:
          "Um painel mostra o que quem você segue assistiu, comentou e curtiu, e a página do título diz quantos amigos já assistiram. Disponível em acesso antecipado.",
      },
      {
        id: "moderacao",
        kind: "new",
        title: "Denúncias e avisos da moderação",
        description:
          "Dá para denunciar comentários e perfis dentro do app. Se a moderação agir sobre algo seu, você vê o motivo em Avisos da moderação e pode contestar.",
      },
    ],
  },
  {
    version: "0.17.0",
    items: [
      {
        id: "compartilhar-story",
        kind: "new",
        title: "Compartilhar no story",
        description:
          'Num filme ou episódio assistido, o menu "…" gera uma imagem para o story do Instagram. Dá para baixar ou enviar pelo compartilhar do aparelho.',
      },
      {
        id: "reacoes-amei-gostei",
        kind: "new",
        title: "Amei e gostei",
        description:
          "Duas reações novas para episódios e filmes, somadas às que já existiam.",
      },
      {
        id: "ideias-votacao",
        kind: "new",
        title: "Vote nas ideias",
        description:
          'Em "O que vem por aí no Flomo", vote nas ideias da comunidade e sugira as suas. Quem está logado acompanha as próprias sugestões.',
      },
      {
        id: "apagar-historico",
        kind: "new",
        title: "Apagar meu histórico",
        description:
          "Em Configurações > Conta, limpe sua biblioteca e o que você assistiu sem apagar sua conta. A tela mostra antes o que sai e o que continua.",
      },
      {
        id: "tela-titulo",
        kind: "new",
        title: "Tela de título redesenhada",
        description:
          'Cabeçalho com a imagem do título, nota do Flomo e do TMDB lado a lado e sinopse com "Ver mais". No computador, as notas, os amigos e onde assistir ficam numa coluna ao lado.',
      },
      {
        id: "estatisticas-eixos",
        kind: "new",
        title: "Gráficos de estatísticas",
        description:
          "Os gráficos mostram os rótulos do período escolhido, como dias da semana, meses ou anos, e o detalhe de tempo assistido ganhou um gráfico de linha acumulado.",
      },
      {
        id: "episodios-sem-traducao",
        kind: "fix",
        title: "Nomes de episódios",
        description:
          'Episódios sem tradução em português mostram o nome em inglês, em vez de "Episódio 1", "Episódio 2" etc.',
      },
    ],
  },
  {
    version: "0.18.0",
    items: [
      {
        id: "filtros-padrao",
        kind: "new",
        title: "Filtros iguais em todo o app",
        description:
          "O botão Filtros é o mesmo no Descobrir, na Buscar, na Biblioteca, nos Seguintes, nas Estatísticas e nas ideias, com contagem quando há filtro ativo.",
      },
      {
        id: "descobrir-chips",
        kind: "new",
        title: "Filtros aplicados à vista",
        description:
          'No Descobrir, cada filtro aparece como um chip com "×" para tirar só aquele, e o total de títulos fica ao lado do botão.',
      },
      {
        id: "descobrir-fixar",
        kind: "new",
        title: "Filtros fixados no computador",
        description:
          "Em telas largas, dá para fixar o painel de filtros à esquerda da grade do Descobrir. A escolha fica salva neste navegador.",
      },
      {
        id: "ideias-avisos",
        kind: "new",
        title: "Avisos das ideias",
        description:
          'Quem sugeriu uma ideia recebe um aviso quando ela avança em "O que vem por aí no Flomo". Dá para desligar em Configurações > Notificações.',
      },
      {
        id: "contestacao-resultado",
        kind: "new",
        title: "Resultado de contestação",
        description:
          "Quem contesta um aviso ou uma sanção da moderação recebe o resultado por notificação.",
      },
      {
        id: "verificacao-robos",
        kind: "new",
        title: "Verificação contra robôs",
        description:
          "Ao criar conta, entrar ou redefinir a senha, uma verificação rápida protege o Flomo. Na maioria das vezes ela passa sem nenhum toque.",
      },
      {
        id: "limite-comentarios",
        kind: "new",
        title: "Limite de comentários",
        description:
          "Se você comentar muitas vezes em pouco tempo, um aviso na tela mostra o limite antes de publicar.",
      },
      {
        id: "conta-banida",
        kind: "fix",
        title: "Conta banida",
        description:
          "Quem tem a conta banida continua entrando para ver o aviso, contestar e exportar os dados, mas não cria nem altera mais nada.",
      },
    ],
  },
  {
    version: "0.19.0",
    items: [
      {
        id: "emails-essenciais",
        kind: "new",
        title: "E-mails de notificação",
        description:
          "Receba por e-mail o pedido para seguir o seu perfil, no máximo um por dia, e os avisos da moderação sobre a sua conta. Os avisos da moderação chegam sempre. O pedido para seguir traz um link para deixar de receber.",
      },
      {
        id: "emails-preferencias",
        kind: "new",
        title: "Preferências de e-mail",
        description:
          "Em Configurações > Notificações, a coluna E-mail liga ou desliga cada aviso, ao lado da coluna No app.",
      },
    ],
  },
  {
    version: "0.20.0",
    items: [
      {
        id: "em-breve",
        kind: "new",
        title: "Aba Em breve",
        description:
          "Em Seguintes, a aba Em breve mostra os próximos episódios e filmes da sua biblioteca, agrupados por data.",
      },
      {
        id: "calendario",
        kind: "new",
        title: "Calendário de lançamentos",
        description:
          "Dentro de Em breve, o calendário mostra o mês no computador e a semana no celular. Escolha um dia para ver o que estreia.",
      },
      {
        id: "reassistidos",
        kind: "new",
        title: "Vezes assistidas",
        description:
          "Filmes e episódios reassistidos mostram quantas vezes foram assistidos, e a temporada mostra quantos episódios foram reassistidos.",
      },
      {
        id: "importar-reassistidos",
        kind: "new",
        title: "Reassistidos na importação",
        description:
          "A importação traz as repetições do TV Time (episódios), Suite TV, Bingers e Letterboxd. Enviar de novo um arquivo já importado acrescenta só o que falta.",
      },
    ],
  },
  {
    version: "0.21.0",
    items: [
      {
        id: "rewatch",
        kind: "new",
        title: "Rewatch 2026",
        description:
          "O seu ano em séries e filmes, com stories animados, perfil de espectador e imagem para compartilhar. Por tempo limitado, em Seguintes e no Perfil.",
      },
      {
        id: "estatisticas-notas",
        kind: "fix",
        title: "Notas nas Estatísticas",
        description:
          "As notas dadas no app passam a contar nas Estatísticas, uma vez para cada filme ou episódio avaliado.",
      },
      {
        id: "seguintes-filtros",
        kind: "fix",
        title: "Filtros de Seguintes",
        description:
          "Os filtros Séries e Filmes não perdem mais títulos quando há muitos do outro tipo na fila.",
      },
    ],
  },
  {
    version: "0.22.0",
    items: [
      {
        id: "comentarios-painel",
        kind: "new",
        title: "Comentários em painel",
        description:
          "Os comentários da série e das temporadas abrem num painel ao lado, ou numa folha no celular. Temporada não terminada avisa sobre spoiler.",
      },
      {
        id: "tira-teima",
        kind: "new",
        title: "Tira-teima",
        description:
          "Na dúvida sobre a nota? O Flomo compara com o que você já avaliou e sugere uma em até 4 perguntas. Ela só é salva se você confirmar.",
      },
      {
        id: "atividade-para-todos",
        kind: "new",
        title: "Atividade dos amigos para todos",
        description:
          "Veja o que quem você segue assistiu e comentou. Em Configurações > Privacidade você escolhe o que mostrar.",
      },
      {
        id: "busca-biblioteca",
        kind: "new",
        title: "Busca na biblioteca",
        description:
          "Procure por título na sua biblioteca e na de outra pessoa. As duas também abrem mais rápido.",
      },
      {
        id: "medalhas",
        kind: "new",
        title: "Medalhas no perfil",
        description:
          "Conta criada até 31 de dezembro de 2026 ganha a medalha Rewatch 2026. Quem abre o Rewatch também guarda a insígnia do seu time.",
      },
      {
        id: "faixa-de-nota",
        kind: "new",
        title: "Faixa de nota no Descobrir",
        description:
          "Escolha a nota mínima e a máxima, de meia em meia estrela.",
      },
      {
        id: "exportar-dados",
        kind: "new",
        title: "Baixar os seus dados",
        description:
          "Em Configurações > Conta, baixe um .zip com os seus dados em JSON e planilhas.",
      },
      {
        id: "silenciar",
        kind: "new",
        title: "Silenciar pessoas",
        description:
          "No menu do perfil, silencie alguém para não ver os comentários e a atividade dessa pessoa. Ninguém é avisado.",
      },
      {
        id: "ajuda",
        kind: "new",
        title: "Tela de Ajuda",
        description:
          "Perguntas frequentes com ilustrações, novidades da versão e contato, no rodapé e no menu da sua foto.",
      },
      {
        id: "redefinir-senha",
        kind: "fix",
        title: "Redefinição de senha",
        description:
          "O link para redefinir a senha abre em qualquer aparelho ou navegador.",
      },
    ],
  },
  {
    version: "0.23.0",
    items: [
      {
        id: "assistir-de-novo",
        kind: "new",
        title: "Assistir a série de novo",
        description:
          'Com tudo marcado, "Assistir de novo" no menu da série põe a série de volta nos Seguintes. As datas anteriores continuam nos episódios.',
      },
      {
        id: "comentario-na-folha",
        kind: "new",
        title: "Comentário direto dos Seguintes",
        description:
          "Depois de marcar como visto, escreva um comentário sobre o episódio ou o filme sem sair da folha.",
      },
      {
        id: "alto-contraste",
        kind: "new",
        title: "Alto contraste",
        description:
          "Em Configurações > Aparência, deixe contornos, ícones e textos de apoio mais fortes nos dois temas.",
      },
      {
        id: "importar-servicos",
        kind: "new",
        title: "Importação por serviço",
        description:
          "Importar histórico começa numa lista de serviços, cada um com a sua tela.",
      },
      {
        id: "atividade-reciproca",
        kind: "new",
        title: "Atividade dos amigos",
        description:
          "Você vê dos outros só os tipos que também compartilha: assistidos, notas, curtidas e comentários.",
      },
    ],
  },
  {
    version: "0.24.0",
    items: [
      {
        id: "listas-para-voce",
        kind: "new",
        title: "Mais listas no Descobrir",
        description:
          '"Porque você assistiu", "Quem viu também viu" e "Populares no Flomo" ajudam a escolher o que ver a seguir.',
      },
      {
        id: "personalizar-descobrir",
        kind: "new",
        title: "Descobrir do seu jeito",
        description:
          'Em "Personalizar", mude a ordem das listas e oculte as que não quiser ver.',
      },
      {
        id: "categorias",
        kind: "new",
        title: "Categorias dos títulos",
        description:
          "A página do título mostra quando é Novela, Anime, Programa de TV ou Documentário, e o filtro Tipo do Descobrir inclui Programas de TV e Documentários.",
      },
    ],
  },
];

// Entrada da versão exata, ou undefined se a versão não tem novidades.
export function whatsNewFor(version: string): WhatsNewEntry | undefined {
  return whatsNew.find((entry) => entry.version === version);
}

// Entrada mais recente que não passa da versão atual: é o que o ponto fixo em
// Configurações mostra, mesmo numa versão de correção sem entrada própria.
export function latestWhatsNew(
  currentVersion: string,
): WhatsNewEntry | undefined {
  return [...whatsNew]
    .filter((entry) => compareAppVersions(entry.version, currentVersion) <= 0)
    .sort((a, b) => compareAppVersions(b.version, a.version))[0];
}

// O que abre sozinho: só com versão vista menor que a atual (`hasNewerVersion`)
// e a entrada mais recente que não passa da versão atual, desde que seja mais
// nova que a vista. Assim, quem pulou uma versão ainda vê as novidades dela,
// mesmo que a versão atual (uma correção) não tenha entrada própria.
export function whatsNewToOpen(
  state: AppVersionState,
): WhatsNewEntry | undefined {
  if (!hasNewerVersion(state) || state.lastSeenVersion === null)
    return undefined;
  const entry = latestWhatsNew(state.currentVersion);
  if (!entry) return undefined;
  return compareAppVersions(entry.version, state.lastSeenVersion) > 0
    ? entry
    : undefined;
}
