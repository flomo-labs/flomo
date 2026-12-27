import "server-only";
import * as Sentry from "@sentry/nextjs";
import { after } from "next/server";
import type {
  CatalogDiscoverInput,
  CatalogRefInput,
  CatalogSearchInput,
  ShelfInput,
} from "@/contracts/catalog";
import { fail } from "@/domain/result";
import { CATALOG_UNAVAILABLE_MESSAGE } from "@/domain/catalog/search-catalog";
import { discoverCatalog as discoverCatalogUseCase } from "@/domain/catalog/discover-catalog";
import { listShelf as listShelfUseCase } from "@/domain/catalog/list-shelf";
import { searchCatalog as searchCatalogUseCase } from "@/domain/catalog/search-catalog";
import { suggestTitles as suggestTitlesUseCase } from "@/domain/catalog/suggest-titles";
import {
  getTitle as getTitleUseCase,
  getTitleByRef as getTitleByRefUseCase,
  listSeasonEpisodes as listSeasonEpisodesUseCase,
  listTitleEpisodes as listTitleEpisodesUseCase,
} from "@/domain/catalog/titles";
import { getCast as getCastUseCase } from "@/domain/catalog/cast";
import { getWatchProviders as getWatchProvidersUseCase } from "@/domain/catalog/watch-providers";
import { createCatalogDeps } from "@/infra/catalog";

// Borda do Catalog Gateway para a web (Server Components e Server Actions).
// O catálogo é público: não precisa de usuário. A atualização do cache
// vencido roda depois da resposta (`after`), sem atrasar a página.
function deps() {
  return createCatalogDeps((task) =>
    after(async () => {
      try {
        await task();
      } catch (error) {
        console.error("Falha ao atualizar o cache do catálogo:", error);
      }
    }),
  );
}

// Para quem compõe o catálogo com dados do usuário (`discoverUnseen`) e
// precisa da mesma atualização em segundo plano.
export { deps as catalogDeps };

export function searchCatalog(input: CatalogSearchInput) {
  return searchCatalogUseCase(deps(), input);
}

export function suggestTitles(query: string) {
  return suggestTitlesUseCase(deps(), { query });
}

export function getTitle(titleId: string) {
  return getTitleUseCase(deps(), { titleId });
}

export function getTitleByRef(ref: CatalogRefInput) {
  return getTitleByRefUseCase(deps(), ref);
}

// Se a leitura no banco falhar (por exemplo, timeout), devolve falha em vez de
// lançar: a página do título abre sem os episódios daquela temporada em vez de
// cair inteira. Como o erro fica tratado, o Next não o reporta sozinho; vai
// para o Sentry daqui.
export async function listSeasonEpisodes(
  titleId: string,
  seasonNumber: number,
) {
  try {
    return await listSeasonEpisodesUseCase(deps(), { titleId, seasonNumber });
  } catch (error) {
    console.error("Falha ao ler os episódios da temporada:", error);
    Sentry.captureException(error);
    return fail("CATALOG_UNAVAILABLE", CATALOG_UNAVAILABLE_MESSAGE);
  }
}

// Episódios de todas as temporadas numa leitura só (página do título). Mesma
// regra da leitura por temporada: se o banco falhar, devolve falha em vez de
// lançar, e o erro vai para o Sentry.
export async function listTitleEpisodes(titleId: string) {
  try {
    return await listTitleEpisodesUseCase(deps(), { titleId });
  } catch (error) {
    console.error("Falha ao ler os episódios do título:", error);
    Sentry.captureException(error);
    return fail("CATALOG_UNAVAILABLE", CATALOG_UNAVAILABLE_MESSAGE);
  }
}

export function getWatchProviders(titleId: string) {
  return getWatchProvidersUseCase(deps(), { titleId });
}

export function getCast(input: {
  titleId: string;
  seasonNumber?: number;
  episodeNumber?: number;
}) {
  return getCastUseCase(deps(), input);
}

export function listShelf(input: ShelfInput) {
  return listShelfUseCase(deps(), input);
}

export function discoverCatalog(input: CatalogDiscoverInput) {
  return discoverCatalogUseCase(deps(), input);
}
