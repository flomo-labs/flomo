import { catalogDiscoverInputSchema } from "@/contracts/catalog";
import { fail, ok, type Result } from "../result";
import {
  DISCOVER_DEEP_TTL_MS,
  DISCOVER_EMPTY_TTL_MS,
  DISCOVER_HOT_PAGES,
  DISCOVER_PRUNE_AFTER_MS,
  DISCOVER_TTL_MS,
  expiresAt,
  isExpired,
} from "./freshness";
import { CatalogUnavailableError, type CatalogDeps } from "./ports";
import { CATALOG_UNAVAILABLE_MESSAGE } from "./search-catalog";
import { singleFlight } from "./single-flight";
import {
  CATALOG_COUNTRY,
  CATALOG_LOCALE,
  type DiscoverQuery,
  type SearchPage,
} from "./types";

export type DiscoverCatalogErrorCode = "INVALID_INPUT" | "CATALOG_UNAVAILABLE";

// Mesmos filtros, mesma chave: gêneros sem repetição e em ordem fixa, e
// campos ausentes em posição fixa ("-"). O prefixo `discover:` não colide com
// as chaves de busca e permite limpar só estas páginas.
function cacheKey(query: DiscoverQuery): string {
  return [
    "discover",
    CATALOG_LOCALE,
    CATALOG_COUNTRY,
    query.mediaType ?? "all",
    query.genres.join("+") || "-",
    query.providerId ?? "-",
    query.yearBand ?? "-",
    query.year ?? "-",
    // Sem máximo, a chave é a de antes da faixa: o cache gravado continua valendo.
    query.maxRating
      ? `${query.minRating ?? "-"}~${query.maxRating}`
      : (query.minRating ?? "-"),
    query.sort,
    query.page,
  ].join(":");
}

function ttlFor(query: DiscoverQuery, result: SearchPage): number {
  if (result.items.length === 0) return DISCOVER_EMPTY_TTL_MS;
  return query.page <= DISCOVER_HOT_PAGES
    ? DISCOVER_TTL_MS
    : DISCOVER_DEEP_TTL_MS;
}

// Descobrir sem texto, com filtros de gênero, serviço, ano, nota e ordenação.
// Mesmo cache das buscas: responde do Postgres e, vencido o prazo, responde com
// o gravado e atualiza em segundo plano.
export async function discoverCatalog(
  deps: CatalogDeps,
  input: unknown,
): Promise<Result<SearchPage, DiscoverCatalogErrorCode>> {
  const parsed = catalogDiscoverInputSchema.safeParse(input);
  if (!parsed.success) {
    return fail("INVALID_INPUT", parsed.error.issues[0].message);
  }
  const query: DiscoverQuery = {
    ...parsed.data,
    genres: [...new Set(parsed.data.genres)].sort(),
    // As pontas da escala não filtram nada: saem da consulta e da chave.
    minRating:
      parsed.data.minRating === "0" ? undefined : parsed.data.minRating,
    maxRating:
      parsed.data.maxRating === "5" ? undefined : parsed.data.maxRating,
  };
  const key = cacheKey(query);

  const fetchAndStore = () =>
    singleFlight(key, async () => {
      const result = await deps.provider.discover(
        query,
        CATALOG_COUNTRY,
        CATALOG_LOCALE,
      );
      await deps.store.writeSearch(
        key,
        result,
        expiresAt(deps.now(), ttlFor(query, result)),
      );
      // Teto do cache: apaga o que venceu há muito tempo.
      deps.background(() =>
        deps.store.pruneDiscover(
          new Date(deps.now().getTime() - DISCOVER_PRUNE_AFTER_MS),
        ),
      );
      return result;
    });

  const cached = await deps.store.readSearch(key);
  if (cached) {
    if (isExpired(cached.expiresAt, deps.now())) {
      deps.background(fetchAndStore);
    }
    return ok(cached.value);
  }

  try {
    return ok(await fetchAndStore());
  } catch (error) {
    if (error instanceof CatalogUnavailableError) {
      return fail("CATALOG_UNAVAILABLE", CATALOG_UNAVAILABLE_MESSAGE);
    }
    throw error;
  }
}
