import {
  SUGGESTION_LIMIT,
  suggestionsInputSchema,
  type Suggestion,
} from "@/contracts/catalog";
import { fail, ok, type Result } from "../result";
import type { CatalogDeps } from "./ports";
import type { SearchItem } from "./types";
import { searchCatalog, type SearchCatalogErrorCode } from "./search-catalog";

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
  // Se só uma das buscas falha, mostra o que a outra trouxe; erro só quando
  // as duas falham.
  if (!movies.ok && !series.ok) return movies;
  const movieItems = movies.ok ? movies.value.items : [];
  const seriesItems = series.ok ? series.value.items : [];

  // Intercala filmes e séries, na ordem de relevância de cada busca.
  const items: SearchItem[] = [];
  const longest = Math.max(movieItems.length, seriesItems.length);
  for (let i = 0; i < longest; i++) {
    if (movieItems[i]) items.push(movieItems[i]);
    if (seriesItems[i]) items.push(seriesItems[i]);
  }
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
