import type {
  CatalogEpisode,
  CatalogRef,
  CatalogTitle,
  DiscoverQuery,
  MediaType,
  ProviderTitle,
  SearchItem,
  SearchPage,
  ShelfQuery,
  CastMember,
  WatchProviders,
} from "./types";

// Portas do Catalog Gateway (ADR-001): o provedor de catálogo (hoje o TMDB,
// em infra/catalog/tmdb/) e o cache no Postgres (infra/db/). Trocar de
// provedor é escrever outro adaptador de `CatalogProvider`.

// O provedor está fora do ar, recusou a chave ou continuou limitando depois
// das novas tentativas. Os casos de uso traduzem para CATALOG_UNAVAILABLE.
export class CatalogUnavailableError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "CatalogUnavailableError";
  }
}

// Id de outro serviço (TheTVDB ou IMDb) e o que o provedor achou para ele.
// Usado só pela importação de histórico (#222).
export type ExternalIdSource = "tvdb_id" | "imdb_id";
export type ExternalIdMatch = {
  movies: CatalogRef[];
  series: CatalogRef[];
  episodes: { show: CatalogRef; season: number; number: number }[];
};

export interface CatalogProvider {
  // Títulos e episódios do provedor que têm esse id externo. Listas vazias
  // quando não há nenhum.
  findByExternalId(
    source: ExternalIdSource,
    id: string,
  ): Promise<ExternalIdMatch>;
  // Sem `mediaType`, busca filmes e séries juntos.
  search(
    query: string,
    page: number,
    locale: string,
    mediaType?: MediaType,
  ): Promise<SearchPage>;
  // Descobrir com filtros, sem texto. A consulta já vem validada e
  // normalizada; o adaptador traduz para os ids do provedor.
  discover(
    query: DiscoverQuery,
    country: string,
    locale: string,
  ): Promise<SearchPage>;
  // `null` quando o título não existe no provedor.
  fetchTitle(ref: CatalogRef, locale: string): Promise<ProviderTitle | null>;
  // Itens de uma prateleira (já sem conteúdo adulto), no máximo `limit`.
  fetchShelf(
    query: ShelfQuery,
    country: string,
    locale: string,
    limit: number,
  ): Promise<SearchItem[]>;
  // `null` quando o título não existe no provedor; sem oferta no país, as
  // listas voltam vazias.
  fetchWatchProviders(
    ref: CatalogRef,
    country: string,
  ): Promise<WatchProviders | null>;
  // Elenco do título; com `episode` (série), soma os convidados do episódio.
  // `null` quando o título ou o episódio não existe no provedor.
  fetchCast(
    ref: CatalogRef,
    episode?: { seasonNumber: number; episodeNumber: number },
  ): Promise<CastMember[] | null>;
}

export type Cached<T> = { value: T; expiresAt: Date };

export interface CatalogStore {
  readSearch(key: string): Promise<Cached<SearchPage> | null>;
  writeSearch(key: string, page: SearchPage, expiresAt: Date): Promise<void>;

  // Apaga as páginas do Descobrir vencidas antes de `before`, para o cache das
  // combinações de filtro não crescer sem teto. Devolve quantas apagou.
  pruneDiscover(before: Date): Promise<number>;

  readShelf(key: string): Promise<Cached<SearchItem[]> | null>;
  writeShelf(key: string, items: SearchItem[], expiresAt: Date): Promise<void>;

  readWatchProviders(key: string): Promise<Cached<WatchProviders> | null>;
  writeWatchProviders(
    key: string,
    providers: WatchProviders,
    expiresAt: Date,
  ): Promise<void>;

  readCast(key: string): Promise<Cached<CastMember[]> | null>;
  writeCast(key: string, cast: CastMember[], expiresAt: Date): Promise<void>;

  findTitleByRef(ref: CatalogRef): Promise<{ id: string } | null>;
  // Das referências dadas, as que já estão no catálogo local, com o uuid do
  // título. Uma consulta para a lista inteira.
  findTitlesByRefs(
    refs: readonly CatalogRef[],
  ): Promise<{ ref: CatalogRef; id: string }[]>;
  readTitle(
    id: string,
    locale: string,
  ): Promise<Cached<{ title: CatalogTitle; ref: CatalogRef }> | null>;
  // Cria ou atualiza o título (e temporadas, episódios e gêneros) e devolve
  // o uuid dele. Temporadas e episódios que sumiram do provedor ficam, porque
  // o progresso dos usuários aponta para eles.
  writeTitle(title: ProviderTitle, expiresAt: Date): Promise<string>;
  // Adia a próxima atualização de um título já gravado (ex.: o provedor
  // deixou de conhecê-lo). Sem efeito se o título não está no banco.
  postponeTitle(ref: CatalogRef, expiresAt: Date): Promise<void>;

  // Referências dos títulos que alguma biblioteca ainda usa, que ainda podem
  // mudar (série em exibição ou planejada, filme não lançado) e cujo cache
  // venceu em `now`, os mais atrasados primeiro, no máximo `limit`.
  listTitlesDueForRefresh(now: Date, limit: number): Promise<CatalogRef[]>;

  // `null` quando o título não tem essa temporada.
  readEpisodes(
    titleId: string,
    seasonNumber: number,
  ): Promise<CatalogEpisode[] | null>;
  // Episódios de todas as temporadas do título numa leitura só, indexados
  // pelo número da temporada. Temporada sem episódios não aparece. `null`
  // quando o título não tem nenhuma temporada gravada.
  readTitleEpisodes(
    titleId: string,
  ): Promise<Record<number, CatalogEpisode[]> | null>;
}

export type CatalogDeps = {
  provider: CatalogProvider;
  store: CatalogStore;
  now: () => Date;
  // Agenda uma tarefa para depois da resposta (stale-while-revalidate). Quem
  // implementa trata os erros da tarefa (registrar, não derrubar a página).
  background: (task: () => Promise<unknown>) => void;
};
