import {
  CatalogUnavailableError,
  type CatalogDeps,
  type CatalogProvider,
} from "@/domain/catalog/ports";
import { getDb } from "../db/client";
import { createCatalogStore } from "../db/catalog-repository";
import { createExternalIdLookupStore } from "../db/external-id-lookup-repository";
import { cachedFindByExternalId } from "./cached-external-id";
import {
  createTmdbClient,
  localTmdbBaseUrl,
  type TmdbClient,
} from "./tmdb/client";
import { createRateLimit, type RateLimit } from "./rate-limit";
import { createTmdbProvider, TMDB_PROVIDER } from "./tmdb/provider";

// Um cliente por instância do servidor: o limite de concorrência só vale se
// todas as requisições dividirem o mesmo cliente.
const globalForTmdb = globalThis as unknown as { flomoTmdb?: TmdbClient };

function getTmdbClient(): TmdbClient {
  // O token de leitura (v4) é o preferido: vai no cabeçalho, não na URL.
  const credential =
    process.env.TMDB_READ_ACCESS_TOKEN || process.env.TMDB_API_KEY || "";
  // Sem credencial o catálogo fica indisponível (mensagem amigável na tela),
  // em vez de derrubar a página com erro do servidor.
  if (!credential) {
    console.error(
      "TMDB sem credencial: defina TMDB_READ_ACCESS_TOKEN no ambiente.",
    );
    throw new CatalogUnavailableError("TMDB não configurado.");
  }
  globalForTmdb.flomoTmdb ??= createTmdbClient({
    credential,
    baseUrl: localTmdbBaseUrl(process.env.TMDB_BASE_URL),
  });
  return globalForTmdb.flomoTmdb;
}

// Dependências dos casos de uso do catálogo (domain/catalog/), com o TMDB
// como provedor e o Postgres como cache.
export function createCatalogDeps(
  background: CatalogDeps["background"],
): CatalogDeps {
  // O cliente só é criado quando o TMDB é chamado: sem credencial, o que já
  // está no banco continua sendo servido.
  const provider: CatalogProvider = {
    findByExternalId: (...args) =>
      cachedFindByExternalId(
        (source, id) =>
          createTmdbProvider(getTmdbClient()).findByExternalId(source, id),
        createExternalIdLookupStore(getDb()),
        (error) => console.error("Falha no cache de ids externos:", error),
      )(...args),
    search: (...args) => createTmdbProvider(getTmdbClient()).search(...args),
    discover: (...args) =>
      createTmdbProvider(getTmdbClient()).discover(...args),
    fetchTitle: (...args) =>
      createTmdbProvider(getTmdbClient()).fetchTitle(...args),
    fetchShelf: (...args) =>
      createTmdbProvider(getTmdbClient()).fetchShelf(...args),
    fetchWatchProviders: (...args) =>
      createTmdbProvider(getTmdbClient()).fetchWatchProviders(...args),
    fetchCast: (...args) =>
      createTmdbProvider(getTmdbClient()).fetchCast(...args),
  };
  return {
    provider,
    store: createCatalogStore(getDb(), TMDB_PROVIDER),
    now: () => new Date(),
    background,
  };
}

// Títulos novos que um usuário pode trazer do provedor ao guardá-los na
// biblioteca pelo atalho da busca. Um limite por instância do servidor.
const globalForAddLimit = globalThis as unknown as {
  flomoAddTitleLimit?: RateLimit;
};

export function allowProviderFetch(userId: string): boolean {
  globalForAddLimit.flomoAddTitleLimit ??= createRateLimit({
    max: 30,
    windowMs: 60_000,
  });
  return globalForAddLimit.flomoAddTitleLimit.allow(userId);
}
