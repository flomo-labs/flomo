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
