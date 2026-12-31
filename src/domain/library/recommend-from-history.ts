import { listShelf } from "../catalog/list-shelf";
import type { CatalogDeps } from "../catalog/ports";
import {
  CATALOG_LOCALE,
  type CatalogRef,
  type MediaType,
  SHELF_SIZE,
  type SearchItem,
} from "../catalog/types";
import type { AuthenticatedUser } from "../user";
import type { LibraryDeps } from "./mark-watched";

// "Porque você assistiu X" no Descobrir (#1200): os recomendados que o próprio
// provedor devolve para um título visto há pouco, sem o que a pessoa já tem. O
// cache guarda só a lista do provedor; o corte por usuário acontece depois.

// Pontos de partida tentados até um render uma lista.
export const RECOMMEND_SEEDS = 3;
// Menos que isto não vale uma lista (uma linha no celular).
export const RECOMMEND_MIN_ITEMS = 3;

export type Recommendation = {
  seedTitle: string;
  mediaType: MediaType;
  items: SearchItem[];
};

export type RecommendDeps = {
  catalog: CatalogDeps;
  inLibrary<T>(
    run: (deps: Pick<LibraryDeps, "library">) => Promise<T>,
  ): Promise<T>;
};

const refKey = (ref: CatalogRef) => `${ref.mediaType}:${ref.externalId}`;

// `null` quando não há histórico ou nenhum ponto de partida rende uma lista
// (inclusive com o provedor fora do ar).
export async function recommendFromHistory(
  deps: RecommendDeps,
  user: AuthenticatedUser,
): Promise<Recommendation | null> {
  const seeds = await deps.inLibrary((d) =>
    d.library.findRecommendationSeeds(user.id, RECOMMEND_SEEDS),
  );
  for (const titleId of seeds) {
    const seed = await deps.catalog.store.readTitle(titleId, CATALOG_LOCALE);
    if (!seed) continue;
    const { ref, title } = seed.value;
    const list = await listShelf(deps.catalog, {
      kind: "recommended",
      mediaType: ref.mediaType,
      externalId: ref.externalId,
    });
    if (!list.ok) continue;
    const items = await withoutKnown(deps, user, list.value);
    if (items.length >= RECOMMEND_MIN_ITEMS) {
      return {
        seedTitle: title.title,
        mediaType: ref.mediaType,
        items: items.slice(0, SHELF_SIZE),
      };
    }
  }
  return null;
}

// Título que ninguém abriu não está no catálogo local, então não está na
// biblioteca de ninguém.
async function withoutKnown(
  deps: RecommendDeps,
  user: AuthenticatedUser,
  items: SearchItem[],
): Promise<SearchItem[]> {
  if (items.length === 0) return items;
  const known = await deps.catalog.store.findTitlesByRefs(
    items.map((item) => item.ref),
  );
  if (known.length === 0) return items;
  const mine = new Set(
    await deps.inLibrary((d) =>
      d.library.findSeenTitleIds(
        user.id,
        known.map((k) => k.id),
        { includeLibrary: true },
      ),
    ),
  );
  const mineRefs = new Set(
    known.filter((k) => mine.has(k.id)).map((k) => refKey(k.ref)),
  );
  return items.filter((item) => !mineRefs.has(refKey(item.ref)));
}
