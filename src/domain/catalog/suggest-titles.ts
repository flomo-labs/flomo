import {
  SUGGESTION_LIMIT,
  suggestionsInputSchema,
  type Suggestion,
} from "@/contracts/catalog";
import { fail, ok, type Result } from "../result";
import type { CatalogDeps } from "./ports";
import { CATALOG_LOCALE, type SearchItem } from "./types";
import { searchCatalog, type SearchCatalogErrorCode } from "./search-catalog";

// Sem acento, em minúsculas e só com letras, números e espaços únicos, para
// comparar o título com o que foi digitado.
function foldForMatch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase(CATALOG_LOCALE)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// 0: título igual ao termo; 1: começa com o termo; 2: alguma palavra começa
// com o termo; 3: o resto. Vale o melhor entre o título e o título original.
function matchTier(item: SearchItem, term: string): number {
  let best = 3;
  for (const raw of [item.title, item.originalTitle]) {
    const title = foldForMatch(raw);
    if (title === term) return 0;
    if (title.startsWith(term)) best = Math.min(best, 1);
    else if (title.includes(` ${term}`)) best = Math.min(best, 2);
  }
  return best;
}

// Sugestões da busca: a primeira página da busca do catálogo por tipo (mesmo
// cache e mesma fila do TMDB), reduzida ao que a lista mostra. Não usa a busca
// multi: nela pessoas ocupam a primeira página e, descartadas, deixam a lista
// vazia mesmo havendo títulos ("harr" → Harry Potter na página 2).
export async function suggestTitles(
  deps: CatalogDeps,
  input: unknown,
): Promise<Result<Suggestion[], SearchCatalogErrorCode>> {
  const parsed = suggestionsInputSchema.safeParse(input);
  if (!parsed.success) {
    return fail("INVALID_INPUT", parsed.error.issues[0].message);
  }
  const [movies, series] = await Promise.all([
    searchCatalog(deps, { query: parsed.data.query, mediaType: "movie" }),
    searchCatalog(deps, { query: parsed.data.query, mediaType: "tv" }),
  ]);
  // Erro em qualquer das buscas é erro (503, que o cache da rota não guarda):
  // uma lista pela metade ficaria um dia no cache compartilhado.
  if (!movies.ok) return movies;
  if (!series.ok) return series;
  const movieItems = movies.value.items;
  const seriesItems = series.value.items;

  // Quanto mais o título se aproxima do termo, mais alto ele fica; dentro do
  // mesmo grau vale a popularidade (maior primeiro) e, em empate, a ordem do
  // TMDB em cada busca (filme antes de série). Se algum item não traz a
  // popularidade (linha antiga do cache, que dura até um dia), ela é ignorada
  // na lista toda: comparar itens com e sem o campo misturaria filmes e séries.
  const term = foldForMatch(parsed.data.query);
  const all = [...movieItems, ...seriesItems];
  const usePopularity = all.every((item) => item.popularity !== undefined);
  const items = all
    .map((item, index) => ({
      item,
      tier: matchTier(item, term),
      popularity: usePopularity ? (item.popularity ?? 0) : 0,
      rank: index < movieItems.length ? index : index - movieItems.length,
      type: index < movieItems.length ? 0 : 1,
    }))
    .sort(
      (a, b) =>
        a.tier - b.tier ||
        b.popularity - a.popularity ||
        a.rank - b.rank ||
        a.type - b.type,
    )
    .map(({ item }) => item);
  return ok(
    items.slice(0, SUGGESTION_LIMIT).map((item) => ({
      mediaType: item.ref.mediaType,
      externalId: item.ref.externalId,
      title: item.title,
      year: item.releaseDate?.slice(0, 4) ?? null,
      posterPath: item.posterPath,
    })),
  );
}
