import {
  parseLibraryFilters,
  type LibraryFilterState,
} from "../_library/library-view";

// Os filtros da biblioteca de outra pessoa moram todos na busca da URL: o
// tipo em `tipo`, e visão e situação como na própria (sem Ocultos).
const TYPE_PARAM = { all: undefined, tv: "series", movie: "filmes" } as const;

export const PERSON_LIBRARY_VIEWS = ["grouped", "posters", "list"] as const;

export function parsePersonLibraryFilters(params: {
  tipo?: unknown;
  visao?: unknown;
  situacao?: unknown;
  q?: unknown;
}): LibraryFilterState {
  const type =
    params.tipo === TYPE_PARAM.tv
      ? "tv"
      : params.tipo === TYPE_PARAM.movie
        ? "movie"
        : "all";
  const filters = parseLibraryFilters(type, params);
  return filters.view === "hidden" ? { ...filters, view: "grouped" } : filters;
}

export function personLibraryHref(
  base: string,
  { type, view, status, query: search }: LibraryFilterState,
): string {
  const query = new URLSearchParams();
  const tipo = TYPE_PARAM[type];
  if (tipo) query.set("tipo", tipo);
  if (view === "posters") query.set("visao", "posteres");
  if (view === "list") query.set("visao", "lista");
  if (status) query.set("situacao", status);
  if (search) query.set("q", search);
  const text = query.toString();
  return text ? `${base}?${text}` : base;
}
