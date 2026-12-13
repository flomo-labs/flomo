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
        id: "data-nascimento",
        kind: "new",
        title: "Data de nascimento",
        description:
          "O cadastro agora pede a data de nascimento. Só você a vê, e ela define o que começa aberto ou fechado na sua conta. O que você escolher em Privacidade vale mais.",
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
