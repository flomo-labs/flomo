// Itens da página /em-breve, na ordem de proximidade de lançamento: o item 1 é
// o mais próximo de sair. Revise a ordem sempre que uma funcionalidade mudar de
// estágio (o teste exige em desenvolvimento, depois planejado, depois em
// estudo). Ao entregar uma funcionalidade, remova o item (ou mova para o que já
// existe); ao planejar uma nova, acrescente na posição certa.
// Só o que pode ser público: sem datas, preços nem estratégia (ver a avaliação
// em docs/regras-de-negocio.md).

// Do mais próximo de lançar ao mais distante.
export const ROADMAP_STATUS_ORDER = [
  "in-progress",
  "planned",
  "exploring",
] as const;

export type RoadmapStatus = (typeof ROADMAP_STATUS_ORDER)[number];

export type RoadmapItem = {
  id: string;
  title: string;
  description: string;
  status: RoadmapStatus;
};

export const ROADMAP_STATUS_LABEL: Record<RoadmapStatus, string> = {
  "in-progress": "Em desenvolvimento",
  planned: "Planejado",
  exploring: "Em estudo",
};

export const roadmap: readonly RoadmapItem[] = [
  {
    id: "biblioteca-no-perfil",
    title: "Biblioteca no perfil",
    description:
      "Veja a biblioteca de quem você segue e mostre a sua no seu perfil, com controle de quem vê, além de links para as suas redes sociais.",
    status: "in-progress",
  },
  {
    id: "importacao",
    title: "Importar de outros apps",
    description:
      "Traga o seu histórico do TV Time, do Letterboxd, do Suite TV e do Bingers para não recomeçar do zero.",
    status: "in-progress",
  },
  {
    id: "reacoes-episodio",
    title: "Reações nos episódios",
    description:
      "Depois de ver um episódio, diga como se sentiu e vote no personagem favorito.",
    status: "in-progress",
  },
  {
    id: "atividade-amigos",
    title: "Atividade dos amigos",
    description:
      "Veja o que as pessoas que você segue estão assistindo, com controle do que você compartilha.",
    status: "in-progress",
  },
  {
    id: "wrapped",
    title: "Resumo do ano",
    description: "Um retrospecto do que você assistiu e avaliou em cada ano.",
    status: "planned",
  },
  {
    id: "descobrir-personalizado",
    title: "Personalizar o Descobrir",
    description: "Escolha quais listas aparecem no Descobrir e em que ordem.",
    status: "planned",
  },
  {
    id: "listas-avancadas",
    title: "Listas avançadas",
    description:
      "Listas temáticas, colaborativas e compartilháveis, além das listas simples.",
    status: "planned",
  },
  {
    id: "explorar",
    title: "Explorar",
    description:
      "Descubra o que assistir a seguir com base no que está em alta e no que está nos seus serviços de streaming.",
    status: "planned",
  },
  {
    id: "stats-avancadas",
    title: "Estatísticas avançadas",
    description:
      "Tempo assistido, ritmo, gêneros favoritos e como o seu gosto evolui ao longo do tempo.",
    status: "planned",
  },
  {
    id: "recomendacoes",
    title: "Recomendações",
    description:
      "Sugestões a partir do que você assistiu e do que seus amigos estão vendo.",
    status: "planned",
  },
  {
    id: "compartilhar-assistido",
    title: "Compartilhar o que você assistiu",
    description:
      "Depois de marcar um episódio ou filme como assistido, compartilhe com os amigos nas redes sociais, só se você quiser.",
    status: "exploring",
  },
  {
    id: "gamificacao",
    title: "Conquistas",
    description:
      "Marcos e conquistas pelo que você assiste, avalia e compartilha.",
    status: "exploring",
  },
  {
    id: "noticias",
    title: "Notícias",
    description: "Novidades sobre os títulos que você acompanha.",
    status: "exploring",
  },
  {
    id: "comunidades",
    title: "Comunidades",
    description:
      "Espaços para conversar sobre uma série, um gênero ou um fandom.",
    status: "exploring",
  },
  {
    id: "escolha-em-grupo",
    title: "Escolha em grupo",
    description:
      "Ajuda para decidir o que assistir quando tem mais gente no sofá.",
    status: "exploring",
  },
  {
    id: "jogos",
    title: "Jogos",
    description: "Desafios e jogos entre amigos usando o catálogo de títulos.",
    status: "exploring",
  },
  {
    id: "apps-nativos",
    title: "Aplicativos para celular",
    description: "Flomo no iOS e no Android, com a mesma conta da versão web.",
    status: "exploring",
  },
];
