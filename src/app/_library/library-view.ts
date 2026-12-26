import type { LibraryStatus } from "@/domain/library/values";
import { LIBRARY_STATUSES } from "@/domain/library/values";

// Visões da Biblioteca: por situação (a padrão), pôsteres, lista e ocultos.
export const LIBRARY_VIEWS = ["grouped", "posters", "list", "hidden"] as const;
export type LibraryView = (typeof LIBRARY_VIEWS)[number];

// Recorte por tipo: tudo, só séries ou só filmes. Cada um tem a sua rota.
export const LIBRARY_TYPES = ["all", "tv", "movie"] as const;
export type LibraryType = (typeof LIBRARY_TYPES)[number];

export const LIBRARY_TYPE_PATH: Record<LibraryType, string> = {
  all: "/biblioteca",
  tv: "/biblioteca/series",
  movie: "/biblioteca/filmes",
};

// Valor de cada visão na URL; a padrão fica fora dela.
const VIEW_PARAM: Record<LibraryView, string | undefined> = {
  grouped: undefined,
  posters: "posteres",
  list: "lista",
  hidden: "ocultos",
};

export type LibraryFilterState = {
  type: LibraryType;
  view: LibraryView;
  status?: LibraryStatus;
};

export function parseLibraryType(path: string): LibraryType {
  return LIBRARY_TYPES.find((t) => LIBRARY_TYPE_PATH[t] === path) ?? "all";
}

// Os filtros que a URL descreve. Valor desconhecido cai no padrão.
export function parseLibraryFilters(
  type: LibraryType,
  params: { visao?: unknown; situacao?: unknown },
): LibraryFilterState {
  return {
    type,
    view:
      LIBRARY_VIEWS.find((v) => VIEW_PARAM[v] === params.visao) ?? "grouped",
    status: LIBRARY_STATUSES.find((s) => s === params.situacao),
  };
}

export function libraryHref({
  type,
  view,
  status,
}: LibraryFilterState): string {
  const query = new URLSearchParams();
  const visao = VIEW_PARAM[view];
  if (visao) query.set("visao", visao);
  if (status) query.set("situacao", status);
  const text = query.toString();
  return text ? `${LIBRARY_TYPE_PATH[type]}?${text}` : LIBRARY_TYPE_PATH[type];
}

// "Por situação" sem uma situação escolhida é a visão geral (alguns títulos por
// situação). O resto é uma lista carregada em lotes.
export function isOverview({ view, status }: LibraryFilterState): boolean {
  return view === "grouped" && !status;
}
