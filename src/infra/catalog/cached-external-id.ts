import type { CatalogProvider } from "@/domain/catalog/ports";
import type { ExternalIdLookupStore } from "../db/external-id-lookup-repository";

// Consulta por id externo com a resposta guardada no banco (#526). O cache é
// só economia: se a leitura ou a gravação falhar (inclusive antes de a
// migration chegar ao banco), a consulta segue direto no provedor.
export function cachedFindByExternalId(
  find: CatalogProvider["findByExternalId"],
  store: ExternalIdLookupStore,
  onError: (error: unknown) => void,
): CatalogProvider["findByExternalId"] {
  return async (source, id) => {
    try {
      const cached = await store.get(source, id);
      if (cached) return cached;
    } catch (error) {
      onError(error);
    }
    const found = await find(source, id);
    // Resposta vazia não é guardada: o título pode entrar no catálogo do
    // provedor depois.
    const empty =
      found.movies.length + found.series.length + found.episodes.length === 0;
    if (!empty) {
      try {
        await store.put(source, id, found);
      } catch (error) {
        onError(error);
      }
    }
    return found;
  };
}
