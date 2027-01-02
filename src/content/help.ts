// Perguntas da Ajuda (`/ajuda`, #479). Cada `id` é a âncora da pergunta e o
// nome das imagens em `public/ajuda/`, geradas por `e2e/ajuda-capturas.spec.ts`.
// Ao mudar uma regra ou uma tela citada aqui, atualize a resposta e a imagem.

// Texto corrido ou link para onde a ação acontece.
export type HelpText = string | { label: string; href: string };

export type HelpQuestion = {
  id: string;
  question: string;
  answer: readonly HelpText[];
  imageAlt: string;
};

export type HelpGroup = {
  title: string;
  questions: readonly HelpQuestion[];
};

export const helpGroups: readonly HelpGroup[] = [
  {
    title: "Marcar e acompanhar",
    questions: [
      {
        id: "marcar",
        question: "Como marco um episódio ou uma temporada?",
        answer: [
          "Na página da série, toque no círculo ao lado do episódio. O botão Marcar, no topo da temporada, marca todos os episódios que já saíram.",
        ],
        imageAlt:
          "Temporada na página da série, com o botão Marcar e o círculo do primeiro episódio em destaque",
      },
      {
        id: "data",
        question: "Posso mudar a data em que assisti?",
        answer: [
          "Sim. Depois de marcar, toque em Assistido, onde aparece a data, para trocar ou apagar o registro. Vale informar só o mês ou o ano, ou deixar sem data.",
        ],
        imageAlt: "Episódio assistido, com o botão da data em destaque",
      },
      {
        id: "rever",
        question: "Assisti de novo ou marquei sem querer. E agora?",
        answer: [
          "Toque de novo no círculo marcado do episódio. Dá para registrar que você viu de novo ou desmarcar. No filme, os dois botões ficam na página dele.",
          "Para rever a série inteira, abra o menu da página dela e toque em Assistir de novo, que aparece quando todos os episódios lançados estão marcados.",
        ],
        imageAlt: "Opções para ver de novo ou desmarcar um episódio",
      },
      {
        id: "seguintes",
        question: "Onde vejo o que assistir em seguida e o que vai lançar?",
        answer: [
          "Em ",
          { label: "Seguintes", href: "/seguintes" },
          ". Para assistir mostra o próximo episódio de cada série e os filmes guardados. Em breve mostra o que ainda vai sair.",
        ],
        imageAlt: "Tela Seguintes, com as abas Para assistir e Em breve",
      },
    ],
  },
  {
    title: "Biblioteca",
    questions: [
      {
        id: "guardar",
        question: "Como guardo um título para ver depois?",
        answer: [
          "Toque no + de um resultado da ",
          { label: "busca", href: "/buscar" },
          " ou em Adicionar à biblioteca, na página do título.",
        ],
        imageAlt: "Resultado de busca, com o botão de adicionar em destaque",
      },
      {
        id: "situacoes",
        question: "O que significa cada situação da biblioteca?",
        answer: [
          "Quero ver é o que ficou para depois. Assistindo entra quando você marca um episódio. Pausado é para retomar mais tarde e Abandonado é o que você parou de ver. Assistido é um filme assistido ou uma série encerrada com todos os episódios assistidos. Tudo isso fica na ",
          { label: "Biblioteca", href: "/biblioteca" },
          ".",
        ],
        imageAlt: "Biblioteca com as abas de tipo e as situações com contagem",
      },
      {
        id: "pausar",
        question: "Como pauso, abandono, oculto ou removo um título?",
        answer: [
          "Na página do título, toque em Na biblioteca. Assistir mais tarde pausa e Parar de assistir abandona. O que você já marcou continua no histórico.",
        ],
        imageAlt: "Opções de um título que está na biblioteca",
      },
    ],
  },
  {
    title: "Notas, comentários e descobertas",
    questions: [
      {
        id: "nota",
        question: "Como dou nota?",
        answer: [
          "Primeiro marque como assistido. Depois toque nas estrelas, de meia em meia. Na página do filme ou do episódio, o Tira-teima ajuda a decidir comparando com o que você já avaliou.",
        ],
        imageAlt: "Episódio assistido, com as estrelas em destaque",
      },
      {
        id: "comentar",
        question: "Como comento sem dar spoiler?",
        answer: [
          "Escreva o comentário e marque Tem spoiler. Ele fica escondido até a pessoa escolher ver.",
        ],
        imageAlt: "Campo de comentário, com a opção de spoiler em destaque",
      },
      {
        id: "descobrir",
        question: "Como encontro algo para ver?",
        answer: [
          "No ",
          { label: "Descobrir", href: "/descobrir" },
          ", o botão de filtros permite escolher gênero, serviço, ano e nota. Para um título específico, use a ",
          { label: "busca", href: "/buscar" },
          ".",
        ],
        imageAlt: "Tela Descobrir, com o botão de filtros em destaque",
      },
    ],
  },
  {
    title: "Pessoas e privacidade",
    questions: [
      {
        id: "seguir",
        question: "Como encontro e sigo amigos?",
        answer: [
          "Na busca, escolha ",
          { label: "Usuários", href: "/buscar?tipo=pessoas" },
          " e procure pelo nome ou nome de usuário. O menu … ao lado do resultado tem a opção Seguir, que também aparece no perfil da pessoa.",
        ],
        imageAlt:
          "Busca de usuários, com a aba Usuários e o menu da pessoa em destaque",
      },
      {
        id: "amigos",
        question: "Como vejo o que meus amigos estão assistindo?",
        answer: [
          "Siga as pessoas e toque no botão Atividade dos amigos, no topo da tela no celular e na borda direita no computador. Ele mostra os últimos 30 dias. O ",
          { label: "Descobrir", href: "/descobrir" },
          " também ganha listas com o que eles viram, e a página de um título mostra quem já assistiu.",
        ],
        imageAlt:
          "Cabeçalho do app, com o botão Atividade dos amigos em destaque",
      },
      {
        id: "compartilhar",
        question: "O que meus amigos veem sobre mim?",
        answer: [
          "Quem segue você pode ver o que você assistiu, suas notas, curtidas e comentários. Só entra o que foi marcado na hora, nunca datas antigas nem itens importados. O que você vê dos outros acompanha o que você compartilha. Escolha o que compartilhar em ",
          {
            label: "Configurações > Privacidade",
            href: "/configuracoes/privacidade",
          },
          ".",
        ],
        imageAlt:
          "Interruptores do que compartilhar com quem segue, em Privacidade",
      },
      {
        id: "privado",
        question: "Como funciona o perfil privado?",
        answer: [
          "Quem quiser seguir precisa da sua aprovação. Antes disso, a pessoa vê só seu nome, nome de usuário, foto e quantos seguidores você tem e segue. Ative em ",
          { label: "Configurações > Perfil", href: "/configuracoes/perfil" },
          " e escolha o que mostrar em ",
          { label: "Privacidade", href: "/configuracoes/privacidade" },
          ".",
        ],
        imageAlt: "Configurações do perfil, com a opção Perfil privado",
      },
      {
        id: "bloquear",
        question: "Como silencio, bloqueio ou denuncio alguém?",
        answer: [
          "No menu … do perfil da pessoa. Silenciar esconde os comentários e a atividade dela. Bloquear também desfaz o seguir nos dois sentidos. Ela não é avisada em nenhum dos casos. Dá para desfazer em ",
          { label: "Privacidade", href: "/configuracoes/privacidade" },
          ".",
        ],
        imageAlt: "Menu do perfil de outra pessoa",
      },
    ],
  },
  {
    title: "Conta e dados",
    questions: [
      {
        id: "notificacoes",
        question: "Onde vejo e ajusto as notificações?",
        answer: [
          "No sino, no topo da tela. Para escolher o que avisa você, abra ",
          {
            label: "Configurações > Notificações",
            href: "/configuracoes/notificacoes",
          },
          ".",
        ],
        imageAlt: "Cabeçalho do app, com o sino em destaque",
      },
      {
        id: "tema",
        question: "Como mudo para o tema claro ou escuro?",
        answer: [
          "Em ",
          {
            label: "Configurações > Aparência",
            href: "/configuracoes/aparencia",
          },
          ". Automático segue o tema do aparelho.",
        ],
        imageAlt: "Escolha de tema em Aparência",
      },
      {
        id: "importar",
        question: "Posso trazer meu histórico de outro app?",
        answer: [
          "Sim, do TV Time, Letterboxd, Suite TV e Bingers, em Configurações > Importar. Por enquanto é um ",
          {
            label: "acesso antecipado",
            href: "/configuracoes/acesso-antecipado",
          },
          ".",
        ],
        imageAlt: "Lista de Configurações, com a opção Importar em destaque",
      },
      {
        id: "exportar",
        question: "Posso baixar os meus dados?",
        answer: [
          "Sim, em ",
          { label: "Configurações > Conta", href: "/configuracoes/conta" },
          ". Vem um arquivo .zip com planilhas e arquivos JSON.",
        ],
        imageAlt: "Configurações da conta, com o botão de exportar dados",
      },
      {
        id: "excluir",
        question: "Como excluo minha conta?",
        answer: [
          "Em ",
          { label: "Configurações > Conta", href: "/configuracoes/conta" },
          ". Biblioteca, histórico, notas e comentários são apagados, sem volta. Os detalhes estão na ",
          { label: "Política de Privacidade", href: "/privacidade" },
          ".",
        ],
        imageAlt: "Configurações da conta, com o botão de excluir a conta",
      },
    ],
  },
];

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

// Perguntas em que todas as palavras da busca aparecem (na pergunta ou na
// resposta), sem diferenciar acento nem maiúscula. Grupo sem pergunta some.
export function filterHelp(
  groups: readonly HelpGroup[],
  query: string,
): readonly HelpGroup[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return groups;
  return groups
    .map((group) => ({
      ...group,
      questions: group.questions.filter((item) => {
        const text = normalize(
          [
            item.question,
            item.answer
              .map((p) => (typeof p === "string" ? p : p.label))
              .join(""),
          ].join(" "),
        );
        return words.every((word) => text.includes(word));
      }),
    }))
    .filter((group) => group.questions.length > 0);
}
