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
  if (!movies.ok) return movies;
  if (!series.ok) return series;

  // Intercala filmes e séries, na ordem de relevância de cada busca.
  const items: SearchItem[] = [];
  const longest = Math.max(
    movies.value.items.length,
    series.value.items.length,
  );
  for (let i = 0; i < longest; i++) {
    for (const list of [movies.value.items, series.value.items]) {
      const item = list[i];
      if (
        item &&
        !items.some(
          (other) =>
            other.ref.mediaType === item.ref.mediaType &&
            other.ref.externalId === item.ref.externalId,
        )
      ) {
        items.push(item);
      }
    }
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
